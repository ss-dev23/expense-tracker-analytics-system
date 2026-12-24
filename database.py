"""SQLite database layer for the Expense Tracker & Analytics System.

All database reads and writes strictly use parameterized SQLite queries
(positional `?` placeholders) to prevent SQL injection and guarantee type safety.
"""

from __future__ import annotations

import re
import sqlite3
from contextlib import contextmanager
from datetime import date as date_cls, datetime
from pathlib import Path
from typing import Any, Iterator

import pandas as pd

DB_PATH = Path(__file__).resolve().parent / "expense_tracker.db"
QUERIES_PATH = Path(__file__).resolve().parent / "queries.sql"

VALID_TYPES = ("Income", "Expense")

DEFAULT_CATEGORIES: dict[str, list[str]] = {
    "Income": ["Salary", "Freelance", "Investments", "Bonus", "Refund", "UPI Transfer", "Other"],
    "Expense": [
        "Rent",
        "Groceries",
        "Food",
        "Auto/Cab",
        "Transport",
        "Mobile Recharge",
        "Electricity Bill",
        "Bills",
        "Shopping",
        "Entertainment",
        "Movies",
        "UPI Transfer",
        "Healthcare",
        "Other",
    ],
}

SAMPLE_TRANSACTIONS: list[tuple[str, str, str, float, str]] = [
    # July 2026
    ("2026-07-01", "Income", "Salary", 65000.00, "Monthly salary credit (NEFT)"),
    ("2026-07-02", "Expense", "Rent", 15000.00, "2BHK flat monthly rent"),
    ("2026-07-04", "Expense", "Groceries", 1850.00, "DMart monthly staples"),
    ("2026-07-05", "Expense", "Electricity Bill", 1640.00, "Monthly electricity bill"),
    ("2026-07-07", "Expense", "Mobile Recharge", 599.00, "Jio 84-day prepaid plan"),
    ("2026-07-10", "Expense", "Auto/Cab", 260.00, "Office commute cab"),
    ("2026-07-12", "Expense", "Food", 420.00, "South Indian dinner order"),
    ("2026-07-15", "Expense", "Movies", 640.00, "Weekend multiplex tickets"),
    ("2026-07-18", "Income", "Freelance", 12500.00, "Python analytics dashboard project"),
    ("2026-07-21", "Expense", "UPI Transfer", 1200.00, "Split dinner with friends"),
    ("2026-07-25", "Expense", "Shopping", 2499.00, "Cotton kurta and trousers"),
    ("2026-07-28", "Expense", "Transport", 180.00, "Metro card recharge"),
    # August 2026
    ("2026-08-01", "Income", "Salary", 65000.00, "Monthly salary credit (NEFT)"),
    ("2026-08-02", "Expense", "Rent", 15000.00, "2BHK flat monthly rent"),
    ("2026-08-05", "Expense", "Electricity Bill", 1890.00, "Summer AC electricity bill"),
    ("2026-08-08", "Expense", "Groceries", 2240.00, "Vegetables, milk, and grains"),
    ("2026-08-11", "Expense", "Bills", 949.00, "Broadband Wi-Fi bill"),
    ("2026-08-14", "Expense", "Auto/Cab", 340.00, "Railway station auto ride"),
    ("2026-08-17", "Expense", "Food", 680.00, "Biryani family lunch"),
    ("2026-08-20", "Income", "Investments", 3200.00, "Mutual fund dividend payout"),
    ("2026-08-22", "Expense", "Entertainment", 1150.00, "Live stand-up comedy show"),
    ("2026-08-26", "Expense", "Shopping", 3200.00, "Running shoes"),
    # September 2026
    ("2026-09-01", "Income", "Salary", 65000.00, "Monthly salary credit (NEFT)"),
    ("2026-09-02", "Expense", "Rent", 15000.00, "2BHK flat monthly rent"),
    ("2026-09-05", "Expense", "Groceries", 1920.00, "BigBasket weekly order"),
    ("2026-09-07", "Expense", "Bills", 840.00, "LPG gas cylinder refill"),
    ("2026-09-10", "Expense", "Electricity Bill", 1520.00, "Monthly electricity bill"),
    ("2026-09-12", "Expense", "Auto/Cab", 145.00, "Auto to market"),
    ("2026-09-16", "Income", "Freelance", 15000.00, "SQLite reporting script"),
    ("2026-09-19", "Expense", "Food", 540.00, "Cafe lunch with team"),
    ("2026-09-22", "Expense", "Movies", 480.00, "Evening movie ticket and snacks"),
    ("2026-09-27", "Expense", "UPI Transfer", 2500.00, "Family contribution via UPI"),
    # October 2026
    ("2026-10-01", "Income", "Salary", 68000.00, "Monthly salary credit (NEFT)"),
    ("2026-10-02", "Expense", "Rent", 15000.00, "2BHK flat monthly rent"),
    ("2026-10-05", "Expense", "Groceries", 2480.00, "Festive sweets and groceries"),
    ("2026-10-08", "Expense", "Electricity Bill", 1710.00, "Monthly electricity bill"),
    ("2026-10-10", "Expense", "Mobile Recharge", 719.00, "Airtel 84-day recharge"),
    ("2026-10-14", "Expense", "Shopping", 4650.00, "Diwali festive clothes and decor"),
    ("2026-10-19", "Expense", "Food", 790.00, "Festive dinner outing"),
    ("2026-10-23", "Expense", "Transport", 450.00, "Intercity bus ticket"),
    ("2026-10-27", "Expense", "Entertainment", 899.00, "Annual OTT subscription"),
    # November 2026
    ("2026-11-01", "Income", "Salary", 68000.00, "Monthly salary credit (NEFT)"),
    ("2026-11-02", "Expense", "Rent", 15000.00, "2BHK flat monthly rent"),
    ("2026-11-05", "Expense", "Groceries", 2150.00, "Monthly kitchen provisions"),
    ("2026-11-08", "Expense", "Electricity Bill", 1420.00, "Monthly electricity bill"),
    ("2026-11-11", "Income", "Bonus", 18000.00, "Diwali performance bonus"),
    ("2026-11-14", "Expense", "Bills", 949.00, "Broadband Wi-Fi bill"),
    ("2026-11-18", "Expense", "Auto/Cab", 290.00, "Morning cab ride"),
    ("2026-11-22", "Expense", "Food", 360.00, "Dosa and filter coffee"),
    ("2026-11-26", "Expense", "Shopping", 2890.00, "Winter jacket and muffler"),
    ("2026-11-29", "Expense", "Movies", 720.00, "Sunday family movie"),
    # December 2026
    ("2026-12-01", "Income", "Salary", 68000.00, "Monthly salary credit (NEFT)"),
    ("2026-12-02", "Expense", "Rent", 15000.00, "2BHK flat monthly rent"),
    ("2026-12-05", "Expense", "Groceries", 2310.00, "Monthly supermarket haul"),
    ("2026-12-08", "Expense", "Electricity Bill", 1380.00, "Monthly electricity bill"),
    ("2026-12-10", "Expense", "Mobile Recharge", 349.00, "Monthly mobile recharge"),
    ("2026-12-12", "Income", "Investments", 4500.00, "Year-end dividend credit"),
    ("2026-12-14", "Expense", "Auto/Cab", 385.00, "Airport shuttle cab"),
    ("2026-12-16", "Expense", "Food", 695.00, "Team lunch outing"),
    ("2026-12-19", "Expense", "Shopping", 4850.00, "Year-end gifts and headphones"),
    ("2026-12-21", "Expense", "Entertainment", 1250.00, "Concert pass"),
    ("2026-12-22", "Expense", "UPI Transfer", 1500.00, "Home utility share via UPI"),
]

SAMPLE_BUDGETS: list[tuple[str, str, float]] = [
    ("2026-12", "Rent", 15000.00),
    ("2026-12", "Groceries", 3000.00),
    ("2026-12", "Electricity Bill", 1800.00),
    ("2026-12", "Food", 750.00),
    ("2026-12", "Shopping", 4000.00),
    ("2026-12", "Entertainment", 1500.00),
    ("2026-12", "Auto/Cab", 600.00),
]


@contextmanager
def get_connection(db_path: Path = DB_PATH) -> Iterator[sqlite3.Connection]:
    """Yield a configured SQLite connection that commits on success and rolls back on error."""
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: Path = DB_PATH) -> None:
    """Create the SQLite database file, transactions table, and budgets table if absent."""
    try:
        db_path.parent.mkdir(parents=True, exist_ok=True)
        with get_connection(db_path) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS transactions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    date TEXT NOT NULL,
                    type TEXT CHECK(type IN ('Income','Expense')) NOT NULL,
                    category TEXT NOT NULL,
                    amount REAL NOT NULL CHECK(amount > 0),
                    description TEXT
                );
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS budgets (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    month TEXT NOT NULL,
                    category TEXT NOT NULL,
                    monthly_limit REAL NOT NULL CHECK(monthly_limit > 0),
                    UNIQUE(month, category)
                );
                """
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_transactions_date
                ON transactions (date);
                """
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_transactions_type_category
                ON transactions (type, category);
                """
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_budgets_month
                ON budgets (month);
                """
            )
    except (sqlite3.Error, OSError) as exc:
        raise RuntimeError(f"Database error during init_db(): {exc}") from exc


def _validate_id(record_id: int) -> int:
    """Validate that a transaction ID is a positive integer."""
    if isinstance(record_id, bool) or not isinstance(record_id, int):
        try:
            if isinstance(record_id, bool):
                raise ValueError("id must be a positive integer")
            parsed = int(record_id)
        except (TypeError, ValueError) as exc:
            raise ValueError(f"id must be a positive integer, got {record_id!r}") from exc
    else:
        parsed = record_id

    if parsed <= 0:
        raise ValueError(f"id must be greater than 0, got {parsed}")
    return parsed


def _validate_transaction(
    tx_date: str | date_cls,
    tx_type: str,
    category: str,
    amount: float,
    description: str | None,
) -> tuple[str, str, str, float, str]:
    """Validate and normalize transaction fields before persisting."""
    if isinstance(tx_date, datetime):
        date_str = tx_date.date().isoformat()
    elif isinstance(tx_date, date_cls):
        date_str = tx_date.isoformat()
    else:
        if tx_date is None or not str(tx_date).strip():
            raise ValueError("date is required and must use YYYY-MM-DD format")
        date_str = str(tx_date).strip()
        try:
            datetime.strptime(date_str, "%Y-%m-%d")
        except ValueError as exc:
            raise ValueError(
                f"date must use YYYY-MM-DD format, got {tx_date!r}"
            ) from exc

    if tx_type is None:
        raise ValueError(f"type must be one of {VALID_TYPES}")
    clean_type = str(tx_type).strip()
    if clean_type not in VALID_TYPES:
        raise ValueError(f"type must be one of {VALID_TYPES}, got {clean_type!r}")

    if category is None:
        raise ValueError("category is required")
    clean_category = str(category).strip()
    if not clean_category:
        raise ValueError("category cannot be empty")

    if isinstance(amount, bool):
        raise ValueError("amount must be a numeric value greater than 0")
    try:
        numeric_amount = float(amount)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"amount must be a valid number, got {amount!r}") from exc

    if numeric_amount != numeric_amount or numeric_amount in (float("inf"), float("-inf")):
        raise ValueError("amount must be a finite number greater than 0")

    clean_amount = round(numeric_amount, 2)
    if clean_amount <= 0:
        raise ValueError(f"amount must be greater than 0, got {amount!r}")

    clean_desc = "" if description is None else str(description).strip()
    return date_str, clean_type, clean_category, clean_amount, clean_desc


def add_transaction(
    date: str | date_cls,
    type: str,
    category: str,
    amount: float,
    description: str = "",
    db_path: Path = DB_PATH,
) -> int:
    """Insert a single transaction and return its generated ID."""
    date_str, clean_type, clean_category, clean_amount, clean_desc = (
        _validate_transaction(date, type, category, amount, description)
    )
    try:
        with get_connection(db_path) as conn:
            cursor = conn.execute(
                """
                INSERT INTO transactions (date, type, category, amount, description)
                VALUES (?, ?, ?, ?, ?);
                """,
                (date_str, clean_type, clean_category, clean_amount, clean_desc),
            )
            return int(cursor.lastrowid)
    except sqlite3.Error as exc:
        raise RuntimeError(f"Database error while adding transaction: {exc}") from exc


def get_all_transactions(db_path: Path = DB_PATH) -> pd.DataFrame:
    """Return all transactions from SQLite as a Pandas DataFrame."""
    columns = ["id", "date", "type", "category", "amount", "description"]
    try:
        with get_connection(db_path) as conn:
            df = pd.read_sql_query(
                """
                SELECT id, date, type, category, amount, COALESCE(description, '') AS description
                FROM transactions
                ORDER BY date DESC, id DESC;
                """,
                conn,
            )
        if df.empty:
            return pd.DataFrame(columns=columns)
        return df[columns]
    except sqlite3.Error as exc:
        raise RuntimeError(f"Database error while fetching transactions: {exc}") from exc


def get_transaction_by_id(
    id: int, db_path: Path = DB_PATH
) -> dict[str, Any] | None:
    """Fetch one transaction record by primary key."""
    clean_id = _validate_id(id)
    try:
        with get_connection(db_path) as conn:
            row = conn.execute(
                """
                SELECT id, date, type, category, amount, COALESCE(description, '') AS description
                FROM transactions
                WHERE id = ?;
                """,
                (clean_id,),
            ).fetchone()
            return dict(row) if row else None
    except sqlite3.Error as exc:
        raise RuntimeError(
            f"Database error while fetching transaction #{clean_id}: {exc}"
        ) from exc


def update_transaction(
    id: int,
    date: str | date_cls,
    type: str,
    category: str,
    amount: float,
    description: str = "",
    db_path: Path = DB_PATH,
) -> bool:
    """Update an existing transaction by ID. Returns True if a row changed."""
    clean_id = _validate_id(id)
    date_str, clean_type, clean_category, clean_amount, clean_desc = (
        _validate_transaction(date, type, category, amount, description)
    )
    try:
        with get_connection(db_path) as conn:
            cursor = conn.execute(
                """
                UPDATE transactions
                SET date = ?, type = ?, category = ?, amount = ?, description = ?
                WHERE id = ?;
                """,
                (date_str, clean_type, clean_category, clean_amount, clean_desc, clean_id),
            )
            return cursor.rowcount > 0
    except sqlite3.Error as exc:
        raise RuntimeError(
            f"Database error while updating transaction #{clean_id}: {exc}"
        ) from exc


def delete_transaction(id: int, db_path: Path = DB_PATH) -> bool:
    """Delete a transaction by ID. Returns True if a row was removed."""
    clean_id = _validate_id(id)
    try:
        with get_connection(db_path) as conn:
            cursor = conn.execute(
                "DELETE FROM transactions WHERE id = ?;",
                (clean_id,),
            )
            return cursor.rowcount > 0
    except sqlite3.Error as exc:
        raise RuntimeError(
            f"Database error while deleting transaction #{clean_id}: {exc}"
        ) from exc


def get_transactions(
    start_date: str | date_cls | None = None,
    end_date: str | date_cls | None = None,
    tx_type: str | None = None,
    category: str | None = None,
    search: str | None = None,
    db_path: Path = DB_PATH,
) -> list[dict[str, Any]]:
    """Fetch transactions filtered with parameterized SQL predicates."""
    clauses: list[str] = []
    params: list[Any] = []

    if start_date:
        sd = start_date.isoformat() if isinstance(start_date, date_cls) else str(start_date)
        clauses.append("date >= ?")
        params.append(sd)

    if end_date:
        ed = end_date.isoformat() if isinstance(end_date, date_cls) else str(end_date)
        clauses.append("date <= ?")
        params.append(ed)

    if tx_type and tx_type in VALID_TYPES:
        clauses.append("type = ?")
        params.append(tx_type)

    if category and category != "All":
        clauses.append("category = ?")
        params.append(category)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        clauses.append("(description LIKE ? OR category LIKE ?)")
        params.extend([pattern, pattern])

    sql = (
        "SELECT id, date, type, category, amount, COALESCE(description, '') AS description "
        "FROM transactions"
    )
    if clauses:
        sql += " WHERE " + " AND ".join(clauses)
    sql += " ORDER BY date DESC, id DESC;"

    try:
        with get_connection(db_path) as conn:
            rows = conn.execute(sql, tuple(params)).fetchall()
            return [dict(row) for row in rows]
    except sqlite3.Error as exc:
        raise RuntimeError(f"Database error while querying transactions: {exc}") from exc


def _validate_month(month: str) -> str:
    """Validate that month uses strict YYYY-MM format."""
    if month is None or not str(month).strip():
        raise ValueError("month is required and must use YYYY-MM format")
    clean = str(month).strip()
    try:
        datetime.strptime(clean, "%Y-%m")
    except ValueError as exc:
        raise ValueError(f"month must use YYYY-MM format, got {month!r}") from exc
    return clean


def set_budget(
    month: str,
    category: str,
    monthly_limit: float,
    db_path: Path = DB_PATH,
) -> int:
    """Create or update a monthly spending budget for a category.

    Uses parameterized SQLite UPSERT semantics on (month, category).
    Returns the budget row ID.
    """
    clean_month = _validate_month(month)
    if category is None or not str(category).strip():
        raise ValueError("category is required")
    clean_category = str(category).strip()

    if isinstance(monthly_limit, bool):
        raise ValueError("monthly_limit must be a positive number")
    try:
        numeric_limit = float(monthly_limit)
    except (TypeError, ValueError) as exc:
        raise ValueError(
            f"monthly_limit must be a valid number, got {monthly_limit!r}"
        ) from exc

    if numeric_limit != numeric_limit or numeric_limit in (float("inf"), float("-inf")):
        raise ValueError("monthly_limit must be a finite positive number")
    clean_limit = round(numeric_limit, 2)
    if clean_limit <= 0:
        raise ValueError(f"monthly_limit must be greater than 0, got {monthly_limit!r}")

    try:
        with get_connection(db_path) as conn:
            conn.execute(
                """
                INSERT INTO budgets (month, category, monthly_limit)
                VALUES (?, ?, ?)
                ON CONFLICT(month, category)
                DO UPDATE SET monthly_limit = excluded.monthly_limit;
                """,
                (clean_month, clean_category, clean_limit),
            )
            row = conn.execute(
                "SELECT id FROM budgets WHERE month = ? AND category = ?;",
                (clean_month, clean_category),
            ).fetchone()
            return int(row["id"]) if row else 0
    except sqlite3.Error as exc:
        raise RuntimeError(f"Database error while saving budget: {exc}") from exc


def get_budgets(month: str | None = None, db_path: Path = DB_PATH) -> pd.DataFrame:
    """Return configured monthly budgets as a Pandas DataFrame."""
    columns = ["id", "month", "category", "monthly_limit"]
    try:
        with get_connection(db_path) as conn:
            if month is not None and str(month).strip():
                clean_month = _validate_month(month)
                df = pd.read_sql_query(
                    """
                    SELECT id, month, category, monthly_limit
                    FROM budgets
                    WHERE month = ?
                    ORDER BY category ASC;
                    """,
                    conn,
                    params=(clean_month,),
                )
            else:
                df = pd.read_sql_query(
                    """
                    SELECT id, month, category, monthly_limit
                    FROM budgets
                    ORDER BY month DESC, category ASC;
                    """,
                    conn,
                )
        return pd.DataFrame(columns=columns) if df.empty else df[columns]
    except sqlite3.Error as exc:
        raise RuntimeError(f"Database error while fetching budgets: {exc}") from exc


def delete_budget(id: int, db_path: Path = DB_PATH) -> bool:
    """Delete a budget entry by ID. Returns True if a row was removed."""
    clean_id = _validate_id(id)
    try:
        with get_connection(db_path) as conn:
            cursor = conn.execute("DELETE FROM budgets WHERE id = ?;", (clean_id,))
            return cursor.rowcount > 0
    except sqlite3.Error as exc:
        raise RuntimeError(f"Database error while deleting budget #{clean_id}: {exc}") from exc


def get_budget_status(month: str, db_path: Path = DB_PATH) -> pd.DataFrame:
    """Compare monthly budgets against actual Expense spending for the given month."""
    clean_month = _validate_month(month)
    columns = [
        "id",
        "month",
        "category",
        "monthly_limit",
        "spent",
        "remaining",
        "pct_used",
        "status",
    ]
    try:
        with get_connection(db_path) as conn:
            df = pd.read_sql_query(
                """
                SELECT
                    b.id,
                    b.month,
                    b.category,
                    ROUND(b.monthly_limit, 2) AS monthly_limit,
                    ROUND(COALESCE(SUM(t.amount), 0.0), 2) AS spent,
                    ROUND(b.monthly_limit - COALESCE(SUM(t.amount), 0.0), 2) AS remaining,
                    ROUND(
                        COALESCE(SUM(t.amount), 0.0) * 100.0 / NULLIF(b.monthly_limit, 0),
                        1
                    ) AS pct_used,
                    CASE
                        WHEN COALESCE(SUM(t.amount), 0.0) > b.monthly_limit THEN 'Over Budget'
                        WHEN COALESCE(SUM(t.amount), 0.0) >= b.monthly_limit * 0.85 THEN 'Near Limit'
                        ELSE 'On Track'
                    END AS status
                FROM budgets b
                LEFT JOIN transactions t
                    ON t.category = b.category
                   AND t.type = 'Expense'
                   AND SUBSTR(t.date, 1, 7) = b.month
                WHERE b.month = ?
                GROUP BY b.id, b.month, b.category, b.monthly_limit
                ORDER BY pct_used DESC, b.category ASC;
                """,
                conn,
                params=(clean_month,),
            )
        return pd.DataFrame(columns=columns) if df.empty else df[columns]
    except sqlite3.Error as exc:
        raise RuntimeError(
            f"Database error while computing budget status for {clean_month}: {exc}"
        ) from exc


def get_categories(
    tx_type: str | None = None, db_path: Path = DB_PATH
) -> list[str]:
    """Return sorted distinct categories present in the DB merged with defaults."""
    base = set(
        DEFAULT_CATEGORIES.get(tx_type, [])
        if tx_type in VALID_TYPES
        else DEFAULT_CATEGORIES["Income"] + DEFAULT_CATEGORIES["Expense"]
    )
    try:
        with get_connection(db_path) as conn:
            if tx_type in VALID_TYPES:
                rows = conn.execute(
                    "SELECT DISTINCT category FROM transactions WHERE type = ?;",
                    (tx_type,),
                ).fetchall()
            else:
                rows = conn.execute("SELECT DISTINCT category FROM transactions;").fetchall()
        base.update(row["category"] for row in rows if row["category"])
    except sqlite3.Error as exc:
        raise RuntimeError(f"Database error while fetching categories: {exc}") from exc
    return sorted(base)


def get_date_bounds(db_path: Path = DB_PATH) -> tuple[str | None, str | None]:
    """Return (min_date, max_date) across stored transactions."""
    try:
        with get_connection(db_path) as conn:
            row = conn.execute(
                "SELECT MIN(date) AS min_date, MAX(date) AS max_date FROM transactions;"
            ).fetchone()
        if row and row["min_date"] and row["max_date"]:
            return str(row["min_date"]), str(row["max_date"])
        return None, None
    except sqlite3.Error as exc:
        raise RuntimeError(f"Database error while fetching date bounds: {exc}") from exc


def count_transactions(db_path: Path = DB_PATH) -> int:
    """Return total row count in the transactions table."""
    try:
        with get_connection(db_path) as conn:
            row = conn.execute("SELECT COUNT(*) AS cnt FROM transactions;").fetchone()
        return int(row["cnt"]) if row else 0
    except sqlite3.Error as exc:
        raise RuntimeError(f"Database error while counting transactions: {exc}") from exc


def seed_sample_data(db_path: Path = DB_PATH, replace: bool = False) -> int:
    """Insert sample transactions and sample monthly budgets for demo purposes."""
    init_db(db_path)
    try:
        with get_connection(db_path) as conn:
            if replace:
                conn.execute("DELETE FROM transactions;")
                conn.execute("DELETE FROM budgets;")
            else:
                existing = conn.execute("SELECT COUNT(*) AS cnt FROM transactions;").fetchone()
                if existing and int(existing["cnt"]) > 0:
                    return 0
            conn.executemany(
                """
                INSERT INTO transactions (date, type, category, amount, description)
                VALUES (?, ?, ?, ?, ?);
                """,
                SAMPLE_TRANSACTIONS,
            )
            conn.executemany(
                """
                INSERT OR IGNORE INTO budgets (month, category, monthly_limit)
                VALUES (?, ?, ?);
                """,
                SAMPLE_BUDGETS,
            )
            return len(SAMPLE_TRANSACTIONS)
    except sqlite3.Error as exc:
        raise RuntimeError(f"Database error while seeding sample data: {exc}") from exc


def clear_all_transactions(db_path: Path = DB_PATH) -> None:
    """Remove all rows from the transactions table."""
    try:
        with get_connection(db_path) as conn:
            conn.execute("DELETE FROM transactions;")
    except sqlite3.Error as exc:
        raise RuntimeError(f"Database error while clearing transactions: {exc}") from exc


def load_named_queries(queries_path: Path = QUERIES_PATH) -> dict[str, dict[str, str]]:
    """Parse queries.sql into a mapping of query name -> {description, sql}."""
    try:
        content = queries_path.read_text(encoding="utf-8")
    except OSError as exc:
        raise RuntimeError(f"Could not read queries file {queries_path}: {exc}") from exc

    pattern = re.compile(r"^--\s*name:\s*([a-zA-Z0-9_]+)\s*$", re.MULTILINE)
    matches = list(pattern.finditer(content))

    queries: dict[str, dict[str, str]] = {}
    for idx, match in enumerate(matches):
        name = match.group(1)
        start = match.end()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(content)
        block = content[start:end].strip()

        desc_lines: list[str] = []
        sql_lines: list[str] = []
        for line in block.splitlines():
            if line.strip().startswith("--") and not sql_lines:
                desc_lines.append(line.strip().lstrip("-").strip())
            else:
                sql_lines.append(line)

        queries[name] = {
            "description": " ".join(desc_lines),
            "sql": "\n".join(sql_lines).strip(),
        }
    return queries


def execute_named_query(
    name: str,
    params: tuple[Any, ...] = (),
    db_path: Path = DB_PATH,
    queries_path: Path = QUERIES_PATH,
) -> list[dict[str, Any]]:
    """Execute a named query from queries.sql with positional parameters."""
    queries = load_named_queries(queries_path)
    if name not in queries:
        raise KeyError(f"Unknown query name: {name!r}")
    sql = queries[name]["sql"]
    try:
        with get_connection(db_path) as conn:
            rows = conn.execute(sql, params).fetchall()
            return [dict(row) for row in rows]
    except sqlite3.Error as exc:
        raise RuntimeError(f"Database error while executing query {name!r}: {exc}") from exc
