import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Landmark,
  Pencil,
  PiggyBank,
  Plus,
  Repeat,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type {
  CurrencyCode,
  FinanceAccount,
  FinanceBill,
  FinanceBudget,
  FinanceGoal,
  FinanceRecurring,
  FinanceState,
  FinanceTransaction,
} from '../lib/lifeTypes';
import { uid } from '../lib/store';
import { addDays, formatDateShort, formatMonthYear, nowInKolkata } from '../lib/calculations';
import { computeFinanceSummary, FINANCE_CATEGORIES, formatMoney } from '../lib/finance';
import { DonutRingCard, SegmentedPill, type DonutSegment } from './MotionWidgets';
import { GradientIconTile } from './AppIcons';
import { SheetModal } from './UiPrimitives';

interface FinanceViewProps {
  finance: FinanceState;
  onChange: (next: FinanceState) => void;
  onToast: (msg: string) => void;
}

type FinTab = 'dashboard' | 'ledger' | 'budgets' | 'accounts';

export function FinanceView({ finance, onChange, onToast }: FinanceViewProps) {
  const today = nowInKolkata().date;
  const [yearMonth, setYearMonth] = useState(today.slice(0, 7));
  const [tab, setTab] = useState<FinTab>('dashboard');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');

  const [txModal, setTxModal] = useState<FinanceTransaction | 'new' | null>(null);
  const [accModal, setAccModal] = useState<FinanceAccount | 'new' | null>(null);
  const [goalModal, setGoalModal] = useState<FinanceGoal | 'new' | null>(null);
  const [billModal, setBillModal] = useState<FinanceBill | 'new' | null>(null);
  const [recurringModal, setRecurringModal] = useState<FinanceRecurring | 'new' | null>(null);
  const [budgetModal, setBudgetModal] = useState(false);

  const recurringList = finance.recurring || [];
  const dueRecurring = recurringList.filter((r) => r.active && r.lastAppliedYm !== yearMonth);
  const summary = computeFinanceSummary(finance, yearMonth);
  const cur = finance.currency;

  const stepMonth = (delta: number) => {
    const base = `${yearMonth}-15`;
    const shifted = addDays(base, delta * 30);
    setYearMonth(shifted.slice(0, 7));
  };

  const monthTxs = finance.transactions
    .filter((tx) => tx.date.slice(0, 7) === yearMonth)
    .filter((tx) => (typeFilter === 'all' ? true : tx.type === typeFilter))
    .filter((tx) =>
      search.trim()
        ? `${tx.category} ${tx.note || ''}`.toLowerCase().includes(search.trim().toLowerCase())
        : true
    )
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const saveTx = (tx: FinanceTransaction, isNew: boolean) => {
    let nextAccounts = finance.accounts;
    if (isNew && tx.accountId) {
      nextAccounts = finance.accounts.map((a) => {
        if (a.id !== tx.accountId) return a;
        const delta = tx.type === 'income' ? tx.amount : tx.type === 'expense' ? -tx.amount : 0;
        return { ...a, balance: a.balance + delta };
      });
    }
    const nextTxs = isNew
      ? [...finance.transactions, tx]
      : finance.transactions.map((t) => (t.id === tx.id ? tx : t));
    onChange({ ...finance, accounts: nextAccounts, transactions: nextTxs });
    setTxModal(null);
    onToast(isNew ? 'Transaction added' : 'Transaction updated');
  };

  const deleteTx = (id: string) => {
    onChange({
      ...finance,
      transactions: finance.transactions.filter((t) => t.id !== id),
    });
    onToast('Transaction deleted');
  };

  const markBillPaid = (bill: FinanceBill) => {
    const nextBills = finance.bills.map((b) =>
      b.id === bill.id ? { ...b, paidMonth: yearMonth } : b
    );
    const defaultAcc = finance.accounts.find((a) => a.type === 'Bank')?.id || finance.accounts[0]?.id || '';
    const newTx: FinanceTransaction = {
      id: uid(),
      date: today,
      type: 'expense',
      amount: bill.amount,
      category: bill.category,
      accountId: defaultAcc,
      note: `Bill: ${bill.title}`,
      created: new Date().toISOString(),
    };
    const nextAccounts = finance.accounts.map((a) =>
      a.id === defaultAcc ? { ...a, balance: a.balance - bill.amount } : a
    );
    onChange({
      ...finance,
      bills: nextBills,
      accounts: nextAccounts,
      transactions: [...finance.transactions, newTx],
    });
    onToast(`Marked "${bill.title}" paid and logged expense`);
  };

  const applyRecurringTemplates = (items: FinanceRecurring[]) => {
    const due = items.filter((r) => r.active && r.lastAppliedYm !== yearMonth);
    if (due.length === 0) {
      onToast(`All recurring entries already applied for ${formatMonthYear(yearMonth)}`);
      return;
    }
    let nextAccounts = finance.accounts.slice();
    const addedTxs: FinanceTransaction[] = [];
    const appliedIds = new Set<string>();

    for (const r of due) {
      const targetAccId = r.accountId || nextAccounts[0]?.id || '';
      const safeDay = String(Math.min(Math.max(1, r.dayOfMonth || 1), 28)).padStart(2, '0');
      addedTxs.push({
        id: uid(),
        date: `${yearMonth}-${safeDay}`,
        type: r.type,
        amount: r.amount,
        category: r.category,
        accountId: targetAccId,
        note: `Recurring: ${r.title}`,
        recurring: true,
        created: new Date().toISOString(),
      });
      if (targetAccId) {
        nextAccounts = nextAccounts.map((a) =>
          a.id === targetAccId
            ? { ...a, balance: a.balance + (r.type === 'income' ? r.amount : -r.amount) }
            : a
        );
      }
      appliedIds.add(r.id);
    }

    const nextRecurring = recurringList.map((r) =>
      appliedIds.has(r.id) ? { ...r, lastAppliedYm: yearMonth } : r
    );
    onChange({
      ...finance,
      accounts: nextAccounts,
      transactions: [...finance.transactions, ...addedTxs],
      recurring: nextRecurring,
    });
    onToast(`Applied ${addedTxs.length} recurring entr${addedTxs.length === 1 ? 'y' : 'ies'} for ${formatMonthYear(yearMonth)}`);
  };

  const exportCsv = () => {
    const header = 'Date,Type,Category,Amount,Note\n';
    const rowsCsv = finance.transactions
      .slice()
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .map((t) => `${t.date},${t.type},"${t.category.replace(/"/g, '""')}",${t.amount},"${(t.note || '').replace(/"/g, '""')}"`)
      .join('\n');
    const blob = new Blob([header + rowsCsv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LifeOS-finance-${yearMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Finance CSV exported');
  };

  const maxTrend = Math.max(1, ...summary.monthlyTrend.flatMap((m) => [m.income, m.expense]));

  return (
    <div className="space-y-4 sm:space-y-5 animate-view">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
        <div className="hidden md:block">
          <h1 className="font-display text-2xl font-bold tracking-tight">Personal Finance</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Net worth, cashflow, budgets, bills &amp; savings goals
          </p>
        </div>

        <div className="flex items-center justify-between md:justify-end w-full md:w-auto gap-2">
          <div className="flex items-center rounded-xl border px-1 shrink-0" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <button type="button" onClick={() => stepMonth(-1)} aria-label="Previous month" className="min-h-[40px] min-w-[34px] flex items-center justify-center">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold tabular-nums px-1.5">{formatMonthYear(yearMonth)}</span>
            <button type="button" onClick={() => stepMonth(1)} aria-label="Next month" className="min-h-[40px] min-w-[34px] flex items-center justify-center">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <select
              value={cur}
              onChange={(e) => onChange({ ...finance, currency: e.target.value as CurrencyCode })}
              aria-label="Currency"
              className="min-h-[40px] px-2 rounded-xl border text-xs font-semibold"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <option value="INR">₹ INR</option>
              <option value="USD">$ USD</option>
              <option value="EUR">€ EUR</option>
            </select>

            <button
              type="button"
              onClick={() => setTxModal('new')}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1 accent-btn"
            >
              <Plus className="w-4 h-4" strokeWidth={2.3} />
              <span className="sm:hidden">Add</span>
              <span className="hidden sm:inline">Add transaction</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 KPI Strip: Horizontal swipe carousel on mobile, 2/4-col grid on tablet/desktop */}
      <div className="no-scrollbar flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-3 overflow-x-auto snap-x snap-mandatory -mx-3.5 px-3.5 md:mx-0 md:px-0 pb-1">
        <div className="w-[72%] shrink-0 snap-start md:w-auto rounded-2xl border p-4 glass-surface interactive-card space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>Net Worth</span>
            <GradientIconTile gradient="linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)" glow="rgba(37, 99, 235, 0.35)" size="sm">
              <Landmark className="w-4 h-4" strokeWidth={2.2} />
            </GradientIconTile>
          </div>
          <div className="font-display text-xl font-bold font-mono-num">{formatMoney(summary.netWorth, cur)}</div>
          <span className="text-[11px]" style={{ color: 'var(--muted)' }}>{finance.accounts.length} accounts</span>
        </div>
        <div className="w-[72%] shrink-0 snap-start md:w-auto rounded-2xl border p-4 glass-surface interactive-card space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>Month Income</span>
            <GradientIconTile gradient="linear-gradient(135deg, #059669 0%, #10b981 100%)" glow="rgba(5, 150, 105, 0.35)" size="sm">
              <TrendingUp className="w-4 h-4" strokeWidth={2.2} />
            </GradientIconTile>
          </div>
          <div className="font-display text-xl font-bold font-mono-num" style={{ color: 'var(--dose)' }}>
            {formatMoney(summary.monthlyIncome, cur)}
          </div>
          <span className="text-[11px]" style={{ color: 'var(--muted)' }}>{formatMonthYear(yearMonth)}</span>
        </div>
        <div className="w-[72%] shrink-0 snap-start md:w-auto rounded-2xl border p-4 glass-surface interactive-card space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>Month Expenses</span>
            <GradientIconTile gradient="linear-gradient(135deg, #e11d48 0%, #fb7185 100%)" glow="rgba(225, 29, 72, 0.35)" size="sm">
              <TrendingDown className="w-4 h-4" strokeWidth={2.2} />
            </GradientIconTile>
          </div>
          <div className="font-display text-xl font-bold font-mono-num" style={{ color: 'var(--leak)' }}>
            {formatMoney(summary.monthlyExpense, cur)}
          </div>
          <span className="text-[11px]" style={{ color: 'var(--muted)' }}>{summary.unpaidBillsCount} bills pending</span>
        </div>
        <div className="w-[72%] shrink-0 snap-start md:w-auto rounded-2xl border p-4 glass-surface interactive-card space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>Net Cashflow</span>
            <GradientIconTile gradient="linear-gradient(135deg, var(--accent) 0%, var(--accent-2) 100%)" glow="var(--accent-glow)" size="sm">
              <PiggyBank className="w-4 h-4" strokeWidth={2.2} />
            </GradientIconTile>
          </div>
          <div className="font-display text-xl font-bold font-mono-num">
            {formatMoney(summary.netCashflow, cur)}
          </div>
          <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
            {summary.savingsRatePct !== null ? `Savings rate ${summary.savingsRatePct}%` : 'No income logged'}
          </span>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <SegmentedPill
        id="finance-tabs"
        label="Finance views"
        value={tab}
        onChange={setTab}
        options={[
          { id: 'dashboard', label: 'Overview' },
          { id: 'ledger', label: 'Ledger' },
          { id: 'budgets', label: 'Budgets & Bills' },
          { id: 'accounts', label: 'Accounts & Goals' },
        ]}
      />

      {dueRecurring.length > 0 && (
        <div
          className="rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Repeat className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <div className="text-xs">
              <span className="font-semibold">
                {dueRecurring.length} recurring template{dueRecurring.length === 1 ? '' : 's'} ready for {formatMonthYear(yearMonth)}
              </span>
              <span className="ml-1.5" style={{ color: 'var(--muted)' }}>
                ({dueRecurring.map((r) => r.title).slice(0, 2).join(', ')}{dueRecurring.length > 2 ? '…' : ''})
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => applyRecurringTemplates(dueRecurring)}
              className="min-h-[36px] px-3.5 rounded-xl text-xs font-semibold accent-btn"
            >
              Apply for {formatMonthYear(yearMonth)}
            </button>
          </div>
        </div>
      )}

      {tab === 'dashboard' && (() => {
        const donutColors = [
          'var(--accent)',
          'var(--finance)',
          'var(--family)',
          'var(--urine)',
          'var(--leak)',
          'var(--dose)',
        ];
        const donutSegments: DonutSegment[] = summary.categoryBreakdown
          .filter((c) => c.spent > 0)
          .slice(0, 6)
          .map((c, idx) => ({
            key: c.category,
            label: c.category,
            value: c.spent,
            displayValue: formatMoney(c.spent, cur),
            color: donutColors[idx % donutColors.length],
          }));
        const totalSaved = finance.goals.reduce((s, g) => s + (Number(g.savedAmount) || 0), 0);
        const totalTarget = finance.goals.reduce((s, g) => s + (Number(g.targetAmount) || 0), 0);
        const goalsPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left column: 6-month Cashflow + Savings Goals Snapshot (Spike-inspired Latest Deal card) */}
            <div className="lg:col-span-7 space-y-5">
              <section className="rounded-2xl border p-5 space-y-3 glass-surface" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-sm font-bold">6-month cashflow</h2>
                    <p className="text-[11px]" style={{ color: 'var(--muted)' }}>Income vs expenses</p>
                  </div>
                  <span className="text-[11px] flex items-center gap-3" style={{ color: 'var(--muted)' }}>
                    <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--dose)' }} />Income</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--leak)' }} />Expense</span>
                  </span>
                </div>
                <svg viewBox="0 0 360 140" className="w-full h-44">
                  <defs>
                    <linearGradient id="fin-inc-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--dose-2)" />
                      <stop offset="100%" stopColor="var(--dose)" />
                    </linearGradient>
                    <linearGradient id="fin-exp-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--leak-2)" />
                      <stop offset="100%" stopColor="var(--leak)" />
                    </linearGradient>
                  </defs>
                  <line x1="10" y1="110" x2="350" y2="110" stroke="var(--border)" strokeWidth="1" />
                  {summary.monthlyTrend.map((m, idx) => {
                    const slotW = 340 / 6;
                    const x = 14 + idx * slotW;
                    const ih = m.income > 0 ? Math.max(4, Math.round((m.income / maxTrend) * 96)) : 2;
                    const eh = m.expense > 0 ? Math.max(4, Math.round((m.expense / maxTrend) * 96)) : 2;
                    return (
                      <g key={m.ym}>
                        <motion.rect
                          x={x}
                          width="16"
                          rx="5"
                          fill="url(#fin-inc-grad)"
                          opacity={m.income > 0 ? 1 : 0.25}
                          initial={{ y: 110, height: 0 }}
                          animate={{ y: 110 - ih, height: ih }}
                          transition={{ duration: 0.6, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                        >
                          <title>{`${m.label} income: ${formatMoney(m.income, cur)}`}</title>
                        </motion.rect>
                        <motion.rect
                          x={x + 19}
                          width="16"
                          rx="5"
                          fill="url(#fin-exp-grad)"
                          opacity={m.expense > 0 ? 1 : 0.25}
                          initial={{ y: 110, height: 0 }}
                          animate={{ y: 110 - eh, height: eh }}
                          transition={{ duration: 0.6, delay: 0.06 + idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                        >
                          <title>{`${m.label} expense: ${formatMoney(m.expense, cur)}`}</title>
                        </motion.rect>
                        <text x={x + 17} y="128" fontSize="9" textAnchor="middle" fill="var(--muted)">{m.label}</text>
                      </g>
                    );
                  })}
                </svg>
              </section>

              <section className="rounded-2xl border p-5 space-y-3 glass-surface" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-sm font-bold">Savings Goals Progress</h2>
                    <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      {finance.goals.length > 0 ? `${finance.goals.length} active target${finance.goals.length === 1 ? '' : 's'}` : 'No goals set yet'}
                    </p>
                  </div>
                  {totalTarget > 0 && (
                    <span
                      className="text-[11px] font-semibold font-mono-num px-2.5 py-0.5 rounded-full shrink-0"
                      style={{ backgroundColor: 'var(--dose-soft)', color: 'var(--dose)' }}
                    >
                      {goalsPct}%
                    </span>
                  )}
                </div>
                {finance.goals.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>
                    Add savings targets under Accounts &amp; Goals to track progress here.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-xl font-bold font-mono-num">{formatMoney(totalSaved, cur)}</span>
                      <span className="text-xs font-mono-num" style={{ color: 'var(--muted)' }}>of {formatMoney(totalTarget, cur)}</span>
                    </div>
                    <div className="h-3 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--card-elevated)' }}>
                      <motion.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                        className="h-full rounded-full shimmer-bar"
                        style={{
                          width: `${goalsPct}%`,
                          transformOrigin: 'left',
                          backgroundImage: 'linear-gradient(90deg, var(--dose) 0%, var(--accent-2) 100%)',
                        }}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {finance.goals.slice(0, 4).map((g) => {
                        const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100)) : 0;
                        return (
                          <div key={g.id} className="p-2.5 rounded-xl border text-xs space-y-1.5" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
                            <div className="flex justify-between gap-2">
                              <span className="font-medium truncate">{g.title}</span>
                              <span className="font-mono-num shrink-0 font-semibold" style={{ color: 'var(--dose)' }}>{pct}%</span>
                            </div>
                            <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--card)' }}>
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${pct}%`,
                                  backgroundImage: 'linear-gradient(90deg, var(--dose) 0%, var(--dose-2) 100%)',
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            </div>

            {/* Right column: Interactive Donut Breakdown Card */}
            <div className="lg:col-span-5">
              <DonutRingCard
                title="Spending by Category"
                subtitle={formatMonthYear(yearMonth)}
                segments={donutSegments}
                totalLabel="Total spent"
                totalDisplay={formatMoney(summary.monthlyExpense, cur)}
                badgeText={
                  summary.savingsRatePct !== null
                    ? `${summary.savingsRatePct >= 0 ? '+' : ''}${summary.savingsRatePct}% saved`
                    : undefined
                }
                badgeTone={summary.savingsRatePct !== null && summary.savingsRatePct < 0 ? 'warn' : 'good'}
                emptyText={`No expenses recorded in ${formatMonthYear(yearMonth)}.`}
              />
            </div>
          </div>
        );
      })()}

      {tab === 'ledger' && (
        <section className="rounded-2xl border p-5 space-y-4" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <div className="flex flex-col sm:flex-row gap-2 justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search category or note..."
                className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border text-xs"
                style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
            <div className="flex gap-2">
              {(['all', 'income', 'expense'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setTypeFilter(f)}
                  className="min-h-[42px] px-3 rounded-xl border text-xs font-semibold capitalize"
                  style={{
                    backgroundColor: typeFilter === f ? 'var(--accent-soft)' : 'var(--card-elevated)',
                    borderColor: typeFilter === f ? 'var(--accent)' : 'var(--border)',
                    color: typeFilter === f ? 'var(--accent)' : 'var(--text)',
                  }}
                >
                  {f}
                </button>
              ))}
              <button
                type="button"
                onClick={exportCsv}
                className="min-h-[42px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1"
                style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
            </div>
          </div>

          {monthTxs.length === 0 ? (
            <p className="text-xs py-4" style={{ color: 'var(--muted)' }}>No transactions matching your filter for {formatMonthYear(yearMonth)}.</p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {monthTxs.map((tx) => (
                <div key={tx.id} className="py-3 flex items-center justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: tx.type === 'income' ? 'var(--dose-soft)' : 'var(--leak-soft)',
                        color: tx.type === 'income' ? 'var(--dose)' : 'var(--leak)',
                      }}
                    >
                      {tx.type === 'income' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{tx.category}</div>
                      <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>
                        {formatDateShort(tx.date)}{tx.note ? ` · ${tx.note}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className="text-sm font-bold font-mono-num"
                      style={{ color: tx.type === 'income' ? 'var(--dose)' : 'var(--text)' }}
                    >
                      {tx.type === 'income' ? '+' : '-'}{formatMoney(tx.amount, cur)}
                    </span>
                    <button type="button" onClick={() => setTxModal(tx)} aria-label="Edit transaction" className="min-h-[38px] min-w-[38px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button type="button" onClick={() => deleteTx(tx.id)} aria-label="Delete transaction" className="min-h-[38px] min-w-[38px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'budgets' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Budgets */}
          <section className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Monthly Budgets</h2>
              <button type="button" onClick={() => setBudgetModal(true)} className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold" style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}>
                + Set budget
              </button>
            </div>
            {finance.budgets.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--muted)' }}>No category budgets set yet.</p>
            ) : (
              finance.budgets.map((b) => {
                const match = summary.categoryBreakdown.find((c) => c.category === b.category);
                const spent = match?.spent || 0;
                const pct = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0;
                return (
                  <div key={b.category} className="p-3 rounded-xl border space-y-1.5" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">{b.category}</span>
                      <span className="font-mono-num">{formatMoney(spent, cur)} / {formatMoney(b.monthlyLimit, cur)}</span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--card)' }}>
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, backgroundColor: pct > 100 ? 'var(--leak)' : 'var(--accent)' }} />
                    </div>
                  </div>
                );
              })
            )}
          </section>

          {/* Recurring Bills */}
          <section className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Recurring Bills</h2>
              <button type="button" onClick={() => setBillModal('new')} className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold" style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}>
                + Add bill
              </button>
            </div>
            {finance.bills.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--muted)' }}>No recurring bills added yet.</p>
            ) : (
              finance.bills.map((bill) => {
                const paid = bill.paidMonth === yearMonth;
                return (
                  <div key={bill.id} className="p-3 rounded-xl border flex items-center justify-between gap-2" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
                    <div>
                      <div className="text-sm font-semibold">{bill.title}</div>
                      <div className="text-xs font-mono-num" style={{ color: 'var(--muted)' }}>
                        {formatMoney(bill.amount, cur)} · Due day {bill.dueDay} · {bill.category}
                      </div>
                    </div>
                    {paid ? (
                      <span className="text-xs font-semibold" style={{ color: 'var(--dose)' }}>Paid</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => markBillPaid(bill)}
                        className="min-h-[38px] px-3 rounded-xl text-xs font-semibold"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                      >
                        Mark paid
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </section>

          {/* Recurring Income & Expense Templates */}
          <section className="lg:col-span-2 rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">Recurring Income &amp; Expenses</h2>
                <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  Monthly templates applied once per month without duplicates
                </p>
              </div>
              <div className="flex items-center gap-2">
                {dueRecurring.length > 0 && (
                  <button
                    type="button"
                    onClick={() => applyRecurringTemplates(dueRecurring)}
                    className="min-h-[38px] px-3 rounded-xl text-xs font-semibold accent-btn"
                  >
                    Apply {dueRecurring.length} due
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRecurringModal('new')}
                  className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold"
                  style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
                >
                  + Add template
                </button>
              </div>
            </div>

            {recurringList.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Add templates for monthly salary, rent, or routine medical supplies to log them in one tap each month.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {recurringList.map((rec) => {
                  const applied = rec.lastAppliedYm === yearMonth;
                  const accName = finance.accounts.find((a) => a.id === rec.accountId)?.name || 'Default';
                  return (
                    <div
                      key={rec.id}
                      className="p-3 rounded-xl border flex items-center justify-between gap-2"
                      style={{
                        backgroundColor: 'var(--card-elevated)',
                        borderColor: 'var(--border)',
                        opacity: rec.active ? 1 : 0.65,
                      }}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{rec.title}</div>
                        <div className="text-xs font-mono-num truncate" style={{ color: 'var(--muted)' }}>
                          <span style={{ color: rec.type === 'income' ? 'var(--dose)' : 'var(--leak)' }}>
                            {rec.type === 'income' ? '+' : '-'}{formatMoney(rec.amount, cur)}
                          </span>
                          {` · Day ${rec.dayOfMonth} · ${accName}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {rec.active && !applied ? (
                          <button
                            type="button"
                            onClick={() => applyRecurringTemplates([rec])}
                            className="min-h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold"
                            style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
                          >
                            Apply
                          </button>
                        ) : (
                          <span className="text-[11px] font-semibold px-2" style={{ color: applied ? 'var(--dose)' : 'var(--muted)' }}>
                            {applied ? 'Applied' : 'Paused'}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const next = recurringList.map((item) =>
                              item.id === rec.id ? { ...item, active: !item.active } : item
                            );
                            onChange({ ...finance, recurring: next });
                          }}
                          className="min-h-[34px] px-2 rounded-lg border text-[11px]"
                          style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                        >
                          {rec.active ? 'Pause' : 'Resume'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onChange({
                              ...finance,
                              recurring: recurringList.filter((item) => item.id !== rec.id),
                            });
                            onToast('Recurring template deleted');
                          }}
                          aria-label={`Delete ${rec.title}`}
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center"
                          style={{ color: 'var(--muted)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'accounts' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Accounts */}
          <section className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Accounts ({finance.accounts.length})</h2>
              <button type="button" onClick={() => setAccModal('new')} className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold" style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}>
                + Add account
              </button>
            </div>
            {finance.accounts.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--muted)' }}>Add a bank account, cash wallet, or reserve fund.</p>
            ) : (
              finance.accounts.map((acc) => (
                <div key={acc.id} className="p-3 rounded-xl border flex items-center justify-between gap-2" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
                  <div className="flex items-center gap-2.5">
                    <Wallet className="w-4 h-4 shrink-0" style={{ color: 'var(--finance)' }} />
                    <div>
                      <div className="text-sm font-semibold">{acc.name}</div>
                      <div className="text-xs" style={{ color: 'var(--muted)' }}>
                        {acc.type}{acc.institution ? ` · ${acc.institution}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold font-mono-num">{formatMoney(acc.balance, cur)}</span>
                    <button type="button" onClick={() => setAccModal(acc)} aria-label="Edit account" className="min-h-[36px] min-w-[36px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>

          {/* Savings Goals */}
          <section className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Savings Goals ({finance.goals.length})</h2>
              <button type="button" onClick={() => setGoalModal('new')} className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold" style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}>
                + New goal
              </button>
            </div>
            {finance.goals.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--muted)' }}>Set targets for emergency funds, equipment, or travel.</p>
            ) : (
              finance.goals.map((g) => {
                const pct = g.targetAmount > 0 ? Math.round((g.savedAmount / g.targetAmount) * 100) : 0;
                return (
                  <div key={g.id} className="p-3 rounded-xl border space-y-2" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{g.title}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = finance.goals.map((item) =>
                            item.id === g.id ? { ...item, savedAmount: item.savedAmount + 1000 } : item
                          );
                          onChange({ ...finance, goals: next });
                          onToast(`Added ${formatMoney(1000, cur)} to ${g.title}`);
                        }}
                        className="min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold"
                        style={{ borderColor: 'var(--border)', color: 'var(--dose)' }}
                      >
                        +1,000
                      </button>
                    </div>
                    <div className="text-xs font-mono-num" style={{ color: 'var(--muted)' }}>
                      {formatMoney(g.savedAmount, cur)} / {formatMoney(g.targetAmount, cur)} ({pct}%)
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--card)' }}>
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, backgroundColor: 'var(--dose)' }} />
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </div>
      )}

      {/* Modals */}
      <TxModal
        modal={txModal}
        accounts={finance.accounts}
        defaultDate={today}
        onClose={() => setTxModal(null)}
        onSave={saveTx}
      />
      <AccountModal
        modal={accModal}
        onClose={() => setAccModal(null)}
        onSave={(acc, isNew) => {
          const next = isNew
            ? [...finance.accounts, acc]
            : finance.accounts.map((a) => (a.id === acc.id ? acc : a));
          onChange({ ...finance, accounts: next });
          setAccModal(null);
          onToast('Account saved');
        }}
      />
      <BudgetModal
        open={budgetModal}
        onClose={() => setBudgetModal(false)}
        onSave={(b) => {
          const others = finance.budgets.filter((x) => x.category !== b.category);
          onChange({ ...finance, budgets: [...others, b] });
          setBudgetModal(false);
          onToast('Budget saved');
        }}
      />
      <BillModal
        modal={billModal}
        onClose={() => setBillModal(null)}
        onSave={(b) => {
          onChange({ ...finance, bills: [...finance.bills, b] });
          setBillModal(null);
          onToast('Bill saved');
        }}
      />
      <GoalModal
        modal={goalModal}
        onClose={() => setGoalModal(null)}
        onSave={(g) => {
          onChange({ ...finance, goals: [...finance.goals, g] });
          setGoalModal(null);
          onToast('Goal saved');
        }}
      />
      <RecurringModal
        modal={recurringModal}
        accounts={finance.accounts}
        onClose={() => setRecurringModal(null)}
        onSave={(rec) => {
          onChange({ ...finance, recurring: [...recurringList, rec] });
          setRecurringModal(null);
          onToast('Recurring template saved');
        }}
      />
    </div>
  );
}

function TxModal({
  modal,
  accounts,
  defaultDate,
  onClose,
  onSave,
}: {
  modal: FinanceTransaction | 'new' | null;
  accounts: FinanceAccount[];
  defaultDate: string;
  onClose: () => void;
  onSave: (tx: FinanceTransaction, isNew: boolean) => void;
}) {
  const isNew = modal === 'new';
  const existing = modal && modal !== 'new' ? modal : null;
  const [type, setType] = useState<'income' | 'expense'>(existing?.type === 'income' ? 'income' : 'expense');
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '');
  const [category, setCategory] = useState(existing?.category || 'Medical & Pharmacy');
  const [date, setDate] = useState(existing?.date || defaultDate);
  const [accountId, setAccountId] = useState(existing?.accountId || accounts[0]?.id || '');
  const [note, setNote] = useState(existing?.note || '');

  React.useEffect(() => {
    if (!modal) return;
    const ex = modal !== 'new' ? modal : null;
    setType(ex?.type === 'income' ? 'income' : 'expense');
    setAmount(ex ? String(ex.amount) : '');
    setCategory(ex?.category || 'Medical & Pharmacy');
    setDate(ex?.date || defaultDate);
    setAccountId(ex?.accountId || accounts[0]?.id || '');
    setNote(ex?.note || '');
  }, [modal, accounts, defaultDate]);

  if (!modal) return null;

  return (
    <SheetModal open={true} title={isNew ? 'Add transaction' : 'Edit transaction'} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const num = Number(amount);
          if (!num || num <= 0) return;
          onSave(
            {
              id: existing?.id || uid(),
              date,
              type,
              amount: num,
              category,
              accountId,
              note: note.trim(),
              created: existing?.created || new Date().toISOString(),
            },
            isNew
          );
        }}
        className="space-y-3"
      >
        <div className="grid grid-cols-2 gap-2">
          {(['expense', 'income'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className="min-h-[44px] rounded-xl border text-sm font-semibold capitalize"
              style={{
                backgroundColor: type === t ? (t === 'income' ? 'var(--dose-soft)' : 'var(--leak-soft)') : 'var(--card-elevated)',
                borderColor: type === t ? (t === 'income' ? 'var(--dose)' : 'var(--leak)') : 'var(--border)',
                color: type === t ? (t === 'income' ? 'var(--dose)' : 'var(--leak)') : 'var(--text)',
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Amount</label>
          <input type="number" required min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full min-h-[46px] px-3 rounded-xl border text-base font-mono-num" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full min-h-[44px] px-2.5 rounded-xl border text-xs" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}>
              {FINANCE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full min-h-[44px] px-2.5 rounded-xl border text-xs tabular-nums" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          </div>
        </div>
        {accounts.length > 0 && (
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Account</label>
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="w-full min-h-[44px] px-2.5 rounded-xl border text-xs" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
        )}
        <div>
          <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Note</label>
          <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Description" className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        </div>
        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onClose} className="flex-1 min-h-[46px] rounded-xl border text-sm">Cancel</button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>Save</button>
        </div>
      </form>
    </SheetModal>
  );
}

function AccountModal({
  modal,
  onClose,
  onSave,
}: {
  modal: FinanceAccount | 'new' | null;
  onClose: () => void;
  onSave: (acc: FinanceAccount, isNew: boolean) => void;
}) {
  const isNew = modal === 'new';
  const ex = modal && modal !== 'new' ? modal : null;
  const [name, setName] = useState(ex?.name || '');
  const [type, setType] = useState<FinanceAccount['type']>(ex?.type || 'Bank');
  const [balance, setBalance] = useState(ex ? String(ex.balance) : '');
  const [institution, setInstitution] = useState(ex?.institution || '');

  React.useEffect(() => {
    const e = modal && modal !== 'new' ? modal : null;
    setName(e?.name || '');
    setType(e?.type || 'Bank');
    setBalance(e ? String(e.balance) : '');
    setInstitution(e?.institution || '');
  }, [modal]);

  if (!modal) return null;
  return (
    <SheetModal open={true} title={isNew ? 'Add account' : 'Edit account'} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onSave({ id: ex?.id || uid(), name: name.trim(), type, balance: Number(balance) || 0, institution: institution.trim() }, isNew);
        }}
        className="space-y-3"
      >
        <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Account name (e.g. Primary Bank)" className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <div className="grid grid-cols-2 gap-2">
          <select value={type} onChange={(e) => setType(e.target.value as FinanceAccount['type'])} className="min-h-[44px] px-2.5 rounded-xl border text-xs" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}>
            <option>Bank</option><option>Savings</option><option>Cash</option><option>Investment</option><option>Credit</option>
          </select>
          <input type="number" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="Balance" className="min-h-[44px] px-3 rounded-xl border text-sm font-mono-num" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        </div>
        <input type="text" value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder="Bank / Institution (optional)" className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 min-h-[46px] rounded-xl border text-sm">Cancel</button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>Save account</button>
        </div>
      </form>
    </SheetModal>
  );
}

function BudgetModal({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (b: FinanceBudget) => void }) {
  const [category, setCategory] = useState('Medical & Pharmacy');
  const [limit, setLimit] = useState('10000');
  if (!open) return null;
  return (
    <SheetModal open={open} title="Set monthly budget" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onSave({ category, monthlyLimit: Number(limit) || 0 }); }} className="space-y-3">
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}>
          {FINANCE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <input type="number" required value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="Monthly limit" className="w-full min-h-[44px] px-3 rounded-xl border text-sm font-mono-num" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 min-h-[46px] rounded-xl border text-sm">Cancel</button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>Save budget</button>
        </div>
      </form>
    </SheetModal>
  );
}

function BillModal({ modal, onClose, onSave }: { modal: FinanceBill | 'new' | null; onClose: () => void; onSave: (b: FinanceBill) => void }) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDay, setDueDay] = useState('10');
  const [category, setCategory] = useState('Utilities');
  if (!modal) return null;
  return (
    <SheetModal open={true} title="Add recurring bill" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (!title.trim()) return; onSave({ id: uid(), title: title.trim(), amount: Number(amount) || 0, dueDay: Math.min(31, Math.max(1, Number(dueDay) || 1)), category }); }} className="space-y-3">
        <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Bill name" className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <div className="grid grid-cols-2 gap-2">
          <input type="number" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" className="min-h-[44px] px-3 rounded-xl border text-sm font-mono-num" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input type="number" min="1" max="31" value={dueDay} onChange={(e) => setDueDay(e.target.value)} placeholder="Due day (1-31)" className="min-h-[44px] px-3 rounded-xl border text-sm font-mono-num" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}>
          {FINANCE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 min-h-[46px] rounded-xl border text-sm">Cancel</button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>Save bill</button>
        </div>
      </form>
    </SheetModal>
  );
}

function GoalModal({ modal, onClose, onSave }: { modal: FinanceGoal | 'new' | null; onClose: () => void; onSave: (g: FinanceGoal) => void }) {
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [saved, setSaved] = useState('0');
  if (!modal) return null;
  return (
    <SheetModal open={true} title="New savings goal" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (!title.trim()) return; onSave({ id: uid(), title: title.trim(), targetAmount: Number(target) || 1000, savedAmount: Number(saved) || 0 }); }} className="space-y-3">
        <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Goal name" className="w-full min-h-[44px] px-3 rounded-xl border text-sm" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <div className="grid grid-cols-2 gap-2">
          <input type="number" required value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Target amount" className="min-h-[44px] px-3 rounded-xl border text-sm font-mono-num" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input type="number" value={saved} onChange={(e) => setSaved(e.target.value)} placeholder="Saved so far" className="min-h-[44px] px-3 rounded-xl border text-sm font-mono-num" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 min-h-[46px] rounded-xl border text-sm">Cancel</button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>Save goal</button>
        </div>
      </form>
    </SheetModal>
  );
}

function RecurringModal({
  modal,
  accounts,
  onClose,
  onSave,
}: {
  modal: FinanceRecurring | 'new' | null;
  accounts: FinanceAccount[];
  onClose: () => void;
  onSave: (r: FinanceRecurring) => void;
}) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [amount, setAmount] = useState('');
  const [dayOfMonth, setDayOfMonth] = useState('5');
  const [category, setCategory] = useState('Medical & Pharmacy');
  const [accountId, setAccountId] = useState(accounts[0]?.id || '');

  React.useEffect(() => {
    if (!modal) return;
    setAccountId(accounts[0]?.id || '');
  }, [modal, accounts]);

  if (!modal) return null;
  return (
    <SheetModal open={true} title="New recurring template" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const num = Number(amount);
          if (!title.trim() || !num || num <= 0) return;
          onSave({
            id: uid(),
            title: title.trim(),
            type,
            amount: num,
            category,
            accountId: accountId || accounts[0]?.id || '',
            dayOfMonth: Math.min(28, Math.max(1, Number(dayOfMonth) || 1)),
            active: true,
          });
        }}
        className="space-y-3"
      >
        <div className="grid grid-cols-2 gap-2">
          {(['expense', 'income'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className="min-h-[42px] rounded-xl border text-xs font-semibold capitalize"
              style={{
                backgroundColor: type === t ? (t === 'income' ? 'var(--dose-soft)' : 'var(--leak-soft)') : 'var(--card-elevated)',
                borderColor: type === t ? (t === 'income' ? 'var(--dose)' : 'var(--leak)') : 'var(--border)',
                color: type === t ? (t === 'income' ? 'var(--dose)' : 'var(--leak)') : 'var(--text)',
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Template name (e.g. Monthly Salary, Rent)"
          className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            required
            min="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount"
            className="min-h-[44px] px-3 rounded-xl border text-sm font-mono-num"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
          <input
            type="number"
            min="1"
            max="28"
            value={dayOfMonth}
            onChange={(e) => setDayOfMonth(e.target.value)}
            placeholder="Day (1-28)"
            className="min-h-[44px] px-3 rounded-xl border text-sm font-mono-num"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="min-h-[44px] px-2.5 rounded-xl border text-xs"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            {FINANCE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            className="min-h-[44px] px-2.5 rounded-xl border text-xs"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={onClose} className="flex-1 min-h-[46px] rounded-xl border text-sm">Cancel</button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl text-sm font-semibold accent-btn">Save template</button>
        </div>
      </form>
    </SheetModal>
  );
}
