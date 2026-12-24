# Expense Tracker & Analytics System

A personal finance and expense analytics application built with **Python, SQLite, Pandas, Matplotlib, Streamlit, and ReportLab**. Record income and expense transactions, monitor monthly category budgets with overrun alerts, explore interactive financial charts, inspect parameterized SQL analytics queries, and export formatted CSV and PDF reports.

---

## Features

- **SQLite Persistence & Integrity (`database.py`)**: Stores transactions and monthly budgets in `expense_tracker.db` with `CHECK` constraints (`type IN ('Income','Expense')`, `amount > 0`, `monthly_limit > 0`), unique `(month, category)` budget rules, strict input validation, docstrings, and `try/except` error handling using parameterized queries only.
- **Full CRUD Management**: Add, read (single record or full Pandas DataFrame), update, and delete transactions with confirmation safeguards and `st.session_state` flash messaging.
- **Monthly Budgets & Warnings**: Define monthly spending limits per category in the `budgets` table and automatically receive warnings on both the **Dashboard** and **Budgets** pages when spending reaches **≥85%** (`Near Limit`) or exceeds **100%** (`Over Budget`).
- **Financial KPIs & Charts (`analytics.py`)**: Computes total income, total expense, net savings, savings rate %, average monthly expense, and top spending category, plus four consistently styled Matplotlib charts returning `Figure` objects:
  - Monthly spending trend (line chart)
  - Category-wise spending (bar or pie/donut chart)
  - Income vs. expense per month (grouped bar chart)
  - Monthly savings trend (line chart)
- **Search, Filter & Sort**: Filter records by date range, type, or category; search across descriptions, categories, and dates; and sort by date, amount, or category.
- **SQL Analytics Library (`queries.sql`)**: Nine named, parameterized SQLite queries covering totals, monthly cashflow, category shares, top expenses, daily cumulative spend, month-over-month `LAG()` variance, 30-day run rate, and budget vs. actual tracking.
- **CSV & PDF Exports (`reports.py`)**: Export filtered transactions as UTF-8 CSV bytes or generate a formatted ReportLab PDF containing a title, generated date, KPI summary table, monthly roll-up table, category breakdown table, and embedded chart images.
- **Indian Rupee (`INR`, `₹`) Formatting (`config.py`)**: Uses centralized `CURRENCY_SYMBOL = "₹"`, `CURRENCY_CODE = "INR"`, and `format_inr()` with Indian lakh/crore digit grouping (e.g., `₹1,25,000.50`) across the UI, charts, tables, CSV headers, and Unicode TTF ReportLab PDFs.
- **Empty-Database Onboarding**: Displays a friendly welcome state with quick actions to load realistic Indian Rupee sample data or add a first transaction when `expense_tracker.db` is empty.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Language | Python 3.10+ |
| Web UI | Streamlit |
| Database | SQLite 3 (via Python `sqlite3` with parameterized queries) |
| Data Analysis | Pandas |
| Visualization | Matplotlib |
| PDF Generation | ReportLab |
| Companion Preview | React, TypeScript, Vite, Tailwind CSS, Recharts, jsPDF |

---

## Folder Structure

```text
.
├── config.py            # INR currency constants (₹ / INR) and format_inr() helper
├── app.py               # Streamlit entry point (Dashboard, Add, Manage, Budgets, Reports)
├── database.py          # SQLite schema, init_db(), CRUD, budgets, and parameterized helpers
├── queries.sql          # 9 named parameterized SQLite analytics queries
├── analytics.py         # Pandas KPI aggregations and Matplotlib chart functions
├── reports.py           # CSV export and ReportLab PDF report generator (Unicode TTF ₹ support)
├── test_crud.py         # Smoke test script for format_inr(), insert, read, update, validation, and delete
├── requirements.txt     # Python package dependencies
├── expense_tracker.db   # SQLite database file (created automatically by init_db())
└── README.md            # Project documentation
```

---

## Setup & Running Locally

### 1. Create and activate a virtual environment (recommended)

```bash
python -m venv .venv

# macOS / Linux
source .venv/bin/activate

# Windows (PowerShell)
.venv\Scripts\Activate.ps1
```

### 2. Install Python dependencies

```bash
pip install -r requirements.txt
```

### 3. Run the CRUD test script (optional)

```bash
python test_crud.py
```

### 4. Launch the Streamlit app

```bash
streamlit run app.py
```

The database file `expense_tracker.db` is initialized automatically on startup via `database.init_db()`. Click **Load sample dataset** in the sidebar if you want to explore the dashboard and budget alerts immediately with demo data.

---

## Database Schema

### `transactions`

```sql
CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    type TEXT CHECK(type IN ('Income','Expense')) NOT NULL,
    category TEXT NOT NULL,
    amount REAL NOT NULL CHECK(amount > 0),
    description TEXT
);
```

### `budgets`

```sql
CREATE TABLE IF NOT EXISTS budgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    month TEXT NOT NULL,
    category TEXT NOT NULL,
    monthly_limit REAL NOT NULL CHECK(monthly_limit > 0),
    UNIQUE(month, category)
);
```

---

## Future Improvements

- **Recurring Transactions**: Automatically schedule repeating income and bills (rent, salary, subscriptions).
- **CSV Import & Bank Sync**: Upload bank statement CSVs with column mapping and duplicate detection.
- **Multi-Currency Support**: Track expenses in multiple currencies with historical exchange rate conversion.
- **Automated Unit Test Suite**: Expand `test_crud.py` into a full `pytest` suite covering `analytics.py`, `reports.py`, and budget edge cases using temporary databases.
- **User Accounts & Cloud Backup**: Add authentication and scheduled encrypted database backups for multi-device use.
- **Goal Tracking & Forecasting**: Add savings goals and simple time-series spending projections per category.
