import {useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  BarChart3,
  Database,
  FileCode2,
  FileDown,
  LayoutDashboard,
  List,
  Menu,
  Plus,
  RotateCcw,
  Target,
  X,
} from 'lucide-react';
import {SAMPLE_BUDGETS, SAMPLE_TRANSACTIONS} from './data/sampleTransactions.ts';
import {
  computeKpis,
  formatCurrency,
  getCategoryBreakdown,
  getCumulativeTrend,
  getMomComparison,
  getMonthlySummary,
} from './lib/analytics.ts';
import type {ActiveView, Budget, Transaction} from './types.ts';
import {OverviewView} from './components/OverviewView.tsx';
import {TransactionsView} from './components/TransactionsView.tsx';
import {BudgetsView, computeBudgetStatuses} from './components/BudgetsView.tsx';
import {AnalyticsView} from './components/AnalyticsView.tsx';
import {SqlQueriesView} from './components/SqlQueriesView.tsx';
import {ReportsView} from './components/ReportsView.tsx';
import {ProjectFilesView} from './components/ProjectFilesView.tsx';
import {TransactionModal} from './components/TransactionModal.tsx';

const STORAGE_KEY = 'expense_tracker_transactions_v2';
const BUDGETS_STORAGE_KEY = 'expense_tracker_budgets_v2';

const NAV_ITEMS: Array<{id: ActiveView; label: string; icon: typeof LayoutDashboard}> = [
  {id: 'overview', label: 'Overview', icon: LayoutDashboard},
  {id: 'transactions', label: 'Transactions', icon: List},
  {id: 'budgets', label: 'Budgets', icon: Target},
  {id: 'analytics', label: 'Analytics', icon: BarChart3},
  {id: 'sql', label: 'SQL Queries', icon: Database},
  {id: 'reports', label: 'Reports', icon: FileDown},
  {id: 'files', label: 'Python Files', icon: FileCode2},
];

function loadInitialTransactions(): Transaction[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Transaction[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback to sample dataset if localStorage is unavailable or corrupted
  }
  return SAMPLE_TRANSACTIONS;
}

function loadInitialBudgets(): Budget[] {
  try {
    const raw = localStorage.getItem(BUDGETS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Budget[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback to sample budgets
  }
  return SAMPLE_BUDGETS;
}

export default function App() {
  const [transactions, setTransactions] = useState<Transaction[]>(loadInitialTransactions);
  const [budgets, setBudgets] = useState<Budget[]>(loadInitialBudgets);
  const [budgetMonth, setBudgetMonth] = useState('2026-12');
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [startDate, setStartDate] = useState('2026-07-01');
  const [endDate, setEndDate] = useState('2026-12-31');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    } catch {
      // Ignore storage quota issues
    }
  }, [transactions]);

  useEffect(() => {
    try {
      localStorage.setItem(BUDGETS_STORAGE_KEY, JSON.stringify(budgets));
    } catch {
      // Ignore storage quota issues
    }
  }, [budgets]);

  const filteredTransactions = useMemo(
    () =>
      transactions
        .filter((tx) => tx.date >= startDate && tx.date <= endDate)
        .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
    [transactions, startDate, endDate],
  );

  const existingCategories = useMemo(
    () => Array.from(new Set(transactions.map((t) => t.category))).sort(),
    [transactions],
  );

  const kpis = useMemo(() => computeKpis(filteredTransactions), [filteredTransactions]);
  const monthly = useMemo(() => getMonthlySummary(filteredTransactions), [filteredTransactions]);
  const expenseCategories = useMemo(
    () => getCategoryBreakdown(filteredTransactions, 'Expense'),
    [filteredTransactions],
  );
  const incomeCategories = useMemo(
    () => getCategoryBreakdown(filteredTransactions, 'Income'),
    [filteredTransactions],
  );
  const mom = useMemo(() => getMomComparison(filteredTransactions), [filteredTransactions]);
  const cumulative = useMemo(
    () => getCumulativeTrend(filteredTransactions),
    [filteredTransactions],
  );

  const periodLabel = `${startDate} to ${endDate}`;
  const activeNav = NAV_ITEMS.find((item) => item.id === activeView) ?? NAV_ITEMS[0];

  const handleOpenAdd = () => {
    setEditingTx(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (tx: Transaction) => {
    setEditingTx(tx);
    setModalOpen(true);
  };

  const handleSave = (payload: Omit<Transaction, 'id'>, existingId?: number) => {
    if (existingId !== undefined) {
      setTransactions((prev) =>
        prev.map((tx) => (tx.id === existingId ? {...payload, id: existingId} : tx)),
      );
    } else {
      setTransactions((prev) => {
        const nextId = prev.reduce((max, tx) => Math.max(max, tx.id), 0) + 1;
        return [{...payload, id: nextId}, ...prev];
      });
      if (payload.date < startDate) setStartDate(payload.date);
      if (payload.date > endDate) setEndDate(payload.date);
    }
  };

  const handleDelete = (id: number) => {
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
  };

  const handleSaveBudget = (month: string, category: string, monthlyLimit: number) => {
    setBudgets((prev) => {
      const existing = prev.find((b) => b.month === month && b.category === category);
      if (existing) {
        return prev.map((b) => (b.id === existing.id ? {...b, monthlyLimit} : b));
      }
      const nextId = prev.reduce((max, b) => Math.max(max, b.id), 0) + 1;
      return [...prev, {id: nextId, month, category, monthlyLimit}];
    });
  };

  const handleDeleteBudget = (id: number) => {
    setBudgets((prev) => prev.filter((b) => b.id !== id));
  };

  const handleResetDemo = () => {
    setTransactions(SAMPLE_TRANSACTIONS);
    setBudgets(SAMPLE_BUDGETS);
    setBudgetMonth('2026-12');
    setStartDate('2026-07-01');
    setEndDate('2026-12-31');
  };

  const overBudgetItems = useMemo(
    () =>
      computeBudgetStatuses(budgets, transactions, endDate.slice(0, 7)).filter(
        (b) => b.status === 'Over Budget',
      ),
    [budgets, transactions, endDate],
  );

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
          Expense Ledger
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeView;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveView(item.id);
                setMobileMenuOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4 space-y-3">
        <p className="text-xs font-medium text-slate-700">Date range</p>
        <div className="space-y-2">
          <div>
            <label htmlFor="filter-start" className="mb-1 block text-[11px] text-slate-500">
              Start date
            </label>
            <input
              id="filter-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-800 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="filter-end" className="mb-1 block text-[11px] text-slate-500">
              End date
            </label>
            <input
              id="filter-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-800 focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetDemo}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset sample data
        </button>

        <p className="text-[11px] text-slate-500 tabular-nums">
          {transactions.length} total entries · SQLite schema
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white lg:block lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline whitespace-nowrap">
                Expense Tracker &amp; Analytics
              </span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-semibold text-slate-900">{activeNav.label}</h1>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Transaction
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-5 py-6 lg:px-8">
          {startDate > endDate && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              Start date must be on or before end date. Adjust the date range in the sidebar.
            </div>
          )}

          {activeView === 'overview' && (
            <div className="space-y-5">
              {overBudgetItems.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <span>
                      <span className="font-semibold">
                        Monthly budget exceeded ({endDate.slice(0, 7)}):
                      </span>{' '}
                      {overBudgetItems
                        .map(
                          (b) =>
                            `${b.category} (${formatCurrency(b.spent)} / ${formatCurrency(b.monthlyLimit)})`,
                        )
                        .join(', ')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setBudgetMonth(endDate.slice(0, 7));
                      setActiveView('budgets');
                    }}
                    className="font-semibold underline underline-offset-4 hover:text-red-950 whitespace-nowrap"
                  >
                    Review budgets
                  </button>
                </div>
              )}
              <OverviewView
                kpis={kpis}
                monthly={monthly}
                expenseCategories={expenseCategories}
                transactions={filteredTransactions}
                onViewAllTransactions={() => setActiveView('transactions')}
                onAddTransaction={handleOpenAdd}
              />
            </div>
          )}

          {activeView === 'transactions' && (
            <TransactionsView
              transactions={filteredTransactions}
              onEdit={handleOpenEdit}
              onDelete={handleDelete}
              onAdd={handleOpenAdd}
            />
          )}

          {activeView === 'budgets' && (
            <BudgetsView
              budgets={budgets}
              transactions={transactions}
              selectedMonth={budgetMonth}
              onMonthChange={setBudgetMonth}
              onSaveBudget={handleSaveBudget}
              onDeleteBudget={handleDeleteBudget}
            />
          )}

          {activeView === 'analytics' && (
            <AnalyticsView
              cumulative={cumulative}
              expenseCategories={expenseCategories}
              incomeCategories={incomeCategories}
              monthly={monthly}
              mom={mom}
            />
          )}

          {activeView === 'sql' && (
            <SqlQueriesView
              transactions={filteredTransactions}
              budgets={budgets}
              startDate={startDate}
              endDate={endDate}
            />
          )}

          {activeView === 'reports' && (
            <ReportsView
              transactions={filteredTransactions}
              kpis={kpis}
              expenseCategories={expenseCategories}
              monthly={monthly}
              periodLabel={periodLabel}
            />
          )}

          {activeView === 'files' && <ProjectFilesView />}
        </main>
      </div>

      <TransactionModal
        open={modalOpen}
        editing={editingTx}
        existingCategories={existingCategories}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
