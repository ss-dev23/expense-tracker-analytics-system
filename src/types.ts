export type TransactionType = 'Income' | 'Expense';

export interface Transaction {
  id: number;
  date: string; // YYYY-MM-DD
  type: TransactionType;
  category: string;
  amount: number;
  description: string;
}

export interface KpiSummary {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  savingsRate: number;
  avgExpense: number;
  transactionCount: number;
  topCategory: string;
}

export interface MonthlySummaryRow {
  month: string;
  income: number;
  expense: number;
  net: number;
  savingsRate: number;
  transactions: number;
}

export interface CategoryBreakdownRow {
  category: string;
  count: number;
  total: number;
  average: number;
  min: number;
  max: number;
  sharePct: number;
}

export interface MomComparisonRow {
  month: string;
  monthlyExpense: number;
  previousMonthExpense: number | null;
  absoluteChange: number;
  pctChange: number | null;
}

export interface CumulativePoint {
  date: string;
  dailyExpense: number;
  dailyIncome: number;
  cumulativeIncome: number;
  cumulativeExpense: number;
}

export interface Budget {
  id: number;
  month: string; // YYYY-MM
  category: string;
  monthlyLimit: number;
}

export interface BudgetStatusRow extends Budget {
  spent: number;
  remaining: number;
  pctUsed: number;
  status: 'Over Budget' | 'Near Limit' | 'On Track';
}

export type ActiveView =
  | 'overview'
  | 'transactions'
  | 'budgets'
  | 'analytics'
  | 'sql'
  | 'reports'
  | 'files';

export const DEFAULT_CATEGORIES: Record<TransactionType, string[]> = {
  Income: ['Salary', 'Freelance', 'Investments', 'Bonus', 'Refund', 'UPI Transfer', 'Other'],
  Expense: [
    'Rent',
    'Groceries',
    'Food',
    'Auto/Cab',
    'Transport',
    'Mobile Recharge',
    'Electricity Bill',
    'Bills',
    'Shopping',
    'Entertainment',
    'Movies',
    'UPI Transfer',
    'Healthcare',
    'Other',
  ],
};

export const CATEGORY_COLORS = [
  '#0F766E',
  '#1D4ED8',
  '#B45309',
  '#DC2626',
  '#475569',
  '#0E7490',
  '#4F46E5',
  '#BE123C',
  '#65A30D',
  '#64748B',
];
