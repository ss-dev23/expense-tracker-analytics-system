import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CATEGORY_COLORS,
  type CategoryBreakdownRow,
  type KpiSummary,
  type MonthlySummaryRow,
  type Transaction,
} from '../types.ts';
import {formatCurrency, formatShortCurrency} from '../lib/analytics.ts';

interface OverviewViewProps {
  kpis: KpiSummary;
  monthly: MonthlySummaryRow[];
  expenseCategories: CategoryBreakdownRow[];
  transactions: Transaction[];
  onViewAllTransactions: () => void;
  onAddTransaction: () => void;
}

export function OverviewView({
  kpis,
  monthly,
  expenseCategories,
  transactions,
  onViewAllTransactions,
  onAddTransaction,
}: OverviewViewProps) {
  const donutData = (() => {
    if (expenseCategories.length <= 6) return expenseCategories;
    const top = expenseCategories.slice(0, 6);
    const otherTotal = expenseCategories
      .slice(6)
      .reduce((acc, row) => acc + row.total, 0);
    const otherShare = expenseCategories
      .slice(6)
      .reduce((acc, row) => acc + row.sharePct, 0);
    return [
      ...top,
      {
        category: 'Other',
        count: 0,
        total: Number(otherTotal.toFixed(2)),
        average: 0,
        min: 0,
        max: 0,
        sharePct: Number(otherShare.toFixed(1)),
      },
    ];
  })();

  const kpiCards = [
    {
      label: 'Total Income',
      value: formatCurrency(kpis.totalIncome),
      sub: `${transactions.filter((t) => t.type === 'Income').length} deposits`,
      tone: 'text-teal-700',
    },
    {
      label: 'Total Expense',
      value: formatCurrency(kpis.totalExpense),
      sub: `Avg ${formatCurrency(kpis.avgExpense)} / entry`,
      tone: 'text-red-600',
    },
    {
      label: 'Net Balance',
      value: formatCurrency(kpis.netBalance, true),
      sub: kpis.netBalance >= 0 ? 'Positive cashflow' : 'Net deficit',
      tone: kpis.netBalance >= 0 ? 'text-slate-900' : 'text-red-600',
    },
    {
      label: 'Savings Rate',
      value: `${kpis.savingsRate.toFixed(1)}%`,
      sub: `Top spend: ${kpis.topCategory}`,
      tone: 'text-slate-900',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 bg-white px-5 py-4"
          >
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums tracking-tight ${card.tone}`}>
              {card.value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-900">Monthly Cashflow</h2>
            <span className="text-xs text-slate-500">Income vs. Expense and Net</span>
          </div>
          {monthly.length === 0 ? (
            <EmptyChart message="Add transactions to view monthly cashflow." />
          ) : (
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={monthly} margin={{top: 8, right: 8, left: 0, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{fill: '#64748B', fontSize: 12}}
                    axisLine={{stroke: '#E2E8F0'}}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={formatShortCurrency}
                    tick={{fill: '#64748B', fontSize: 12}}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value ?? 0))}
                    contentStyle={{
                      borderRadius: 8,
                      border: '1px solid #E2E8F0',
                      fontSize: 12,
                      boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                    }}
                  />
                  <Legend wrapperStyle={{fontSize: 12, paddingTop: 8}} />
                  <Bar dataKey="income" name="Income" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="expense" name="Expense" fill="#DC2626" radius={[4, 4, 0, 0]} maxBarSize={26} />
                  <Line
                    type="monotone"
                    dataKey="net"
                    name="Net Balance"
                    stroke="#0F172A"
                    strokeWidth={2}
                    dot={{r: 3, fill: '#0F172A'}}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-900">Expense Distribution</h2>
            <span className="text-xs text-slate-500">Share by category</span>
          </div>
          {donutData.length === 0 ? (
            <EmptyChart message="No expenses recorded in this period." />
          ) : (
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="relative h-[220px] w-[220px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="total"
                      nameKey="category"
                      innerRadius={64}
                      outerRadius={94}
                      paddingAngle={1.5}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                    >
                      {donutData.map((entry, idx) => (
                        <Cell
                          key={entry.category}
                          fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatCurrency(Number(value ?? 0))}
                      contentStyle={{
                        borderRadius: 8,
                        border: '1px solid #E2E8F0',
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-mono text-base font-semibold tabular-nums text-slate-900">
                    {formatShortCurrency(kpis.totalExpense)}
                  </span>
                  <span className="text-[11px] text-slate-500">Total spent</span>
                </div>
              </div>

              <div className="w-full min-w-0 space-y-2.5">
                {donutData.map((row, idx) => (
                  <div
                    key={row.category}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="flex min-w-0 items-center gap-2 text-slate-700">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-xs"
                        style={{backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}}
                        aria-hidden="true"
                      />
                      <span className="truncate">{row.category}</span>
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-slate-600">
                      {row.sharePct.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-baseline gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Recent Transactions</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              Showing {Math.min(8, transactions.length)} of {transactions.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onViewAllTransactions}
            className="text-xs font-medium text-slate-700 underline-offset-4 transition-colors hover:text-slate-900 hover:underline whitespace-nowrap"
          >
            View ledger
          </button>
        </div>

        {transactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">No transactions yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Log your first income or expense entry to populate the analytics views.
            </p>
            <button
              type="button"
              onClick={onAddTransaction}
              className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              Add Transaction
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.slice(0, 8).map((tx) => (
                  <tr key={tx.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-2.5 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                      {tx.date}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-medium whitespace-nowrap">
                      <span className={tx.type === 'Income' ? 'text-teal-700' : 'text-red-600'}>
                        {tx.type}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-700 whitespace-nowrap">
                      {tx.category}
                    </td>
                    <td className="max-w-xs truncate px-4 py-2.5 text-xs text-slate-600">
                      {tx.description || '—'}
                    </td>
                    <td
                      className={`px-5 py-2.5 text-right font-mono text-xs font-medium tabular-nums whitespace-nowrap ${
                        tx.type === 'Income' ? 'text-teal-700' : 'text-red-600'
                      }`}
                    >
                      {tx.type === 'Income' ? '+' : '-'}
                      {formatCurrency(tx.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function EmptyChart({message}: {message: string}) {
  return (
    <div className="flex h-[240px] items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-500">
      {message}
    </div>
  );
}
