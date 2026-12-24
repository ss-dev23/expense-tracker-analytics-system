"""Pandas analytics and Matplotlib visualization module (INR / ₹ formatted).

All chart functions return Matplotlib Figure objects styled with a consistent
financial ledger palette, clear titles, labeled axes, and Indian Rupee grouping.
"""

from __future__ import annotations

import io
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.ticker as mticker
import pandas as pd

from config import CURRENCY_SYMBOL, format_inr

# Consistent visual theme across every figure
FONT_FAMILY = "DejaVu Sans"
COLOR_INCOME = "#0F766E"
COLOR_EXPENSE = "#DC2626"
COLOR_SAVINGS = "#1D4ED8"
COLOR_NET = "#0F172A"
COLOR_MUTED = "#64748B"
COLOR_GRID = "#E2E8F0"
CATEGORY_PALETTE = [
    "#0F766E",
    "#1D4ED8",
    "#B45309",
    "#DC2626",
    "#475569",
    "#0E7490",
    "#4F46E5",
    "#BE123C",
    "#65A30D",
    "#6B7280",
]

plt.rcParams.update(
    {
        "font.family": FONT_FAMILY,
        "axes.titlesize": 12,
        "axes.titleweight": "bold",
        "axes.labelsize": 9.5,
        "axes.labelcolor": COLOR_MUTED,
        "xtick.labelsize": 8.6,
        "ytick.labelsize": 8.6,
        "xtick.color": COLOR_MUTED,
        "ytick.color": COLOR_MUTED,
        "figure.facecolor": "white",
        "axes.facecolor": "white",
    }
)


def _inr_tick_formatter() -> mticker.FuncFormatter:
    """Return a Matplotlib tick formatter displaying Indian Rupee grouping."""
    return mticker.FuncFormatter(lambda x, _pos: format_inr(x, decimals=0))


def _normalize_df(df: pd.DataFrame) -> pd.DataFrame:
    """Ensure date, amount, and month columns are properly typed."""
    columns = ["id", "date", "type", "category", "amount", "description"]
    if df is None or df.empty:
        return pd.DataFrame(columns=columns + ["month"])

    work = df.copy()
    for col in columns:
        if col not in work.columns:
            work[col] = "" if col == "description" else pd.NA

    work["date"] = pd.to_datetime(work["date"], errors="coerce")
    work["amount"] = pd.to_numeric(work["amount"], errors="coerce").fillna(0.0)
    work["description"] = work["description"].fillna("").astype(str)
    work["month"] = work["date"].dt.to_period("M").astype(str)
    return work


def transactions_to_df(rows: list[dict[str, Any]]) -> pd.DataFrame:
    """Convert database rows into a cleanly typed Pandas DataFrame."""
    if not rows:
        return _normalize_df(pd.DataFrame())
    df = _normalize_df(pd.DataFrame(rows))
    return df.sort_values(by=["date", "id"], ascending=[False, False]).reset_index(drop=True)


def get_kpis(df: pd.DataFrame) -> dict[str, Any]:
    """Compute core financial KPIs from a transaction DataFrame.

    Returns:
        total_income, total_expense, net_savings, savings_rate_pct,
        avg_monthly_expense, top_spending_category, plus compatibility aliases
        (net_balance, savings_rate, avg_expense, transaction_count, top_category).
    """
    work = _normalize_df(df)
    if work.empty:
        return {
            "total_income": 0.0,
            "total_expense": 0.0,
            "net_savings": 0.0,
            "net_balance": 0.0,
            "savings_rate_pct": 0.0,
            "savings_rate": 0.0,
            "avg_monthly_expense": 0.0,
            "avg_expense": 0.0,
            "top_spending_category": "None",
            "top_category": "None",
            "transaction_count": 0,
        }

    total_income = float(work.loc[work["type"] == "Income", "amount"].sum())
    expenses_df = work.loc[work["type"] == "Expense"]
    total_expense = float(expenses_df["amount"].sum())
    net_savings = total_income - total_expense
    savings_rate_pct = (net_savings / total_income * 100.0) if total_income > 0 else 0.0
    avg_expense = float(expenses_df["amount"].mean()) if not expenses_df.empty else 0.0

    avg_monthly_expense = 0.0
    top_spending_category = "None"
    if not expenses_df.empty:
        monthly_expenses = expenses_df.groupby("month")["amount"].sum()
        avg_monthly_expense = float(monthly_expenses.mean())
        top_spending_category = str(
            expenses_df.groupby("category")["amount"].sum().idxmax()
        )

    return {
        "total_income": round(total_income, 2),
        "total_expense": round(total_expense, 2),
        "net_savings": round(net_savings, 2),
        "net_balance": round(net_savings, 2),
        "savings_rate_pct": round(savings_rate_pct, 2),
        "savings_rate": round(savings_rate_pct, 2),
        "avg_monthly_expense": round(avg_monthly_expense, 2),
        "avg_expense": round(avg_expense, 2),
        "top_spending_category": top_spending_category,
        "top_category": top_spending_category,
        "transaction_count": int(len(work)),
    }


def compute_kpis(df: pd.DataFrame) -> dict[str, Any]:
    """Alias for get_kpis() retained for backwards compatibility."""
    return get_kpis(df)


def get_monthly_summary(df: pd.DataFrame) -> pd.DataFrame:
    """Return monthly income, expense, net savings, and savings rate."""
    work = _normalize_df(df)
    if work.empty:
        return pd.DataFrame(
            columns=["month", "Income", "Expense", "Net", "Savings Rate %"]
        )

    pivoted = (
        work.pivot_table(
            index="month",
            columns="type",
            values="amount",
            aggfunc="sum",
            fill_value=0.0,
        )
        .reset_index()
        .sort_values("month")
    )

    for col in ("Income", "Expense"):
        if col not in pivoted.columns:
            pivoted[col] = 0.0

    pivoted["Net"] = pivoted["Income"] - pivoted["Expense"]
    pivoted["Savings Rate %"] = pivoted.apply(
        lambda r: round((r["Net"] / r["Income"]) * 100.0, 1) if r["Income"] > 0 else 0.0,
        axis=1,
    )
    return pivoted[["month", "Income", "Expense", "Net", "Savings Rate %"]].reset_index(
        drop=True
    )


def get_category_breakdown(
    df: pd.DataFrame, tx_type: str = "Expense"
) -> pd.DataFrame:
    """Aggregate transactions by category with count, average, and share %."""
    work = _normalize_df(df)
    if work.empty:
        return pd.DataFrame(
            columns=["category", "count", "total", "average", "share_pct"]
        )

    filtered = work.loc[work["type"] == tx_type]
    if filtered.empty:
        return pd.DataFrame(
            columns=["category", "count", "total", "average", "share_pct"]
        )

    grouped = (
        filtered.groupby("category", as_index=False)["amount"]
        .agg(count="count", total="sum", average="mean")
        .sort_values("total", ascending=False)
        .reset_index(drop=True)
    )
    grand_total = float(grouped["total"].sum())
    grouped["total"] = grouped["total"].round(2)
    grouped["average"] = grouped["average"].round(2)
    grouped["share_pct"] = (
        (grouped["total"] / grand_total * 100.0).round(2) if grand_total > 0 else 0.0
    )
    return grouped


def _style_axes(ax: plt.Axes, grid_axis: str = "y") -> None:
    """Apply consistent, clean styling to a Matplotlib Axes."""
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.spines["left"].set_color(COLOR_GRID)
    ax.spines["bottom"].set_color(COLOR_GRID)
    ax.tick_params(colors=COLOR_MUTED, labelsize=8.6)
    ax.grid(False)
    if grid_axis in ("x", "y", "both"):
        ax.grid(
            True,
            axis=grid_axis,
            linestyle="--",
            linewidth=0.7,
            color=COLOR_GRID,
            alpha=0.85,
        )
    ax.set_axisbelow(True)


def _empty_figure(title: str, message: str = "No transactions in selected range") -> plt.Figure:
    """Return a clean placeholder Matplotlib figure when no data is available."""
    fig, ax = plt.subplots(figsize=(7.2, 3.6), dpi=140)
    fig.patch.set_facecolor("white")
    ax.set_facecolor("white")
    ax.text(
        0.5,
        0.5,
        message,
        ha="center",
        va="center",
        color=COLOR_MUTED,
        fontsize=10,
        transform=ax.transAxes,
    )
    ax.set_title(title, loc="left", fontsize=11.5, fontweight="bold", color=COLOR_NET, pad=12)
    ax.axis("off")
    fig.tight_layout()
    return fig


def plot_monthly_spending_trend(df: pd.DataFrame) -> plt.Figure:
    """(a) Line chart of monthly total spending in INR over time."""
    monthly = get_monthly_summary(df)
    if monthly.empty:
        return _empty_figure(f"Monthly Spending Trend ({CURRENCY_SYMBOL})")

    fig, ax = plt.subplots(figsize=(7.6, 3.8), dpi=140)
    x = list(range(len(monthly)))
    expenses = monthly["Expense"].tolist()

    ax.plot(
        x,
        expenses,
        color=COLOR_EXPENSE,
        marker="o",
        linewidth=2.2,
        markersize=5.5,
        label="Monthly Expense",
        zorder=3,
    )
    ax.fill_between(x, expenses, color=COLOR_EXPENSE, alpha=0.08, zorder=2)

    max_exp = max(expenses) if expenses else 0.0
    offset = max_exp * 0.038 if max_exp > 0 else 100
    for xi, val in zip(x, expenses):
        ax.text(
            xi,
            val + offset,
            format_inr(val, decimals=0),
            ha="center",
            va="bottom",
            fontsize=7.8,
            color=COLOR_NET,
        )

    ax.set_xticks(x)
    ax.set_xticklabels(monthly["month"], rotation=0)
    ax.set_xlabel("Month", labelpad=6)
    ax.set_ylabel(f"Total Spending ({CURRENCY_SYMBOL})", labelpad=6)
    ax.yaxis.set_major_formatter(_inr_tick_formatter())
    ax.set_ylim(0, max_exp * 1.2 if max_exp > 0 else 1000)
    ax.set_title(f"Monthly Spending Trend ({CURRENCY_SYMBOL})", loc="left", color=COLOR_NET, pad=14)
    ax.legend(frameon=False, loc="upper left", fontsize=8.5)
    _style_axes(ax, grid_axis="y")
    fig.tight_layout()
    return fig


def plot_category_spending(
    df: pd.DataFrame, chart_type: str = "bar", tx_type: str = "Expense"
) -> plt.Figure:
    """(b) Category-wise spending chart in INR (supports 'bar' or 'pie')."""
    if chart_type.lower() == "pie":
        return (
            plot_expense_donut(df)
            if tx_type == "Expense"
            else plot_category_breakdown(df, tx_type=tx_type)
        )
    return plot_category_breakdown(df, tx_type=tx_type)


def plot_income_vs_expense_monthly(df: pd.DataFrame) -> plt.Figure:
    """(c) Grouped bar chart comparing monthly income and expense in INR."""
    monthly = get_monthly_summary(df)
    if monthly.empty:
        return _empty_figure(f"Income vs. Expense per Month ({CURRENCY_SYMBOL})")

    fig, ax = plt.subplots(figsize=(7.6, 3.9), dpi=140)
    x = list(range(len(monthly)))
    width = 0.36

    inc_bars = ax.bar(
        [i - width / 2 for i in x],
        monthly["Income"],
        width=width,
        color=COLOR_INCOME,
        label="Income",
        zorder=3,
    )
    exp_bars = ax.bar(
        [i + width / 2 for i in x],
        monthly["Expense"],
        width=width,
        color=COLOR_EXPENSE,
        label="Expense",
        zorder=3,
    )

    max_val = max(float(monthly["Income"].max()), float(monthly["Expense"].max()), 1.0)
    for bar in list(inc_bars) + list(exp_bars):
        h = bar.get_height()
        if h > 0:
            ax.text(
                bar.get_x() + bar.get_width() / 2,
                h + max_val * 0.018,
                format_inr(h, decimals=0),
                ha="center",
                va="bottom",
                fontsize=7.0,
                color=COLOR_MUTED,
            )

    ax.set_xticks(x)
    ax.set_xticklabels(monthly["month"], rotation=0)
    ax.set_xlabel("Month", labelpad=6)
    ax.set_ylabel(f"Amount ({CURRENCY_SYMBOL})", labelpad=6)
    ax.set_ylim(0, max_val * 1.18)
    ax.yaxis.set_major_formatter(_inr_tick_formatter())
    ax.set_title(
        f"Income vs. Expense per Month ({CURRENCY_SYMBOL})",
        loc="left",
        color=COLOR_NET,
        pad=14,
    )
    ax.legend(frameon=False, ncol=2, loc="upper right", fontsize=8.5)
    _style_axes(ax, grid_axis="y")
    fig.tight_layout()
    return fig


def plot_savings_trend(df: pd.DataFrame) -> plt.Figure:
    """(d) Line chart of monthly net savings (Income - Expense) in INR."""
    monthly = get_monthly_summary(df)
    if monthly.empty:
        return _empty_figure(f"Monthly Savings Trend ({CURRENCY_SYMBOL})")

    fig, ax = plt.subplots(figsize=(7.6, 3.8), dpi=140)
    x = list(range(len(monthly)))
    net_vals = monthly["Net"].tolist()

    ax.axhline(0, color=COLOR_MUTED, linewidth=0.9, linestyle="-", alpha=0.6, zorder=1)
    ax.plot(
        x,
        net_vals,
        color=COLOR_SAVINGS,
        marker="o",
        linewidth=2.2,
        markersize=5.5,
        label="Net Savings",
        zorder=3,
    )
    ax.fill_between(
        x,
        net_vals,
        0,
        where=[v >= 0 for v in net_vals],
        color=COLOR_INCOME,
        alpha=0.10,
        interpolate=True,
        zorder=2,
    )
    ax.fill_between(
        x,
        net_vals,
        0,
        where=[v < 0 for v in net_vals],
        color=COLOR_EXPENSE,
        alpha=0.12,
        interpolate=True,
        zorder=2,
    )

    span = max(net_vals) - min(net_vals) if len(net_vals) > 1 else abs(net_vals[0])
    pad = max(span * 0.1, 1500)
    for xi, val in zip(x, net_vals):
        ax.text(
            xi,
            val + (pad * 0.3 if val >= 0 else -pad * 0.3),
            format_inr(val, decimals=0),
            ha="center",
            va="bottom" if val >= 0 else "top",
            fontsize=7.6,
            color=COLOR_NET,
        )

    ax.set_xticks(x)
    ax.set_xticklabels(monthly["month"], rotation=0)
    ax.set_xlabel("Month", labelpad=6)
    ax.set_ylabel(f"Net Savings ({CURRENCY_SYMBOL})", labelpad=6)
    ax.yaxis.set_major_formatter(_inr_tick_formatter())
    ax.set_ylim(min(min(net_vals), 0) - pad, max(max(net_vals), 0) + pad)
    ax.set_title(f"Monthly Savings Trend ({CURRENCY_SYMBOL})", loc="left", color=COLOR_NET, pad=14)
    ax.legend(frameon=False, loc="upper left", fontsize=8.5)
    _style_axes(ax, grid_axis="y")
    fig.tight_layout()
    return fig


def plot_monthly_cashflow(df: pd.DataFrame) -> plt.Figure:
    """Plot monthly income vs. expense grouped bars with net balance line."""
    monthly = get_monthly_summary(df)
    if monthly.empty:
        return _empty_figure(f"Monthly Cashflow ({CURRENCY_SYMBOL})")

    fig, ax = plt.subplots(figsize=(7.6, 3.9), dpi=140)
    x = list(range(len(monthly)))
    width = 0.36
    ax.bar(
        [i - width / 2 for i in x],
        monthly["Income"],
        width=width,
        color=COLOR_INCOME,
        label="Income",
        zorder=3,
    )
    ax.bar(
        [i + width / 2 for i in x],
        monthly["Expense"],
        width=width,
        color=COLOR_EXPENSE,
        label="Expense",
        zorder=3,
    )
    ax.plot(
        x,
        monthly["Net"],
        color=COLOR_NET,
        marker="o",
        linewidth=1.8,
        markersize=4.5,
        label="Net Savings",
        zorder=4,
    )

    ax.set_xticks(x)
    ax.set_xticklabels(monthly["month"], rotation=0)
    ax.set_xlabel("Month", labelpad=6)
    ax.set_ylabel(f"Amount ({CURRENCY_SYMBOL})", labelpad=6)
    ax.yaxis.set_major_formatter(_inr_tick_formatter())
    ax.set_title(f"Monthly Cashflow ({CURRENCY_SYMBOL})", loc="left", color=COLOR_NET, pad=14)
    ax.legend(frameon=False, ncol=3, loc="upper right", fontsize=8.5)
    _style_axes(ax, grid_axis="y")
    fig.tight_layout()
    return fig


def plot_category_breakdown(df: pd.DataFrame, tx_type: str = "Expense") -> plt.Figure:
    """Plot horizontal bar chart of totals by category in INR with share labels."""
    breakdown = get_category_breakdown(df, tx_type=tx_type)
    if breakdown.empty:
        return _empty_figure(f"{tx_type} by Category ({CURRENCY_SYMBOL})")

    ordered = breakdown.iloc[::-1].reset_index(drop=True)
    fig, ax = plt.subplots(figsize=(7.4, max(3.4, len(ordered) * 0.42 + 1.1)), dpi=140)

    bar_color = COLOR_EXPENSE if tx_type == "Expense" else COLOR_INCOME
    bars = ax.barh(
        ordered["category"],
        ordered["total"],
        color=bar_color,
        height=0.62,
        zorder=3,
    )

    max_val = float(ordered["total"].max())
    for bar, total, share in zip(bars, ordered["total"], ordered["share_pct"]):
        ax.text(
            bar.get_width() + max_val * 0.015,
            bar.get_y() + bar.get_height() / 2,
            f"{format_inr(total, decimals=2)} ({share:.1f}%)",
            va="center",
            ha="left",
            fontsize=8.0,
            color=COLOR_NET,
        )

    ax.set_xlim(0, max_val * 1.38)
    ax.set_xlabel(f"Total Amount ({CURRENCY_SYMBOL})", labelpad=6)
    ax.set_ylabel("Category", labelpad=6)
    ax.xaxis.set_major_formatter(_inr_tick_formatter())
    _style_axes(ax, grid_axis="x")
    ax.set_title(f"{tx_type} by Category ({CURRENCY_SYMBOL})", loc="left", color=COLOR_NET, pad=12)
    fig.tight_layout()
    return fig


def plot_expense_donut(df: pd.DataFrame) -> plt.Figure:
    """Plot a donut/pie chart showing expense category shares in INR."""
    breakdown = get_category_breakdown(df, tx_type="Expense")
    if breakdown.empty:
        return _empty_figure(f"Expense Distribution ({CURRENCY_SYMBOL})")

    if len(breakdown) > 6:
        top = breakdown.head(6).copy()
        other_total = float(breakdown.iloc[6:]["total"].sum())
        other_pct = float(breakdown.iloc[6:]["share_pct"].sum())
        other_row = pd.DataFrame(
            [{"category": "Other Categories", "total": other_total, "share_pct": other_pct}]
        )
        plot_df = pd.concat([top[["category", "total", "share_pct"]], other_row], ignore_index=True)
    else:
        plot_df = breakdown[["category", "total", "share_pct"]].copy()

    fig, ax = plt.subplots(figsize=(5.8, 4.0), dpi=140)
    colors = CATEGORY_PALETTE[: len(plot_df)]
    wedges, _ = ax.pie(
        plot_df["total"],
        colors=colors,
        startangle=90,
        wedgeprops={"width": 0.42, "edgecolor": "white", "linewidth": 1.5},
    )

    grand_total = float(plot_df["total"].sum())
    ax.text(
        0,
        0.04,
        format_inr(grand_total, decimals=0),
        ha="center",
        va="center",
        fontsize=11.5,
        fontweight="bold",
        color=COLOR_NET,
    )
    ax.text(
        0,
        -0.14,
        "Total Expenses",
        ha="center",
        va="center",
        fontsize=8,
        color=COLOR_MUTED,
    )

    legend_labels = [
        f"{cat} · {format_inr(tot, decimals=0)} ({pct:.1f}%)"
        for cat, tot, pct in zip(plot_df["category"], plot_df["total"], plot_df["share_pct"])
    ]
    ax.legend(
        wedges,
        legend_labels,
        loc="center left",
        bbox_to_anchor=(1.0, 0.5),
        frameon=False,
        fontsize=7.8,
    )
    ax.set_title(f"Expense Distribution ({CURRENCY_SYMBOL})", loc="left", color=COLOR_NET, pad=10)
    fig.tight_layout()
    return fig


def plot_cumulative_trend(df: pd.DataFrame) -> plt.Figure:
    """Plot cumulative income and cumulative expenses in INR over time."""
    work = _normalize_df(df)
    if work.empty:
        return _empty_figure(f"Cumulative Cashflow Trend ({CURRENCY_SYMBOL})")

    daily = (
        work.pivot_table(
            index="date",
            columns="type",
            values="amount",
            aggfunc="sum",
            fill_value=0.0,
        )
        .sort_index()
    )
    for col in ("Income", "Expense"):
        if col not in daily.columns:
            daily[col] = 0.0

    cum_income = daily["Income"].cumsum()
    cum_expense = daily["Expense"].cumsum()

    fig, ax = plt.subplots(figsize=(7.6, 3.6), dpi=140)
    ax.plot(daily.index, cum_income, color=COLOR_INCOME, linewidth=2.0, label="Cumulative Income")
    ax.fill_between(daily.index, cum_income, color=COLOR_INCOME, alpha=0.08)
    ax.plot(daily.index, cum_expense, color=COLOR_EXPENSE, linewidth=2.0, label="Cumulative Expense")
    ax.fill_between(daily.index, cum_expense, color=COLOR_EXPENSE, alpha=0.08)

    ax.set_xlabel("Date", labelpad=6)
    ax.set_ylabel(f"Cumulative Amount ({CURRENCY_SYMBOL})", labelpad=6)
    ax.yaxis.set_major_formatter(_inr_tick_formatter())
    ax.legend(frameon=False, loc="upper left", fontsize=8.5)
    ax.set_title(
        f"Cumulative Cashflow Trend ({CURRENCY_SYMBOL})",
        loc="left",
        color=COLOR_NET,
        pad=12,
    )
    _style_axes(ax, grid_axis="y")
    fig.autofmt_xdate(rotation=25)
    fig.tight_layout()
    return fig


def fig_to_png_bytes(fig: plt.Figure, dpi: int = 160) -> bytes:
    """Render a Matplotlib Figure to PNG bytes and close it to free memory."""
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=dpi, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    buf.seek(0)
    return buf.getvalue()
