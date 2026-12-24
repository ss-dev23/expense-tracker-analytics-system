import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CategoryBreakdownRow,
  CumulativePoint,
  MomComparisonRow,
  MonthlySummaryRow,
} from '../types.ts';
import {formatCurrency, formatShortCurrency} from '../lib/analytics.ts';

interface AnalyticsViewProps {
  cumulative: CumulativePoint[];
  expenseCategories: CategoryBreakdownRow[];
  incomeCategories: CategoryBreakdownRow[];
  monthly: MonthlySummaryRow[];
  mom: MomComparisonRow[];
}

export function AnalyticsView({
  cumulative,
  expenseCategories,
  incomeCategories,
  monthly,
  mom,
}: AnalyticsViewProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-900">Monthly Spending Trend</h2>
            <span className="text-xs text-slate-500">Total expense per month</span>
          </div>
          {monthly.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthly} margin={{top: 8, right: 12, left: 0, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{fill: '#64748B', fontSize: 11}}
                    axisLine={{stroke: '#E2E8F0'}}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={formatShortCurrency}
                    tick={{fill: '#64748B', fontSize: 12}}
                    axisLine={false}
                    tickLine={false}
                    width={54}
                  />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value ?? 0))}
                    contentStyle={{borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12}}
                  />
                  <Line
                    type="monotone"
                    dataKey="expense"
                    name="Monthly Expense"
                    stroke="#DC2626"
                    strokeWidth={2.2}
                    dot={{r: 4, fill: '#DC2626'}}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-900">Monthly Savings Trend</h2>
            <span className="text-xs text-slate-500">Income minus expense</span>
          </div>
          {monthly.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthly} margin={{top: 8, right: 12, left: 0, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <ReferenceLine y={0} stroke="#94A3B8" />
                  <XAxis
                    dataKey="month"
                    tick={{fill: '#64748B', fontSize: 11}}
                    axisLine={{stroke: '#E2E8F0'}}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={formatShortCurrency}
                    tick={{fill: '#64748B', fontSize: 12}}
                    axisLine={false}
                    tickLine={false}
                    width={54}
                  />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value ?? 0), true)}
                    contentStyle={{borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12}}
                  />
                  <Line
                    type="monotone"
                    dataKey="net"
                    name="Net Savings"
                    stroke="#1D4ED8"
                    strokeWidth={2.2}
                    dot={{r: 4, fill: '#1D4ED8'}}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-sm font-semibold text-slate-900">Cumulative Cashflow Trend</h2>
          <span className="text-xs text-slate-500">Running income and expense totals</span>
        </div>
        {cumulative.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cumulative} margin={{top: 8, right: 8, left: 0, bottom: 0}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{fill: '#64748B', fontSize: 11}}
                  tickFormatter={(d: string) => d.slice(5)}
                  axisLine={{stroke: '#E2E8F0'}}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  tickFormatter={formatShortCurrency}
                  tick={{fill: '#64748B', fontSize: 12}}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0))}
                  contentStyle={{borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12}}
                />
                <Legend wrapperStyle={{fontSize: 12, paddingTop: 8}} />
                <Area
                  type="monotone"
                  dataKey="cumulativeIncome"
                  name="Cumulative Income"
                  stroke="#0F766E"
                  fill="#0F766E"
                  fillOpacity={0.09}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="cumulativeExpense"
                  name="Cumulative Expense"
                  stroke="#DC2626"
                  fill="#DC2626"
                  fillOpacity={0.08}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <CategoryBarCard
          title="Expense by Category"
          subtitle="Total spent per category"
          rows={expenseCategories}
          color="#DC2626"
        />
        <CategoryBarCard
          title="Income by Category"
          subtitle="Total received per source"
          rows={incomeCategories}
          color="#0F766E"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Monthly Summary</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 font-medium text-slate-500">
                  <th className="px-5 py-2.5">Month</th>
                  <th className="px-3 py-2.5 text-right">Income</th>
                  <th className="px-3 py-2.5 text-right">Expense</th>
                  <th className="px-3 py-2.5 text-right">Net</th>
                  <th className="px-5 py-2.5 text-right">Savings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {monthly.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center font-sans text-slate-500">
                      No monthly data available.
                    </td>
                  </tr>
                ) : (
                  monthly.map((row) => (
                    <tr key={row.month} className="hover:bg-slate-50/80">
                      <td className="px-5 py-2.5 text-slate-700">{row.month}</td>
                      <td className="px-3 py-2.5 text-right text-teal-700">
                        {formatCurrency(row.income)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-red-600">
                        {formatCurrency(row.expense)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium text-slate-900">
                        {formatCurrency(row.net, true)}
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-600">
                        {row.savingsRate.toFixed(1)}%
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Month-over-Month Expense Variance</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 font-medium text-slate-500">
                  <th className="px-5 py-2.5">Month</th>
                  <th className="px-3 py-2.5 text-right">Expense</th>
                  <th className="px-3 py-2.5 text-right">Prior</th>
                  <th className="px-5 py-2.5 text-right">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {mom.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center font-sans text-slate-500">
                      No expense variance available.
                    </td>
                  </tr>
                ) : (
                  mom.map((row) => (
                    <tr key={row.month} className="hover:bg-slate-50/80">
                      <td className="px-5 py-2.5 text-slate-700">{row.month}</td>
                      <td className="px-3 py-2.5 text-right text-slate-900">
                        {formatCurrency(row.monthlyExpense)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-500">
                        {row.previousMonthExpense === null
                          ? '—'
                          : formatCurrency(row.previousMonthExpense)}
                      </td>
                      <td
                        className={`px-5 py-2.5 text-right ${
                          row.pctChange === null
                            ? 'text-slate-400'
                            : row.pctChange > 0
                              ? 'text-red-600'
                              : 'text-teal-700'
                        }`}
                      >
                        {row.pctChange === null
                          ? 'Baseline'
                          : `${row.pctChange > 0 ? '+' : ''}${row.pctChange.toFixed(1)}%`}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

function CategoryBarCard({
  title,
  subtitle,
  rows,
  color,
}: {
  title: string;
  subtitle: string;
  rows: CategoryBreakdownRow[];
  color: string;
}) {
  const chartHeight = Math.max(220, rows.length * 32 + 32);
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        <span className="text-xs text-slate-500">{subtitle}</span>
      </div>
      {rows.length === 0 ? (
        <EmptyState />
      ) : (
        <div style={{height: chartHeight}} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={rows}
              layout="vertical"
              margin={{top: 4, right: 16, left: 8, bottom: 4}}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
              <XAxis
                type="number"
                tickFormatter={formatShortCurrency}
                tick={{fill: '#64748B', fontSize: 11}}
                axisLine={{stroke: '#E2E8F0'}}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="category"
                tick={{fill: '#334155', fontSize: 12}}
                axisLine={false}
                tickLine={false}
                width={94}
              />
              <Tooltip
                formatter={(value) => formatCurrency(Number(value ?? 0))}
                contentStyle={{borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12}}
              />
              <Bar dataKey="total" name="Total" fill={color} radius={[0, 4, 4, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

function EmptyState() {
  return (
    <div className="flex h-[200px] items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-500">
      No records available for the selected range.
    </div>
  );
}
