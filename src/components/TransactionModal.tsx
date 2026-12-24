import {useEffect, useState, type FormEvent} from 'react';
import {X} from 'lucide-react';
import {DEFAULT_CATEGORIES, type Transaction, type TransactionType} from '../types.ts';

interface TransactionModalProps {
  open: boolean;
  editing: Transaction | null;
  existingCategories: string[];
  onClose: () => void;
  onSave: (tx: Omit<Transaction, 'id'>, existingId?: number) => void;
}

export function TransactionModal({
  open,
  editing,
  existingCategories,
  onClose,
  onSave,
}: TransactionModalProps) {
  const [date, setDate] = useState('2026-12-24');
  const [type, setType] = useState<TransactionType>('Expense');
  const [category, setCategory] = useState('Groceries');
  const [customCategory, setCustomCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setDate(editing.date);
      setType(editing.type);
      setCategory(editing.category);
      setCustomCategory('');
      setAmount(String(editing.amount));
      setDescription(editing.description);
    } else {
      setDate(new Date().toISOString().slice(0, 10));
      setType('Expense');
      setCategory(DEFAULT_CATEGORIES.Expense[0]);
      setCustomCategory('');
      setAmount('');
      setDescription('');
    }
    setError(null);
  }, [open, editing]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const baseCategories = Array.from(
    new Set([...DEFAULT_CATEGORIES[type], ...existingCategories]),
  ).sort();

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const nextList = DEFAULT_CATEGORIES[nextType];
    if (!nextList.includes(category)) {
      setCategory(nextList[0]);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const resolvedCategory = category === '__custom__' ? customCategory.trim() : category.trim();
    const parsedAmount = Number.parseFloat(amount);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Date must use YYYY-MM-DD format.');
      return;
    }
    if (!resolvedCategory) {
      setError('Please enter or select a category.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Amount must be greater than 0.');
      return;
    }

    onSave(
      {
        date,
        type,
        category: resolvedCategory,
        amount: Math.round(parsedAmount * 100) / 100,
        description: description.trim(),
      },
      editing?.id,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="tx-modal-title" className="text-base font-semibold text-slate-900">
            {editing ? `Edit Transaction #${editing.id}` : 'Add Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">Type</label>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              {(['Expense', 'Income'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => handleTypeChange(option)}
                  className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    type === option
                      ? option === 'Income'
                        ? 'bg-white text-teal-700 shadow-xs'
                        : 'bg-white text-red-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-date" className="mb-1.5 block text-xs font-medium text-slate-600">
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 font-mono tabular-nums focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="tx-amount" className="mb-1.5 block text-xs font-medium text-slate-600">
                Amount (₹)
              </label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 font-mono tabular-nums focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tx-category" className="mb-1.5 block text-xs font-medium text-slate-600">
              Category
            </label>
            <select
              id="tx-category"
              value={baseCategories.includes(category) || category === '__custom__' ? category : '__custom__'}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              {baseCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              <option value="__custom__">Custom category...</option>
            </select>
            {category === '__custom__' && (
              <input
                type="text"
                placeholder="Enter category name"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            )}
          </div>

          <div>
            <label htmlFor="tx-desc" className="mb-1.5 block text-xs font-medium text-slate-600">
              Description
            </label>
            <input
              id="tx-desc"
              type="text"
              placeholder="e.g., DMart groceries or auto ride"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              {editing ? 'Update Transaction' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
