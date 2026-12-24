"""Streamlit entry point for the Expense Tracker & Analytics System.

Provides a five-page workspace backed by SQLite (expense_tracker.db):
  1. Dashboard       - KPI metrics, budget alerts, filters, and four charts.
  2. Add Transaction - Validated form for recording Income and Expense entries.
  3. Manage Records  - Searchable, filterable, sortable table with edit/delete.
  4. Budgets         - Monthly per-category spending limits and overrun warnings.
  5. Reports         - Date-filtered CSV and ReportLab PDF report downloads.
"""

from __future__ import annotations

from datetime import date, datetime

import pandas as pd
import streamlit as st

import analytics
from config import CURRENCY_SYMBOL, format_inr
import database
import reports

st.set_page_config(
    page_title="Expense Tracker & Analytics System",
    page_icon="📊",
    layout="wide",
    initial_sidebar_state="expanded",
)

# Ensure SQLite schema (transactions + budgets) exists before rendering UI
try:
    database.init_db()
except Exception as init_exc:
    st.error(f"Could not initialize the SQLite database: {init_exc}")
    st.stop()

# Clean, professional ledger styling with tabular numerals
st.markdown(
    """
    <style>
        .block-container {
            padding-top: 1.65rem;
            padding-bottom: 2.5rem;
            max-width: 1400px;
        }
        [data-testid="stMetricValue"] {
            font-variant-numeric: tabular-nums;
            font-weight: 600;
            font-size: 1.45rem;
            color: #0f172a;
        }
        [data-testid="stMetricLabel"] {
            font-size: 0.78rem;
            color: #64748b;
        }
        div[data-testid="stMetric"] {
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 10px;
            padding: 0.9rem 1rem;
        }
        section[data-testid="stSidebar"] {
            background: #f8fafc;
            border-right: 1px solid #e2e8f0;
        }
        .budget-card {
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 10px;
            padding: 0.9rem 1.1rem;
            margin-bottom: 0.75rem;
        }
    </style>
    """,
    unsafe_allow_html=True,
)

MENU_OPTIONS = [
    "Dashboard",
    "Add Transaction",
    "Manage Records",
    "Budgets",
    "Reports",
]

SORT_OPTIONS: dict[str, tuple[str, bool]] = {
    "Date (Newest first)": ("date", False),
    "Date (Oldest first)": ("date", True),
    "Amount (High to Low)": ("amount", False),
    "Amount (Low to High)": ("amount", True),
    "Category (A–Z)": ("category", True),
    "Category (Z–A)": ("category", False),
}


def _init_session_state() -> None:
    """Initialize required st.session_state keys once per session."""
    defaults: dict[str, object] = {
        "active_page": "Dashboard",
        "flash_message": None,
        "category_chart_type": "bar",
        "last_selected_id": None,
        "confirm_delete": False,
        "records_sort": "Date (Newest first)",
    }
    for key, value in defaults.items():
        if key not in st.session_state:
            st.session_state[key] = value


def _set_flash(kind: str, text: str) -> None:
    """Queue a one-shot success, warning, info, or error banner across reruns."""
    st.session_state["flash_message"] = (kind, text)


def _render_flash() -> None:
    """Display and clear any queued flash message stored in st.session_state."""
    msg = st.session_state.pop("flash_message", None)
    if not msg:
        return
    kind, text = msg
    if kind == "success":
        st.success(text)
    elif kind == "error":
        st.error(text)
    elif kind == "warning":
        st.warning(text)
    else:
        st.info(text)


def _get_default_date_bounds(all_df: pd.DataFrame) -> tuple[date, date]:
    """Return sensible (min_date, max_date) defaults from current transactions."""
    today = date.today()
    if all_df.empty:
        return date(today.year, 1, 1), today
    parsed = pd.to_datetime(all_df["date"], errors="coerce").dropna()
    if parsed.empty:
        return date(today.year, 1, 1), today
    return parsed.min().date(), parsed.max().date()


def _get_available_months(all_df: pd.DataFrame) -> list[str]:
    """Return sorted descending YYYY-MM months from transactions, budgets, and today."""
    months: set[str] = {date.today().strftime("%Y-%m")}
    if not all_df.empty:
        months.update(all_df["date"].astype(str).str.slice(0, 7).dropna().tolist())
    try:
        budgets_df = database.get_budgets()
        if not budgets_df.empty:
            months.update(budgets_df["month"].astype(str).tolist())
    except Exception:
        pass
    return sorted(months, reverse=True)


def _render_empty_database_banner(context: str, key_prefix: str = "empty") -> None:
    """Show a friendly onboarding message when the SQLite database has no records."""
    st.info(
        f"Welcome to Expense Tracker! Your database has no transactions yet. "
        f"{context}"
    )
    col1, col2, _ = st.columns([1.1, 1.1, 2.0])
    with col1:
        if st.button(
            "Load sample dataset",
            type="primary",
            use_container_width=True,
            key=f"seed_{key_prefix}",
        ):
            try:
                inserted = database.seed_sample_data(replace=False)
                _set_flash(
                    "success",
                    f"Added {inserted} sample transactions and December sample budgets.",
                )
                st.rerun()
            except Exception as exc:
                st.error(f"Could not load sample data: {exc}")
    with col2:
        if st.button(
            "Add first transaction",
            use_container_width=True,
            key=f"first_{key_prefix}",
        ):
            st.session_state["active_page"] = "Add Transaction"
            st.rerun()


def main() -> None:
    """Render the sidebar navigation and route to the active workspace page."""
    _init_session_state()

    with st.sidebar:
        st.title("Expense Tracker")
        st.caption("Personal Finance & Analytics")
        st.divider()

        page = st.radio(
            "Navigation",
            MENU_OPTIONS,
            index=MENU_OPTIONS.index(st.session_state["active_page"]),
            label_visibility="collapsed",
        )
        st.session_state["active_page"] = page

        st.divider()
        try:
            row_count = database.count_transactions()
        except Exception as exc:
            st.error(f"Database error: {exc}")
            row_count = 0
        st.caption(f"Stored transactions: {row_count}")

        if st.button("Load sample dataset", use_container_width=True):
            try:
                inserted = database.seed_sample_data(replace=False)
                if inserted > 0:
                    _set_flash(
                        "success",
                        f"Loaded {inserted} sample transactions and monthly sample budgets.",
                    )
                else:
                    _set_flash("info", "Database already has records. No duplicates added.")
                st.rerun()
            except Exception as exc:
                st.error(f"Failed to load sample data: {exc}")

    try:
        all_df = database.get_all_transactions()
    except Exception as exc:
        st.error(f"Could not read transactions from SQLite: {exc}")
        return

    _render_flash()

    if page == "Dashboard":
        _render_dashboard(all_df)
    elif page == "Add Transaction":
        _render_add_transaction()
    elif page == "Manage Records":
        _render_manage_records(all_df)
    elif page == "Budgets":
        _render_budgets(all_df)
    elif page == "Reports":
        _render_reports(all_df)


def _render_budget_alerts(target_month: str) -> None:
    """Display warnings on the Dashboard for any category exceeding or nearing its budget."""
    try:
        status_df = database.get_budget_status(target_month)
    except Exception as exc:
        st.error(f"Could not check monthly budgets: {exc}")
        return

    if status_df.empty:
        return

    over_df = status_df.loc[status_df["status"] == "Over Budget"]
    near_df = status_df.loc[status_df["status"] == "Near Limit"]

    if not over_df.empty:
        details = ", ".join(
            f"{row['category']} ({format_inr(row['spent'])} / {format_inr(row['monthly_limit'])})"
            for _, row in over_df.iterrows()
        )
        st.error(f"Budget exceeded for {target_month}: {details}")

    if not near_df.empty:
        details = ", ".join(
            f"{row['category']} ({row['pct_used']:.0f}% used)"
            for _, row in near_df.iterrows()
        )
        st.warning(f"Approaching budget limit for {target_month}: {details}")


def _render_dashboard(all_df: pd.DataFrame) -> None:
    """Render the Dashboard page with KPI cards, budget warnings, filters, and four charts."""
    st.title("Dashboard")
    st.caption("Track cashflow, monitor monthly budgets, and analyze spending by category")

    if all_df.empty:
        _render_empty_database_banner(
            "Load the sample dataset or add your first entry to see live analytics.",
            key_prefix="dashboard",
        )
        return

    default_start, default_end = _get_default_date_bounds(all_df)
    available_categories = sorted(all_df["category"].dropna().astype(str).unique().tolist())

    # Show alerts for the most recent month in view
    alert_month = default_end.strftime("%Y-%m")
    _render_budget_alerts(alert_month)

    f1, f2, f3, f4 = st.columns([1.0, 1.0, 1.35, 1.0])
    start_date = f1.date_input("Start date", value=default_start, key="dash_start_date")
    end_date = f2.date_input("End date", value=default_end, key="dash_end_date")
    selected_categories = f3.multiselect(
        "Category filter",
        options=available_categories,
        default=[],
        placeholder="All categories",
        key="dash_categories",
    )
    chart_type = f4.selectbox(
        "Category chart",
        options=["bar", "pie"],
        index=0 if st.session_state["category_chart_type"] == "bar" else 1,
        format_func=lambda v: "Bar Chart" if v == "bar" else "Pie / Donut Chart",
        key="dash_chart_type",
    )
    st.session_state["category_chart_type"] = chart_type

    if start_date > end_date:
        st.error("Start date must be on or before end date.")
        return

    try:
        date_series = pd.to_datetime(all_df["date"], errors="coerce").dt.date
        mask = (date_series >= start_date) & (date_series <= end_date)
        if selected_categories:
            mask &= all_df["category"].isin(selected_categories)
        filtered_df = all_df.loc[mask].copy()
        kpis = analytics.get_kpis(filtered_df)
    except Exception as exc:
        st.error(f"Error computing dashboard analytics: {exc}")
        return

    c1, c2, c3, c4, c5, c6 = st.columns(6)
    c1.metric("Total Income", format_inr(kpis["total_income"]))
    c2.metric("Total Expense", format_inr(kpis["total_expense"]))
    c3.metric("Net Savings", format_inr(kpis["net_savings"]))
    c4.metric("Savings Rate", f"{kpis['savings_rate_pct']:.1f}%")
    c5.metric("Avg Monthly Spend", format_inr(kpis["avg_monthly_expense"]))
    c6.metric("Top Category", kpis["top_spending_category"])

    if filtered_df.empty:
        st.info("No transactions match the current date or category filters.")
        return

    st.markdown("")
    try:
        row1_left, row1_right = st.columns(2)
        with row1_left:
            st.pyplot(analytics.plot_monthly_spending_trend(filtered_df), clear_figure=True)
        with row1_right:
            st.pyplot(
                analytics.plot_category_spending(
                    filtered_df, chart_type=chart_type, tx_type="Expense"
                ),
                clear_figure=True,
            )

        row2_left, row2_right = st.columns(2)
        with row2_left:
            st.pyplot(analytics.plot_income_vs_expense_monthly(filtered_df), clear_figure=True)
        with row2_right:
            st.pyplot(analytics.plot_savings_trend(filtered_df), clear_figure=True)
    except Exception as exc:
        st.error(f"Could not render dashboard charts: {exc}")


def _render_add_transaction() -> None:
    """Render the validated form for inserting a new transaction into SQLite."""
    st.title("Add Transaction")
    st.caption("Record a new income or expense entry in expense_tracker.db")

    tx_type = st.radio(
        "Transaction type",
        options=["Expense", "Income"],
        horizontal=True,
        key="add_tx_type",
    )

    try:
        categories = database.get_categories(tx_type) + ["Custom..."]
    except Exception as exc:
        st.error(f"Could not load categories: {exc}")
        categories = ["Other", "Custom..."]

    with st.form("add_transaction_form", clear_on_submit=True):
        col1, col2 = st.columns(2)
        tx_date = col1.date_input("Date", value=date.today())
        tx_amount = col2.number_input(
            f"Amount ({CURRENCY_SYMBOL})",
            min_value=0.0,
            step=100.0,
            format="%.2f",
        )

        col3, col4 = st.columns(2)
        selected_cat = col3.selectbox("Category", options=categories)
        custom_cat = col4.text_input(
            "Custom category (if 'Custom...' selected)",
            placeholder="e.g., Subscriptions",
        )

        tx_description = st.text_input(
            "Description",
            placeholder="e.g., DMart groceries, metro recharge, or freelance invoice",
        )

        submitted = st.form_submit_button("Save Transaction", type="primary")
        if submitted:
            resolved_category = (
                custom_cat.strip() if selected_cat == "Custom..." else selected_cat
            )
            try:
                new_id = database.add_transaction(
                    date=tx_date,
                    type=tx_type,
                    category=resolved_category,
                    amount=tx_amount,
                    description=tx_description,
                )

                # Warn immediately if this Expense pushes a monthly budget over the limit
                if tx_type == "Expense":
                    tx_month = tx_date.strftime("%Y-%m")
                    status_df = database.get_budget_status(tx_month)
                    hit = status_df.loc[status_df["category"] == resolved_category]
                    if not hit.empty and str(hit.iloc[0]["status"]) == "Over Budget":
                        row = hit.iloc[0]
                        _set_flash(
                            "warning",
                            f"Saved transaction #{new_id}. Warning: {resolved_category} is now over "
                            f"budget for {tx_month} ({format_inr(row['spent'])} / {format_inr(row['monthly_limit'])}).",
                        )
                    else:
                        _set_flash(
                            "success",
                            f"Transaction #{new_id} saved ({tx_type} · {resolved_category} · {format_inr(tx_amount)}).",
                        )
                else:
                    _set_flash(
                        "success",
                        f"Transaction #{new_id} saved ({tx_type} · {resolved_category} · {format_inr(tx_amount)}).",
                    )
                st.rerun()
            except ValueError as exc:
                st.error(f"Validation error: {exc}")
            except Exception as exc:
                st.error(f"Could not save transaction: {exc}")


def _render_manage_records(all_df: pd.DataFrame) -> None:
    """Render the searchable, filterable, sortable transaction table with edit/delete by ID."""
    st.title("Manage Records")
    st.caption("Search, filter, sort, update, or delete stored transactions")

    if all_df.empty:
        _render_empty_database_banner(
            "Add your first transaction or load sample data to manage records.",
            key_prefix="manage",
        )
        return

    c_search, c_type, c_sort = st.columns([2.0, 0.9, 1.2])
    search_query = c_search.text_input(
        "Search records",
        placeholder="Search description, category, or date...",
    )
    type_filter = c_type.selectbox("Type", options=["All", "Income", "Expense"])
    sort_label = c_sort.selectbox(
        "Sort by",
        options=list(SORT_OPTIONS.keys()),
        index=list(SORT_OPTIONS.keys()).index(st.session_state["records_sort"]),
    )
    st.session_state["records_sort"] = sort_label

    display_source = all_df.copy()
    if type_filter != "All":
        display_source = display_source.loc[display_source["type"] == type_filter]

    if search_query.strip():
        needle = search_query.strip().lower()
        mask = (
            display_source["description"].astype(str).str.lower().str.contains(needle, na=False)
            | display_source["category"].astype(str).str.lower().str.contains(needle, na=False)
            | display_source["type"].astype(str).str.lower().str.contains(needle, na=False)
            | display_source["date"].astype(str).str.contains(needle, na=False)
        )
        display_source = display_source.loc[mask]

    sort_col, sort_asc = SORT_OPTIONS[sort_label]
    if sort_col == "date":
        display_source = display_source.sort_values(
            by=["date", "id"], ascending=[sort_asc, sort_asc]
        )
    else:
        display_source = display_source.sort_values(by=[sort_col, "date"], ascending=[sort_asc, False])

    st.caption(f"Showing {len(display_source)} of {len(all_df)} records")

    if display_source.empty:
        st.info("No records match your current search or filter.")
    else:
        table_df = display_source[["id", "date", "type", "category", "amount", "description"]].copy()
        table_df["amount"] = pd.to_numeric(table_df["amount"], errors="coerce")
        st.dataframe(
            table_df,
            column_config={
                "amount": st.column_config.NumberColumn(
                    f"Amount ({CURRENCY_SYMBOL})",
                    format="₹%.2f",
                ),
            },
            use_container_width=True,
            hide_index=True,
        )

    st.divider()
    st.subheader("Edit or Delete Record")

    available_ids = all_df["id"].astype(int).tolist()
    selected_id = st.selectbox(
        "Select transaction ID",
        options=available_ids,
        format_func=lambda tid: _format_record_label(all_df, tid),
        key="manage_selected_id",
    )

    if st.session_state["last_selected_id"] != selected_id:
        st.session_state["last_selected_id"] = selected_id
        st.session_state["confirm_delete"] = False

    try:
        record = database.get_transaction_by_id(selected_id)
    except Exception as exc:
        st.error(f"Could not fetch transaction #{selected_id}: {exc}")
        return

    if not record:
        st.warning(f"Transaction #{selected_id} was not found.")
        return

    with st.form(f"edit_record_form_{selected_id}"):
        e1, e2, e3, e4 = st.columns([1.0, 0.9, 1.25, 1.0])
        try:
            initial_date = datetime.strptime(str(record["date"]), "%Y-%m-%d").date()
        except ValueError:
            initial_date = date.today()
        edit_date = e1.date_input("Date", value=initial_date)
        edit_type = e2.selectbox(
            "Type",
            options=["Expense", "Income"],
            index=0 if record["type"] == "Expense" else 1,
        )
        try:
            edit_categories = database.get_categories(edit_type)
        except Exception:
            edit_categories = [record["category"]]
        if record["category"] not in edit_categories:
            edit_categories.append(record["category"])
            edit_categories.sort()
        edit_category = e3.selectbox(
            "Category",
            options=edit_categories,
            index=edit_categories.index(record["category"]),
        )
        edit_amount = e4.number_input(
            f"Amount ({CURRENCY_SYMBOL})",
            min_value=0.0,
            value=float(record["amount"]),
            step=100.0,
            format="%.2f",
        )
        edit_description = st.text_input("Description", value=record["description"])

        if st.form_submit_button("Update Transaction", type="primary"):
            try:
                ok = database.update_transaction(
                    id=selected_id,
                    date=edit_date,
                    type=edit_type,
                    category=edit_category,
                    amount=edit_amount,
                    description=edit_description,
                )
                if ok:
                    _set_flash("success", f"Updated transaction #{selected_id}.")
                else:
                    _set_flash("warning", f"No changes made to transaction #{selected_id}.")
                st.rerun()
            except ValueError as exc:
                st.error(f"Validation error: {exc}")
            except Exception as exc:
                st.error(f"Failed to update transaction #{selected_id}: {exc}")

    del_col1, del_col2 = st.columns([1.3, 2.7])
    with del_col1:
        confirm = st.checkbox(f"Confirm delete of #{selected_id}", key="confirm_delete")
    with del_col2:
        if st.button("Delete Transaction", disabled=not confirm, type="secondary"):
            try:
                deleted = database.delete_transaction(selected_id)
                st.session_state["confirm_delete"] = False
                if deleted:
                    _set_flash("success", f"Deleted transaction #{selected_id}.")
                else:
                    _set_flash("warning", f"Transaction #{selected_id} was already removed.")
                st.rerun()
            except Exception as exc:
                st.error(f"Failed to delete transaction #{selected_id}: {exc}")


def _render_budgets(all_df: pd.DataFrame) -> None:
    """Render the monthly per-category Budgets page with warnings and progress bars."""
    st.title("Monthly Budgets")
    st.caption("Set monthly spending limits per category and get alerts when limits are exceeded")

    months = _get_available_months(all_df)
    selected_month = st.selectbox("Select month", options=months, index=0, key="budget_month")

    try:
        expense_categories = database.get_categories("Expense")
    except Exception:
        expense_categories = ["Rent", "Groceries", "Food", "Shopping", "Electricity Bill", "Other"]

    with st.expander("Set or update a category budget", expanded=True):
        with st.form("set_budget_form", clear_on_submit=True):
            b1, b2, b3 = st.columns([1.2, 1.0, 0.8])
            budget_category = b1.selectbox("Category", options=expense_categories)
            budget_limit = b2.number_input(
                f"Monthly limit ({CURRENCY_SYMBOL})",
                min_value=0.0,
                step=500.0,
                format="%.2f",
            )
            save_clicked = b3.form_submit_button("Save Budget", type="primary", use_container_width=True)
            if save_clicked:
                try:
                    database.set_budget(selected_month, budget_category, budget_limit)
                    _set_flash(
                        "success",
                        f"Saved {budget_category} budget of {format_inr(budget_limit)} for {selected_month}.",
                    )
                    st.rerun()
                except ValueError as exc:
                    st.error(f"Validation error: {exc}")
                except Exception as exc:
                    st.error(f"Could not save budget: {exc}")

    try:
        status_df = database.get_budget_status(selected_month)
    except Exception as exc:
        st.error(f"Could not compute budget status: {exc}")
        return

    if status_df.empty:
        st.info(
            f"No budgets configured for {selected_month} yet. "
            "Use the form above to set a monthly spending cap per category."
        )
        return

    over_count = int((status_df["status"] == "Over Budget").sum())
    near_count = int((status_df["status"] == "Near Limit").sum())
    total_limit = float(status_df["monthly_limit"].sum())
    total_spent = float(status_df["spent"].sum())

    m1, m2, m3, m4 = st.columns(4)
    m1.metric("Total Budgeted", format_inr(total_limit))
    m2.metric("Actual Spend", format_inr(total_spent))
    m3.metric("Over Budget", str(over_count))
    m4.metric("Near Limit (≥85%)", str(near_count))

    if over_count > 0:
        over_cats = ", ".join(status_df.loc[status_df["status"] == "Over Budget", "category"].tolist())
        st.error(f"Warning: Spending exceeded the monthly limit in {over_cats}.")
    elif near_count > 0:
        near_cats = ", ".join(status_df.loc[status_df["status"] == "Near Limit", "category"].tolist())
        st.warning(f"Heads up: {near_cats} is approaching its monthly limit.")

    st.markdown("")
    for _, row in status_df.iterrows():
        pct = float(row["pct_used"])
        spent = float(row["spent"])
        limit = float(row["monthly_limit"])
        remaining = float(row["remaining"])
        status = str(row["status"])

        left, mid, right = st.columns([1.4, 2.2, 0.7])
        with left:
            st.markdown(f"**{row['category']}** · {status}")
            delta_text = (
                f"Over by {format_inr(abs(remaining))}"
                if remaining < 0
                else f"{format_inr(remaining)} left"
            )
            st.caption(f"Spent {format_inr(spent)} of {format_inr(limit)} ({delta_text})")
        with mid:
            st.progress(min(max(pct / 100.0, 0.0), 1.0), text=f"{pct:.1f}% used")
        with right:
            if st.button("Remove", key=f"del_budget_{int(row['id'])}", use_container_width=True):
                try:
                    database.delete_budget(int(row["id"]))
                    _set_flash("success", f"Removed budget for {row['category']} ({selected_month}).")
                    st.rerun()
                except Exception as exc:
                    st.error(f"Could not delete budget: {exc}")


def _format_record_label(df: pd.DataFrame, tid: int) -> str:
    """Format a compact transaction summary for the Manage Records dropdown."""
    row = df.loc[df["id"] == tid].iloc[0]
    return (
        f"#{tid} · {row['date']} · {row['type']} · {row['category']} · "
        f"{format_inr(row['amount'])}"
    )


def _render_reports(all_df: pd.DataFrame) -> None:
    """Render the Reports page with date range filtering and CSV/PDF download buttons."""
    st.title("Reports")
    st.caption("Filter by date range and export transactions as CSV or a formatted PDF report")

    if all_df.empty:
        _render_empty_database_banner(
            "Add transactions or load sample data before exporting reports.",
            key_prefix="reports",
        )
        return

    default_start, default_end = _get_default_date_bounds(all_df)
    r1, r2 = st.columns([1.0, 1.0])
    start_date = r1.date_input("Start date", value=default_start, key="reports_start_date")
    end_date = r2.date_input("End date", value=default_end, key="reports_end_date")

    if start_date > end_date:
        st.error("Start date must be on or before end date.")
        return

    try:
        date_series = pd.to_datetime(all_df["date"], errors="coerce").dt.date
        filtered_df = all_df.loc[(date_series >= start_date) & (date_series <= end_date)].copy()
        period_label = f"{start_date.isoformat()} to {end_date.isoformat()}"
        kpis = analytics.get_kpis(filtered_df)
        monthly_df = analytics.get_monthly_summary(filtered_df)
        category_df = analytics.get_category_breakdown(filtered_df, tx_type="Expense")
    except Exception as exc:
        st.error(f"Could not prepare report data: {exc}")
        return

    if filtered_df.empty:
        st.info("No transactions fall within the selected date range.")
        return

    m1, m2, m3, m4 = st.columns(4)
    m1.metric("Records Included", str(len(filtered_df)))
    m2.metric("Total Income", format_inr(kpis["total_income"]))
    m3.metric("Total Expense", format_inr(kpis["total_expense"]))
    m4.metric("Net Savings", format_inr(kpis["net_savings"]))

    st.markdown("")
    col_csv, col_pdf = st.columns(2)

    with col_csv:
        st.subheader("CSV Export")
        st.write(f"Download all {len(filtered_df)} transactions for {period_label} in UTF-8 CSV format.")
        try:
            csv_bytes = reports.export_csv(filtered_df)
            st.download_button(
                label="Download CSV",
                data=csv_bytes,
                file_name=f"transactions_{start_date.isoformat()}_{end_date.isoformat()}.csv",
                mime="text/csv",
                use_container_width=True,
            )
        except Exception as exc:
            st.error(f"Could not generate CSV export: {exc}")

    with col_pdf:
        st.subheader("PDF Analytics Report")
        st.write("Includes title, generated date, KPI table, monthly summary, category table, and charts.")
        try:
            chart_images = {
                "Monthly Spending Trend": analytics.fig_to_png_bytes(
                    analytics.plot_monthly_spending_trend(filtered_df)
                ),
                "Expense by Category": analytics.fig_to_png_bytes(
                    analytics.plot_category_spending(filtered_df, chart_type="bar", tx_type="Expense")
                ),
                "Income vs. Expense per Month": analytics.fig_to_png_bytes(
                    analytics.plot_income_vs_expense_monthly(filtered_df)
                ),
                "Monthly Savings Trend": analytics.fig_to_png_bytes(
                    analytics.plot_savings_trend(filtered_df)
                ),
            }
            pdf_bytes = reports.generate_pdf_report(
                kpis=kpis,
                monthly_df=monthly_df,
                category_df=category_df,
                chart_images=chart_images,
                period_label=period_label,
            )
            st.download_button(
                label="Download PDF Report",
                data=pdf_bytes,
                file_name=f"expense_report_{start_date.isoformat()}_{end_date.isoformat()}.pdf",
                mime="application/pdf",
                type="primary",
                use_container_width=True,
            )
        except Exception as exc:
            st.error(f"Could not generate PDF report: {exc}")

    st.divider()
    with st.expander("Preview Monthly Summary & Category Breakdown", expanded=True):
        p1, p2 = st.columns(2)
        with p1:
            st.caption("Monthly Summary")
            st.dataframe(
                monthly_df,
                column_config={
                    "income": st.column_config.NumberColumn(f"Income ({CURRENCY_SYMBOL})", format="₹%.2f"),
                    "expense": st.column_config.NumberColumn(f"Expense ({CURRENCY_SYMBOL})", format="₹%.2f"),
                    "net": st.column_config.NumberColumn(f"Net ({CURRENCY_SYMBOL})", format="₹%.2f"),
                },
                use_container_width=True,
                hide_index=True,
            )
        with p2:
            st.caption("Category Breakdown (Expense)")
            st.dataframe(
                category_df,
                column_config={
                    "total": st.column_config.NumberColumn(f"Total ({CURRENCY_SYMBOL})", format="₹%.2f"),
                    "average": st.column_config.NumberColumn(f"Average ({CURRENCY_SYMBOL})", format="₹%.2f"),
                },
                use_container_width=True,
                hide_index=True,
            )


if __name__ == "__main__":
    main()
