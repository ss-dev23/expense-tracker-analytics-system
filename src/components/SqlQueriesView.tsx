import {useMemo, useState} from 'react';
import {Check, Copy} from 'lucide-react';
import type {Budget, Transaction} from '../types.ts';
import {parseQueriesSql, runNamedQueryClientSide} from '../lib/analytics.ts';
import {RAW_QUERIES_SQL} from '../lib/projectFiles.ts';

interface SqlQueriesViewProps {
  transactions: Transaction[];
  budgets: Budget[];
  startDate: string;
  endDate: string;
}

export function SqlQueriesView({
  transactions,
  budgets,
  startDate,
  endDate,
}: SqlQueriesViewProps) {
  const queries = useMemo(() => parseQueriesSql(RAW_QUERIES_SQL), []);
  const [selectedName, setSelectedName] = useState(queries[0]?.name ?? 'summary_totals');
  const [copied, setCopied] = useState(false);

  const active = queries.find((q) => q.name === selectedName) ?? queries[0];
  const rows = useMemo(
    () =>
      active
        ? runNamedQueryClientSide(active.name, transactions, budgets, startDate, endDate)
        : [],
    [active, transactions, budgets, startDate, endDate],
  );
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  const handleCopy = async () => {
    if (!active) return;
    await navigator.clipboard.writeText(active.sql);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <aside className="rounded-xl border border-slate-200 bg-white p-3 lg:col-span-4">
        <p className="px-2.5 pb-2 pt-1 text-xs font-medium text-slate-500">
          queries.sql ({queries.length} queries)
        </p>
        <div className="space-y-0.5">
          {queries.map((q) => (
            <button
              key={q.name}
              type="button"
              onClick={() => setSelectedName(q.name)}
              className={`w-full rounded-lg px-3 py-2 text-left transition-colors ${
                q.name === active?.name
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <p className="font-mono text-xs font-medium">{q.name}</p>
              <p
                className={`mt-0.5 line-clamp-1 text-[11px] ${
                  q.name === active?.name ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {q.description}
              </p>
            </button>
          ))}
        </div>
      </aside>

      <div className="space-y-5 lg:col-span-8">
        {active && (
          <>
            <section className="rounded-xl border border-slate-200 bg-white">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 className="font-mono text-sm font-semibold text-slate-900">{active.name}</h2>
                  <p className="mt-1 text-xs text-slate-500">{active.description}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-teal-700" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy SQL'}
                </button>
              </div>
              <pre className="overflow-x-auto bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100">
                <code>{active.sql}</code>
              </pre>
              <div className="border-t border-slate-200 bg-slate-50 px-5 py-2.5 font-mono text-[11px] text-slate-600">
                Bound params: (?, ?) = (&apos;{startDate}&apos;, &apos;{endDate}&apos;)
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h3 className="text-xs font-semibold text-slate-900">Query Result</h3>
                <span className="text-xs text-slate-500 tabular-nums">{rows.length} rows</span>
              </div>
              {rows.length === 0 ? (
                <p className="px-5 py-8 text-center text-xs text-slate-500">
                  No rows returned for the selected date range.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 font-mono font-medium text-slate-500">
                        {columns.map((col) => (
                          <th key={col} className="px-4 py-2.5 whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                      {rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/80">
                          {columns.map((col) => (
                            <td key={col} className="px-4 py-2 text-slate-700 whitespace-nowrap">
                              {row[col] === null || row[col] === '' ? '—' : String(row[col])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
