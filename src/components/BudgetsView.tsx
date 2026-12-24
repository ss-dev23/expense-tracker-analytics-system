import {useMemo, useState, type FormEvent} from 'react';
import {AlertTriangle, Trash2} from 'lucide-react';
import {DEFAULT_CATEGORIES, type Budget, type BudgetStatusRow, type Transaction} from '../types.ts';
import {formatCurrency} from '../lib/analytics.ts';

interface BudgetsViewProps {
  budgets: Budget[];
  transactions: Transaction[];
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  onSaveBudget: (month: string, category: string, monthlyLimit: number) => void;
  onDeleteBudget: (id: number) => void;
}

export function computeBudgetStatuses(
  budgets: Budget[],
  transactions: Transaction[],
  month: string,
): BudgetStatusRow[] {
  const spendByCat = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== 'Expense') continue;
    if (!tx.date.startsWith(month)) continue;
    spendByCat.set(tx.category, (spendByCat.get(tx.category) ?? 0) + tx.amount);
  }

  return budgets
    .filter((b) => b.month === month)
    .map((b) => {
      const spent = Number((spendByCat.get(b.category) ?? 0).toFixed(2));
      const remaining = Number((b.monthlyLimit - spent).toFixed(2));
      const pctUsed = b.monthlyLimit > 0 ? Number(((spent / b.monthlyLimit) * 100).toFixed(1)) : 0;
      const status: BudgetStatusRow['status'] =
        spent > b.monthlyLimit ? 'Over Budget' : spent >= b.monthlyLimit * 0.85 ? 'Near Limit' : 'On Track';
      return {...b, spent, remaining, pctUsed, status};
    })
    .sort((a, b) => b.pctUsed - a.pctUsed || a.category.localeCompare(b.category));
}

export function BudgetsView({
  budgets,
  transactions,
  selectedMonth,
  onMonthChange,
  onSaveBudget,
  onDeleteBudget,
}: BudgetsViewProps) {
  const [category, setCategory] = useState(DEFAULT_CATEGORIES.Expense[0]);
  const [limit, setLimit] = useState('');
  const [error, setError] = useState<string | null>(null);

  const months = useMemo(() => {
    const set = new Set<string>([selectedMonth, new Date().toISOString().slice(0, 7)]);
    for (const tx of transactions) set.add(tx.date.slice(0, 7));
    for (const b of budgets) set.add(b.month);
    return Array.from(set).sort().reverse();
  }, [transactions, budgets, selectedMonth]);

  const categories = useMemo(
    () =>
      Array.from(
        new Set([
          ...DEFAULT_CATEGORIES.Expense,
          ...transactions.filter((t) => t.type === 'Expense').map((t) => t.category),
        ]),
      ).sort(),
    [transactions],
  );

  const rows = useMemo(
    () => computeBudgetStatuses(budgets, transactions, selectedMonth),
    [budgets, transactions, selectedMonth],
  );

  const overRows = rows.filter((r) => r.status === 'Over Budget');
  const nearRows = rows.filter((r) => r.status === 'Near Limit');
  const totalBudgeted = rows.reduce((acc, r) => acc + r.monthlyLimit, 0);
  const totalSpent = rows.reduce((acc, r) => acc + r.spent, 0);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numericLimit = Number.parseFloat(limit);
    if (!Number.isFinite(numericLimit) || numericLimit <= 0) {
      setError('Monthly limit must be greater than 0.');
      return;
    }
    setError(null);
    onSaveBudget(selectedMonth, category, Math.round(numericLimit * 100) / 100);
    setLimit('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <label htmlFor="budget-month" className="mb-1.5 block text-xs font-medium text-slate-600">
            Budget month
          </label>
          <select
            id="budget-month"
            value={selectedMonth}
            onChange={(e) => onMonthChange(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-3 sm:max-w-xl sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="budget-cat" className="mb-1.5 block text-xs font-medium text-slate-600">
              Expense category
            </label>
            <select
              id="budget-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full sm:w-36">
            <label htmlFor="budget-limit" className="mb-1.5 block text-xs font-medium text-slate-600">
              Monthly limit (₹)
            </label>
            <input
              id="budget-limit"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="3000.00"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Save Budget
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {overRows.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <p>
            <span className="font-semibold">Budget exceeded for {selectedMonth}:</span>{' '}
            {overRows
              .map(
                (r) =>
                  `${r.category} (${formatCurrency(r.spent)} of ${formatCurrency(r.monthlyLimit)})`,
              )
              .join(', ')}
            .
          </p>
        </div>
      )}

      {overRows.length === 0 && nearRows.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            <span className="font-semibold">Approaching limit for {selectedMonth}:</span>{' '}
            {nearRows.map((r) => `${r.category} (${r.pctUsed.toFixed(0)}% used)`).join(', ')}.
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs text-slate-500">Total Budgeted</p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {formatCurrency(totalBudgeted)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs text-slate-500">Actual Spend</p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {formatCurrency(totalSpent)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs text-slate-500">Over Budget</p>
          <p className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${overRows.length > 0 ? 'text-red-600' : 'text-slate-900'}`}>
            {overRows.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs text-slate-500">Near Limit (&ge;85%)</p>
          <p className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${nearRows.length > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
            {nearRows.length}
          </p>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Category Budgets · {selectedMonth}
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">{rows.length} configured</span>
        </div>

        {rows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">No budgets set for {selectedMonth}</p>
            <p className="mt-1 text-xs text-slate-500">
              Use the form above to add monthly spending caps by category.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {rows.map((row) => {
              const barColor =
                row.status === 'Over Budget'
                  ? 'bg-red-600'
                  : row.status === 'Near Limit'
                    ? 'bg-amber-500'
                    : 'bg-teal-700';
              const statusColor =
                row.status === 'Over Budget'
                  ? 'text-red-600'
                  : row.status === 'Near Limit'
                    ? 'text-amber-700'
                    : 'text-teal-700';
              return (
                <div
                  key={row.id}
                  className="grid grid-cols-1 items-center gap-4 px-5 py-4 md:grid-cols-12"
                >
                  <div className="md:col-span-4">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-900">{row.category}</span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className={`font-medium ${statusColor}`}>{row.status}</span>
                    </div>
                    <p className="mt-1 font-mono text-xs tabular-nums text-slate-500">
                      {formatCurrency(row.spent)} of {formatCurrency(row.monthlyLimit)}
                      {' · '}
                      {row.remaining < 0
                        ? `Over by ${formatCurrency(Math.abs(row.remaining))}`
                        : `${formatCurrency(row.remaining)} left`}
                    </p>
                  </div>

                  <div className="md:col-span-6">
                    <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                      <span>Utilization</span>
                      <span className="font-mono tabular-nums text-slate-700">
                        {row.pctUsed.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{width: `${Math.min(100, Math.max(0, row.pctUsed))}%`}}
                      />
                    </div>
                  </div>

                  <div className="flex justify-end md:col-span-2">
                    <button
                      type="button"
                      onClick={() => onDeleteBudget(row.id)}
                      aria-label={`Remove ${row.category} budget`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
