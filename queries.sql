-- Analytics SQL Queries for Expense Tracker & Analytics System
-- All parameters use SQLite positional (?) placeholders for safe execution.

-- name: summary_totals
-- Aggregate income, expenses, net balance, savings rate, and entry count.
SELECT
    COALESCE(SUM(CASE WHEN type = 'Income' THEN amount ELSE 0 END), 0.0) AS total_income,
    COALESCE(SUM(CASE WHEN type = 'Expense' THEN amount ELSE 0 END), 0.0) AS total_expense,
    COALESCE(SUM(CASE WHEN type = 'Income' THEN amount ELSE -amount END), 0.0) AS net_balance,
    CASE
        WHEN SUM(CASE WHEN type = 'Income' THEN amount ELSE 0 END) > 0 THEN
            ROUND(
                (
                    SUM(CASE WHEN type = 'Income' THEN amount ELSE -amount END) * 100.0
                ) / SUM(CASE WHEN type = 'Income' THEN amount ELSE 0 END),
                2
            )
        ELSE 0.0
    END AS savings_rate_pct,
    COUNT(*) AS transaction_count
FROM transactions
WHERE date BETWEEN ? AND ?;

-- name: monthly_cashflow
-- Monthly income, expense, and net savings rolled up by YYYY-MM.
SELECT
    SUBSTR(date, 1, 7) AS month,
    ROUND(SUM(CASE WHEN type = 'Income' THEN amount ELSE 0 END), 2) AS income,
    ROUND(SUM(CASE WHEN type = 'Expense' THEN amount ELSE 0 END), 2) AS expense,
    ROUND(SUM(CASE WHEN type = 'Income' THEN amount ELSE -amount END), 2) AS net_savings,
    COUNT(*) AS transactions
FROM transactions
WHERE date BETWEEN ? AND ?
GROUP BY SUBSTR(date, 1, 7)
ORDER BY month ASC;

-- name: category_breakdown
-- Expense breakdown by category with transaction count, averages, and % share.
SELECT
    category,
    COUNT(*) AS transaction_count,
    ROUND(SUM(amount), 2) AS total_amount,
    ROUND(AVG(amount), 2) AS avg_amount,
    ROUND(MIN(amount), 2) AS min_amount,
    ROUND(MAX(amount), 2) AS max_amount,
    ROUND(
        SUM(amount) * 100.0 / NULLIF(SUM(SUM(amount)) OVER (), 0),
        2
    ) AS share_pct
FROM transactions
WHERE type = 'Expense'
  AND date BETWEEN ? AND ?
GROUP BY category
ORDER BY total_amount DESC;

-- name: income_by_category
-- Income totals grouped by source category with % share.
SELECT
    category,
    COUNT(*) AS transaction_count,
    ROUND(SUM(amount), 2) AS total_amount,
    ROUND(
        SUM(amount) * 100.0 / NULLIF(SUM(SUM(amount)) OVER (), 0),
        2
    ) AS share_pct
FROM transactions
WHERE type = 'Income'
  AND date BETWEEN ? AND ?
GROUP BY category
ORDER BY total_amount DESC;

-- name: top_expenses
-- Top 10 largest individual expense entries in the selected range.
SELECT
    id,
    date,
    category,
    ROUND(amount, 2) AS amount,
    COALESCE(description, '') AS description
FROM transactions
WHERE type = 'Expense'
  AND date BETWEEN ? AND ?
ORDER BY amount DESC, date DESC
LIMIT 10;

-- name: daily_spending_trend
-- Daily expense total paired with running cumulative spend.
WITH daily AS (
    SELECT
        date,
        ROUND(SUM(amount), 2) AS daily_expense,
        COUNT(*) AS entry_count
    FROM transactions
    WHERE type = 'Expense'
      AND date BETWEEN ? AND ?
    GROUP BY date
)
SELECT
    date,
    daily_expense,
    entry_count,
    ROUND(SUM(daily_expense) OVER (ORDER BY date ASC), 2) AS cumulative_expense
FROM daily
ORDER BY date ASC;

-- name: month_over_month_comparison
-- Compare each month's expense against the prior month using LAG().
WITH monthly AS (
    SELECT
        SUBSTR(date, 1, 7) AS month,
        ROUND(SUM(amount), 2) AS monthly_expense
    FROM transactions
    WHERE type = 'Expense'
      AND date BETWEEN ? AND ?
    GROUP BY SUBSTR(date, 1, 7)
)
SELECT
    month,
    monthly_expense,
    LAG(monthly_expense) OVER (ORDER BY month ASC) AS previous_month_expense,
    ROUND(
        monthly_expense - COALESCE(LAG(monthly_expense) OVER (ORDER BY month ASC), monthly_expense),
        2
    ) AS absolute_change,
    CASE
        WHEN LAG(monthly_expense) OVER (ORDER BY month ASC) IS NULL
          OR LAG(monthly_expense) OVER (ORDER BY month ASC) = 0 THEN NULL
        ELSE ROUND(
            (
                monthly_expense - LAG(monthly_expense) OVER (ORDER BY month ASC)
            ) * 100.0 / LAG(monthly_expense) OVER (ORDER BY month ASC),
            2
        )
    END AS pct_change
FROM monthly
ORDER BY month ASC;

-- name: budget_run_rate
-- Estimate average daily spend and projected 30-day expense run rate.
WITH bounds AS (
    SELECT
        COUNT(DISTINCT date) AS active_days,
        MAX(1, CAST(JULIANDAY(MAX(date)) - JULIANDAY(MIN(date)) + 1 AS INTEGER)) AS span_days,
        COALESCE(SUM(amount), 0.0) AS total_expense
    FROM transactions
    WHERE type = 'Expense'
      AND date BETWEEN ? AND ?
)
SELECT
    active_days,
    span_days,
    ROUND(total_expense, 2) AS total_expense,
    ROUND(total_expense / NULLIF(span_days, 0), 2) AS avg_daily_spend,
    ROUND((total_expense / NULLIF(span_days, 0)) * 30.0, 2) AS projected_30_day_spend
FROM bounds;

-- name: budget_vs_actual
-- Compare monthly category budgets against actual spending and flag overruns.
SELECT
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
WHERE b.month BETWEEN SUBSTR(?, 1, 7) AND SUBSTR(?, 1, 7)
GROUP BY b.month, b.category, b.monthly_limit
ORDER BY b.month DESC, pct_used DESC;
