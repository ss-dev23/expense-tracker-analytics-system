import {Download, FileSpreadsheet, FileText} from 'lucide-react';
import type {
  CategoryBreakdownRow,
  KpiSummary,
  MonthlySummaryRow,
  Transaction,
} from '../types.ts';
import {formatCurrency} from '../lib/analytics.ts';
import {
  downloadCategorySummaryCsv,
  downloadPdfReport,
  downloadTransactionsCsv,
} from '../lib/reports.ts';

interface ReportsViewProps {
  transactions: Transaction[];
  kpis: KpiSummary;
  expenseCategories: CategoryBreakdownRow[];
  monthly: MonthlySummaryRow[];
  periodLabel: string;
}

export function ReportsView({
  transactions,
  kpis,
  expenseCategories,
  monthly,
  periodLabel,
}: ReportsViewProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <FileSpreadsheet className="h-5 w-5 text-slate-700" />
            <h2 className="mt-3 text-sm font-semibold text-slate-900">Transactions CSV</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Exports all {transactions.length} filtered entries with id, date, type, category,
              amount, and description columns.
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadTransactionsCsv(transactions)}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download transactions.csv
          </button>
        </section>

        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <FileSpreadsheet className="h-5 w-5 text-slate-700" />
            <h2 className="mt-3 text-sm font-semibold text-slate-900">Category Summary CSV</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Grouped breakdown across {expenseCategories.length} expense categories with counts,
              totals, averages, and share percentages.
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadCategorySummaryCsv(expenseCategories)}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download category_summary.csv
          </button>
        </section>

        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <FileText className="h-5 w-5 text-slate-900" />
            <h2 className="mt-3 text-sm font-semibold text-slate-900">Executive PDF Report</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Formatted summary PDF with KPI header, monthly roll-up, category breakdown, and
              transaction ledger. Matches the ReportLab layout in reports.py.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadPdfReport({
                transactions,
                kpis,
                categories: expenseCategories,
                monthly,
                periodLabel,
              })
            }
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download expense_report.pdf
          </button>
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Report Summary Preview</h2>
          <span className="text-xs text-slate-500">{periodLabel}</span>
        </div>
        <div className="grid grid-cols-2 divide-y divide-slate-100 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="px-5 py-4">
            <p className="text-xs text-slate-500">Income</p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-teal-700">
              {formatCurrency(kpis.totalIncome)}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs text-slate-500">Expense</p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-red-600">
              {formatCurrency(kpis.totalExpense)}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs text-slate-500">Net Balance</p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
              {formatCurrency(kpis.netBalance, true)}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs text-slate-500">Savings Rate</p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
              {kpis.savingsRate.toFixed(1)}%
            </p>
          </div>
        </div>
        {expenseCategories.length > 0 && (
          <div className="border-t border-slate-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 font-medium text-slate-500">
                  <th className="px-5 py-2.5">Expense Category</th>
                  <th className="px-4 py-2.5 text-right">Entries</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                  <th className="px-4 py-2.5 text-right">Average</th>
                  <th className="px-5 py-2.5 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {expenseCategories.map((row) => (
                  <tr key={row.category} className="hover:bg-slate-50/80">
                    <td className="px-5 py-2 font-sans text-slate-700">{row.category}</td>
                    <td className="px-4 py-2 text-right text-slate-600">{row.count}</td>
                    <td className="px-4 py-2 text-right text-slate-900">
                      {formatCurrency(row.total)}
                    </td>
                    <td className="px-4 py-2 text-right text-slate-600">
                      {formatCurrency(row.average)}
                    </td>
                    <td className="px-5 py-2 text-right text-slate-600">
                      {row.sharePct.toFixed(1)}%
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
