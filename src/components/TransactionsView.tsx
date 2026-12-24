import {useMemo, useState} from 'react';
import {Pencil, Search, Trash2} from 'lucide-react';
import type {Transaction, TransactionType} from '../types.ts';
import {formatCurrency} from '../lib/analytics.ts';

interface TransactionsViewProps {
  transactions: Transaction[];
  onEdit: (tx: Transaction) => void;
  onDelete: (id: number) => void;
  onAdd: () => void;
}

type SortKey = 'date' | 'amount' | 'category';

export function TransactionsView({
  transactions,
  onEdit,
  onDelete,
  onAdd,
}: TransactionsViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | TransactionType>('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortAsc, setSortAsc] = useState(false);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(transactions.map((t) => t.category))).sort()],
    [transactions],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (typeFilter !== 'All' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'All' && tx.category !== categoryFilter) return false;
        if (
          q &&
          !tx.description.toLowerCase().includes(q) &&
          !tx.category.toLowerCase().includes(q) &&
          !tx.date.includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'date') cmp = a.date.localeCompare(b.date) || a.id - b.id;
        else if (sortKey === 'amount') cmp = a.amount - b.amount;
        else cmp = a.category.localeCompare(b.category);
        return sortAsc ? cmp : -cmp;
      });
  }, [transactions, search, typeFilter, categoryFilter, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((prev) => !prev);
    else {
      setSortKey(key);
      setSortAsc(key === 'category');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search description, category, date..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5">
            {(['All', 'Income', 'Expense'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setTypeFilter(option)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  typeFilter === option
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {option}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? 'All categories' : cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort transactions"
            value={`${sortKey}:${sortAsc ? 'asc' : 'desc'}`}
            onChange={(e) => {
              const [key, dir] = e.target.value.split(':') as [SortKey, 'asc' | 'desc'];
              setSortKey(key);
              setSortAsc(dir === 'asc');
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
          >
            <option value="date:desc">Date (Newest)</option>
            <option value="date:asc">Date (Oldest)</option>
            <option value="amount:desc">Amount (High–Low)</option>
            <option value="amount:asc">Amount (Low–High)</option>
            <option value="category:asc">Category (A–Z)</option>
            <option value="category:desc">Category (Z–A)</option>
          </select>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 text-xs text-slate-500">
          <span className="tabular-nums">
            {filtered.length} matching {filtered.length === 1 ? 'record' : 'records'}
          </span>
          <span className="font-mono tabular-nums text-slate-700">
            Net:{' '}
            {formatCurrency(
              filtered.reduce(
                (acc, tx) => acc + (tx.type === 'Income' ? tx.amount : -tx.amount),
                0,
              ),
              true,
            )}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">No matching transactions</p>
            <p className="mt-1 text-xs text-slate-500">
              Try adjusting your filters or record a new transaction.
            </p>
            <button
              type="button"
              onClick={onAdd}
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
                  <th className="px-5 py-3 w-16">ID</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('date')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                    >
                      Date {sortKey === 'date' ? (sortAsc ? '↑' : '↓') : ''}
                    </button>
                  </th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('category')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                    >
                      Category {sortKey === 'category' ? (sortAsc ? '↑' : '↓') : ''}
                    </button>
                  </th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('amount')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                    >
                      Amount {sortKey === 'amount' ? (sortAsc ? '↑' : '↓') : ''}
                    </button>
                  </th>
                  <th className="px-5 py-3 text-right w-24">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-2.5 font-mono text-xs tabular-nums text-slate-400">
                      #{tx.id}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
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
                    <td className="max-w-sm truncate px-4 py-2.5 text-xs text-slate-600">
                      {tx.description || '—'}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono text-xs font-medium tabular-nums whitespace-nowrap ${
                        tx.type === 'Income' ? 'text-teal-700' : 'text-red-600'
                      }`}
                    >
                      {tx.type === 'Income' ? '+' : '-'}
                      {formatCurrency(tx.amount)}
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          aria-label={`Edit transaction ${tx.id}`}
                          className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(tx.id)}
                          aria-label={`Delete transaction ${tx.id}`}
                          className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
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
