import type {
  Budget,
  CategoryBreakdownRow,
  CumulativePoint,
  KpiSummary,
  MomComparisonRow,
  MonthlySummaryRow,
  Transaction,
  TransactionType,
} from '../types.ts';

export const CURRENCY_SYMBOL = '₹';
export const CURRENCY_CODE = 'INR';

export function formatCurrency(amount: number, showSign = false, symbol = CURRENCY_SYMBOL): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (safe < 0) return `-${symbol}${formatted}`;
  if (showSign && safe > 0) return `+${symbol}${formatted}`;
  return `${symbol}${formatted}`;
}

export function formatShortCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_00_00_000) {
    return `${sign}${CURRENCY_SYMBOL}${(abs / 1_00_00_000).toFixed(2).replace(/\.?0+$/, '')}Cr`;
  }
  if (abs >= 1_00_000) {
    return `${sign}${CURRENCY_SYMBOL}${(abs / 1_00_000).toFixed(2).replace(/\.?0+$/, '')}L`;
  }
  if (abs >= 1000) {
    return `${sign}${CURRENCY_SYMBOL}${(abs / 1000).toFixed(abs % 1000 === 0 ? 0 : 1)}k`;
  }
  return `${sign}${CURRENCY_SYMBOL}${abs.toFixed(0)}`;
}

export function computeKpis(transactions: Transaction[]): KpiSummary {
  if (transactions.length === 0) {
    return {
      totalIncome: 0,
      totalExpense: 0,
      netBalance: 0,
      savingsRate: 0,
      avgExpense: 0,
      transactionCount: 0,
      topCategory: 'None',
    };
  }

  let totalIncome = 0;
  let totalExpense = 0;
  let expenseCount = 0;
  const catTotals = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.type === 'Income') {
      totalIncome += tx.amount;
    } else {
      totalExpense += tx.amount;
      expenseCount += 1;
      catTotals.set(tx.category, (catTotals.get(tx.category) ?? 0) + tx.amount);
    }
  }

  const netBalance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? (netBalance / totalIncome) * 100 : 0;
  const avgExpense = expenseCount > 0 ? totalExpense / expenseCount : 0;

  let topCategory = 'None';
  let topAmount = -1;
  for (const [cat, amt] of catTotals.entries()) {
    if (amt > topAmount) {
      topAmount = amt;
      topCategory = cat;
    }
  }

  return {
    totalIncome: Number(totalIncome.toFixed(2)),
    totalExpense: Number(totalExpense.toFixed(2)),
    netBalance: Number(netBalance.toFixed(2)),
    savingsRate: Number(savingsRate.toFixed(2)),
    avgExpense: Number(avgExpense.toFixed(2)),
    transactionCount: transactions.length,
    topCategory,
  };
}

export function getMonthlySummary(transactions: Transaction[]): MonthlySummaryRow[] {
  const map = new Map<string, {income: number; expense: number; count: number}>();
  for (const tx of transactions) {
    const month = tx.date.slice(0, 7);
    const entry = map.get(month) ?? {income: 0, expense: 0, count: 0};
    if (tx.type === 'Income') entry.income += tx.amount;
    else entry.expense += tx.amount;
    entry.count += 1;
    map.set(month, entry);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => {
      const net = v.income - v.expense;
      const savingsRate = v.income > 0 ? (net / v.income) * 100 : 0;
      return {
        month,
        income: Number(v.income.toFixed(2)),
        expense: Number(v.expense.toFixed(2)),
        net: Number(net.toFixed(2)),
        savingsRate: Number(savingsRate.toFixed(1)),
        transactions: v.count,
      };
    });
}

export function getCategoryBreakdown(
  transactions: Transaction[],
  txType: TransactionType = 'Expense',
): CategoryBreakdownRow[] {
  const map = new Map<string, {count: number; total: number; min: number; max: number}>();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.type !== txType) continue;
    grandTotal += tx.amount;
    const prev = map.get(tx.category);
    if (!prev) {
      map.set(tx.category, {count: 1, total: tx.amount, min: tx.amount, max: tx.amount});
    } else {
      prev.count += 1;
      prev.total += tx.amount;
      prev.min = Math.min(prev.min, tx.amount);
      prev.max = Math.max(prev.max, tx.amount);
    }
  }

  return Array.from(map.entries())
    .map(([category, v]) => ({
      category,
      count: v.count,
      total: Number(v.total.toFixed(2)),
      average: Number((v.total / v.count).toFixed(2)),
      min: Number(v.min.toFixed(2)),
      max: Number(v.max.toFixed(2)),
      sharePct: grandTotal > 0 ? Number(((v.total / grandTotal) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function getMomComparison(transactions: Transaction[]): MomComparisonRow[] {
  const monthly = getMonthlySummary(transactions).filter((m) => m.expense > 0);
  return monthly.map((row, idx) => {
    const prev = idx > 0 ? monthly[idx - 1].expense : null;
    const absoluteChange = prev === null ? 0 : Number((row.expense - prev).toFixed(2));
    const pctChange =
      prev === null || prev === 0
        ? null
        : Number((((row.expense - prev) / prev) * 100).toFixed(2));
    return {
      month: row.month,
      monthlyExpense: row.expense,
      previousMonthExpense: prev,
      absoluteChange,
      pctChange,
    };
  });
}

export function getCumulativeTrend(transactions: Transaction[]): CumulativePoint[] {
  const map = new Map<string, {income: number; expense: number}>();
  for (const tx of transactions) {
    const entry = map.get(tx.date) ?? {income: 0, expense: 0};
    if (tx.type === 'Income') entry.income += tx.amount;
    else entry.expense += tx.amount;
    map.set(tx.date, entry);
  }

  let cumIncome = 0;
  let cumExpense = 0;
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => {
      cumIncome += v.income;
      cumExpense += v.expense;
      return {
        date,
        dailyIncome: Number(v.income.toFixed(2)),
        dailyExpense: Number(v.expense.toFixed(2)),
        cumulativeIncome: Number(cumIncome.toFixed(2)),
        cumulativeExpense: Number(cumExpense.toFixed(2)),
      };
    });
}

export interface ParsedSqlQuery {
  name: string;
  description: string;
  sql: string;
}

export function parseQueriesSql(rawSql: string): ParsedSqlQuery[] {
  const regex = /^--\s*name:\s*([a-zA-Z0-9_]+)\s*$/gm;
  const matches = Array.from(rawSql.matchAll(regex));
  return matches.map((match, idx) => {
    const name = match[1];
    const start = (match.index ?? 0) + match[0].length;
    const end = idx + 1 < matches.length ? (matches[idx + 1].index ?? rawSql.length) : rawSql.length;
    const block = rawSql.slice(start, end).trim();
    const lines = block.split('\n');
    const descLines: string[] = [];
    const sqlLines: string[] = [];
    for (const line of lines) {
      if (line.trim().startsWith('--') && sqlLines.length === 0) {
        descLines.push(line.trim().replace(/^-+\s*/, ''));
      } else {
        sqlLines.push(line);
      }
    }
    return {
      name,
      description: descLines.join(' '),
      sql: sqlLines.join('\n').trim(),
    };
  });
}

export function runNamedQueryClientSide(
  queryName: string,
  transactions: Transaction[],
  budgets: Budget[] = [],
  startDate = '0000-01-01',
  endDate = '9999-12-31',
): Array<Record<string, string | number | null>> {
  switch (queryName) {
    case 'summary_totals': {
      const k = computeKpis(transactions);
      return [
        {
          total_income: k.totalIncome,
          total_expense: k.totalExpense,
          net_balance: k.netBalance,
          savings_rate_pct: k.savingsRate,
          transaction_count: k.transactionCount,
        },
      ];
    }
    case 'monthly_cashflow':
      return getMonthlySummary(transactions).map((m) => ({
        month: m.month,
        income: m.income,
        expense: m.expense,
        net_savings: m.net,
        transactions: m.transactions,
      }));
    case 'category_breakdown':
      return getCategoryBreakdown(transactions, 'Expense').map((c) => ({
        category: c.category,
        transaction_count: c.count,
        total_amount: c.total,
        avg_amount: c.average,
        min_amount: c.min,
        max_amount: c.max,
        share_pct: c.sharePct,
      }));
    case 'income_by_category':
      return getCategoryBreakdown(transactions, 'Income').map((c) => ({
        category: c.category,
        transaction_count: c.count,
        total_amount: c.total,
        share_pct: c.sharePct,
      }));
    case 'top_expenses':
      return [...transactions]
        .filter((t) => t.type === 'Expense')
        .sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date))
        .slice(0, 10)
        .map((t) => ({
          id: t.id,
          date: t.date,
          category: t.category,
          amount: Number(t.amount.toFixed(2)),
          description: t.description,
        }));
    case 'daily_spending_trend': {
      const map = new Map<string, {sum: number; count: number}>();
      for (const tx of transactions) {
        if (tx.type !== 'Expense') continue;
        const prev = map.get(tx.date) ?? {sum: 0, count: 0};
        prev.sum += tx.amount;
        prev.count += 1;
        map.set(tx.date, prev);
      }
      let cumulative = 0;
      return Array.from(map.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, v]) => {
          cumulative += v.sum;
          return {
            date,
            daily_expense: Number(v.sum.toFixed(2)),
            entry_count: v.count,
            cumulative_expense: Number(cumulative.toFixed(2)),
          };
        });
    }
    case 'month_over_month_comparison':
      return getMomComparison(transactions).map((r) => ({
        month: r.month,
        monthly_expense: r.monthlyExpense,
        previous_month_expense: r.previousMonthExpense,
        absolute_change: r.absoluteChange,
        pct_change: r.pctChange,
      }));
    case 'budget_run_rate': {
      const expenses = transactions.filter((t) => t.type === 'Expense');
      if (expenses.length === 0) {
        return [
          {
            active_days: 0,
            span_days: 1,
            total_expense: 0,
            avg_daily_spend: 0,
            projected_30_day_spend: 0,
          },
        ];
      }
      const dates = Array.from(new Set(expenses.map((t) => t.date))).sort();
      const startMs = new Date(`${dates[0]}T00:00:00Z`).getTime();
      const endMs = new Date(`${dates[dates.length - 1]}T00:00:00Z`).getTime();
      const spanDays = Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);
      const totalExpense = expenses.reduce((acc, t) => acc + t.amount, 0);
      const avgDaily = totalExpense / spanDays;
      return [
        {
          active_days: dates.length,
          span_days: spanDays,
          total_expense: Number(totalExpense.toFixed(2)),
          avg_daily_spend: Number(avgDaily.toFixed(2)),
          projected_30_day_spend: Number((avgDaily * 30).toFixed(2)),
        },
      ];
    }
    case 'budget_vs_actual': {
      const startMonth = startDate.slice(0, 7);
      const endMonth = endDate.slice(0, 7);
      const spendMap = new Map<string, number>();
      for (const tx of transactions) {
        if (tx.type !== 'Expense') continue;
        const key = `${tx.date.slice(0, 7)}::${tx.category}`;
        spendMap.set(key, (spendMap.get(key) ?? 0) + tx.amount);
      }
      return budgets
        .filter((b) => b.month >= startMonth && b.month <= endMonth)
        .map((b) => {
          const spent = Number((spendMap.get(`${b.month}::${b.category}`) ?? 0).toFixed(2));
          const remaining = Number((b.monthlyLimit - spent).toFixed(2));
          const pctUsed = b.monthlyLimit > 0 ? Number(((spent / b.monthlyLimit) * 100).toFixed(1)) : 0;
          const status =
            spent > b.monthlyLimit ? 'Over Budget' : spent >= b.monthlyLimit * 0.85 ? 'Near Limit' : 'On Track';
          return {
            month: b.month,
            category: b.category,
            monthly_limit: Number(b.monthlyLimit.toFixed(2)),
            spent,
            remaining,
            pct_used: pctUsed,
            status,
          };
        })
        .sort((a, b) => b.month.localeCompare(a.month) || b.pct_used - a.pct_used);
    }
    default:
      return [];
  }
}
