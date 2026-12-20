import type { CurrencyCode, FinanceState } from './lifeTypes';
import { addDays, formatMonthYear } from './calculations';

export const FINANCE_CATEGORIES = [
  'Medical & Pharmacy',
  'Groceries',
  'Utilities',
  'Transport',
  'Housing',
  'Family & Care',
  'Personal',
  'Salary / Income',
  'Freelance',
  'Other',
];

export function formatMoney(amount: number, currency: CurrencyCode = 'INR'): string {
  const num = Number.isFinite(amount) ? amount : 0;
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(num);
  } catch {
    const sym = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₹';
    return `${sym}${Math.round(num)}`;
  }
}

export interface FinanceSummary {
  netWorth: number;
  assetsTotal: number;
  debtTotal: number;
  monthlyIncome: number;
  monthlyExpense: number;
  netCashflow: number;
  savingsRatePct: number | null;
  categoryBreakdown: Array<{
    category: string;
    spent: number;
    limit: number | null;
    pctOfLimit: number | null;
    overBudget: boolean;
  }>;
  monthlyTrend: Array<{
    ym: string;
    label: string;
    income: number;
    expense: number;
  }>;
  unpaidBillsCount: number;
  unpaidBillsTotal: number;
}

export function computeFinanceSummary(state: FinanceState, yearMonth: string): FinanceSummary {
  let assetsTotal = 0;
  let debtTotal = 0;
  for (const acc of state.accounts) {
    const bal = Number(acc.balance) || 0;
    if (acc.type === 'Credit') debtTotal += Math.abs(bal);
    else assetsTotal += bal;
  }
  const netWorth = assetsTotal - debtTotal;

  let monthlyIncome = 0;
  let monthlyExpense = 0;
  const spentMap: Record<string, number> = {};

  for (const tx of state.transactions) {
    if (!tx.date || tx.date.slice(0, 7) !== yearMonth) continue;
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'income') monthlyIncome += amt;
    else if (tx.type === 'expense') {
      monthlyExpense += amt;
      spentMap[tx.category] = (spentMap[tx.category] || 0) + amt;
    }
  }

  const netCashflow = monthlyIncome - monthlyExpense;
  const savingsRatePct =
    monthlyIncome > 0 ? Math.round(((monthlyIncome - monthlyExpense) / monthlyIncome) * 100) : null;

  const limitMap: Record<string, number> = {};
  for (const b of state.budgets) {
    limitMap[b.category] = Number(b.monthlyLimit) || 0;
  }
  const allCats = new Set<string>([...Object.keys(spentMap), ...Object.keys(limitMap)]);
  const categoryBreakdown = Array.from(allCats)
    .map((category) => {
      const spent = spentMap[category] || 0;
      const limit = limitMap[category] !== undefined ? limitMap[category] : null;
      const pctOfLimit = limit && limit > 0 ? Math.round((spent / limit) * 100) : null;
      return {
        category,
        spent,
        limit,
        pctOfLimit,
        overBudget: limit !== null && limit > 0 && spent > limit,
      };
    })
    .sort((a, b) => b.spent - a.spent);

  // Last 6 months trend ending at yearMonth
  const months: string[] = [];
  let cursor = `${yearMonth}-15`;
  for (let i = 0; i < 6; i += 1) {
    months.unshift(cursor.slice(0, 7));
    cursor = addDays(`${cursor.slice(0, 7)}-01`, -2);
  }
  const monthlyTrend = months.map((ym) => {
    let income = 0;
    let expense = 0;
    for (const tx of state.transactions) {
      if (tx.date?.slice(0, 7) !== ym) continue;
      if (tx.type === 'income') income += Number(tx.amount) || 0;
      else if (tx.type === 'expense') expense += Number(tx.amount) || 0;
    }
    return {
      ym,
      label: formatMonthYear(ym).split(' ')[0],
      income,
      expense,
    };
  });

  const unpaidBills = state.bills.filter((b) => b.paidMonth !== yearMonth);
  const unpaidBillsCount = unpaidBills.length;
  const unpaidBillsTotal = unpaidBills.reduce((a, b) => a + (Number(b.amount) || 0), 0);

  return {
    netWorth,
    assetsTotal,
    debtTotal,
    monthlyIncome,
    monthlyExpense,
    netCashflow,
    savingsRatePct,
    categoryBreakdown,
    monthlyTrend,
    unpaidBillsCount,
    unpaidBillsTotal,
  };
}
