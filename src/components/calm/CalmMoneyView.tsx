import { choices, views } from './ViewChoices';
import React, { useState } from 'react';
import { nowInKolkata } from '../../lib/calculations';
import { ChartPie, ArrowDownLeft, ArrowUpRight as Out, Coins } from 'lucide-react';
import './Money.css';
import { Calculator, CalendarDays, Check, CreditCard, Download, FileDown, Receipt, Trash2, Wallet, ArrowUpRight, Sparkles, Plus, PiggyBank, ShieldCheck } from 'lucide-react';
import type { CalmLifeState, CalmReceipt, CreditCardItem, LoanItem, SubscriptionItem } from '../../lib/calmLifeTypes';
import { calculateCreditUtilisation, calculateEmi, exportCsvFile, printCleanReport } from '../../lib/calmTools';
import { AnimatedNumber, CalmCard, CalmSectionHeader, ConfettiBurst, ProgressRing } from './CalmPrimitives';

interface Props {
  calm: CalmLifeState;
  onUpdateCalm: (updater: (prev: CalmLifeState) => CalmLifeState) => void;
  toast: (msg: string) => void;
}

const SPEND_CATS: CalmReceipt['category'][] = [
  'Food',
  'Transport',
  'Fun',
  'Home',
  'Health',
  'Shopping',
  'Vehicle',
  'Online',
  'Donations',
  'Savings',
  'Emergency',
];

export function CalmMoneyView({ calm, onUpdateCalm, toast }: Props) {
  const [amountInput, setAmountInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [catInput, setCatInput] = useState<CalmReceipt['category']>('Food');
  const [jarPop, setJarPop] = useState<{ id: string; amount: number; key: number } | null>(null);
  // Credit card form
  const [ccName, setCcName] = useState('');
  const [ccLimit, setCcLimit] = useState('');
  const [ccOut, setCcOut] = useState('');
  const [ccMin, setCcMin] = useState('');
  const [ccDue, setCcDue] = useState('25');
  const [ccRewards, setCcRewards] = useState('');
  // EMI calculator state
  const [emiPrincipal, setEmiPrincipal] = useState('10000');
  const [emiRate, setEmiRate] = useState('10.5');
  const [emiMonths, setEmiMonths] = useState('24');
  // Subscription form
  const [subName, setSubName] = useState('');
  const [subAmt, setSubAmt] = useState('');
  const [subCycle, setSubCycle] = useState<'monthly' | 'yearly'>('monthly');

  const monthlyIncome = calm.monthlyIncome ?? 0;
  const creditCards = calm.creditCards || [];
  const loans = calm.loans || [];
  const subscriptions = calm.subscriptions || [];
  const emiPreview = calculateEmi(Number(emiPrincipal) || 0, Number(emiRate) || 0, Number(emiMonths) || 1);

  const addCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ccName.trim()) return;
    const item: CreditCardItem = {
      id: `cc-${Date.now()}`,
      name: ccName.trim(),
      creditLimit: Number(ccLimit) || 1000,
      outstanding: Number(ccOut) || 0,
      minimumDue: Number(ccMin) || 0,
      statementDate: 1,
      dueDate: Math.min(31, Math.max(1, Number(ccDue) || 25)),
      paymentStatus: (Number(ccOut) || 0) > 0 ? 'due' : 'paid',
      annualFeeDate: '',
      rewards: ccRewards.trim() || 'Standard rewards',
    };
    onUpdateCalm((c) => ({ ...c, creditCards: [...(c.creditCards || []), item] }));
    setCcName('');
    setCcLimit('');
    setCcOut('');
    setCcMin('');
    setCcRewards('');
    toast('Credit card added');
  };

  const addSubscription = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(subAmt);
    if (!subName.trim() || !Number.isFinite(amt) || amt <= 0) return;
    const item: SubscriptionItem = {
      id: `sb-${Date.now()}`,
      name: subName.trim(),
      amount: amt,
      cycle: subCycle,
      nextDueDate: new Date().toISOString().slice(0, 10),
    };
    onUpdateCalm((c) => ({ ...c, subscriptions: [...(c.subscriptions || []), item] }));
    setSubName('');
    setSubAmt('');
    toast('Subscription tracked');
  };

  const handleExportCsv = () => {
    exportCsvFile(
      'finance-report.csv',
      ['Type', 'Title', 'Category/Cycle', 'Amount', 'Date/Due'],
      [
        ['Income', 'Monthly Income', 'Income', monthlyIncome, 'Monthly'],
        ...calm.receipts.map((r) => ['Expense', r.title, r.category, r.amount, r.date]),
        ...calm.bills.map((b) => ['Bill', b.title, b.paid ? 'Paid' : 'Unpaid', b.amount, `Day ${b.dueDay}`]),
        ...creditCards.map((c) => ['Credit Card', c.name, c.paymentStatus, c.outstanding, `Due day ${c.dueDate}`]),
        ...subscriptions.map((s) => ['Subscription', s.name, s.cycle, s.amount, s.nextDueDate]),
      ]
    );
    toast('Exported Excel-compatible CSV');
  };

  const handleExportPdf = () => {
    printCleanReport('Personal Finance Summary', `Monthly Income: $${monthlyIncome.toLocaleString()} · Budget: $${calm.monthlyBudget.toLocaleString()}`, [
      {
        heading: 'Recent Expenses',
        lines: calm.receipts.map((r) => `${r.date} · ${r.title} (${r.category}): $${r.amount.toFixed(2)}`),
      },
      {
        heading: 'Credit Cards',
        lines: creditCards.map(
          (c) =>
            `${c.name}: $${c.outstanding}/$${c.creditLimit} (${calculateCreditUtilisation(
              c.outstanding,
              c.creditLimit
            )}% used) · Min due $${c.minimumDue} · Due day ${c.dueDate} · ${c.paymentStatus}`
        ),
      },
      {
        heading: 'Bills & Subscriptions',
        lines: [
          ...calm.bills.map((b) => `Bill: ${b.title} — $${b.amount} (Day ${b.dueDay}) [${b.paid ? 'Paid' : 'Unpaid'}]`),
          ...subscriptions.map((s) => `Sub: ${s.name} — $${s.amount}/${s.cycle} (next ${s.nextDueDate})`),
        ],
      },
    ]);
  };

  const totalSpent = calm.categorySpend.reduce((s, c) => s + c.amount, 0);
  const totalSaved = calm.jars.reduce((s, j) => s + j.saved, 0);
  const totalTarget = calm.jars.reduce((s, j) => s + j.target, 0);
  const goalPct = Math.round((totalSaved / Math.max(1, totalTarget)) * 100);
  const [pageRaw,show] = useState('Overview');
  const pageOpts=choices(calm,"money");
  const page=pageOpts.pick(pageRaw);
  const {date: today} = nowInKolkata();
  const spentToday = calm.receipts.filter(r=>r.date===today).reduce((sum,r)=>sum+r.amount,0);
  const tabs = [['Overview',ChartPie],['Expenses',Receipt],['Bills',CalendarDays],['Savings',PiggyBank],['Credit',CreditCard]] as const;
  const money = (n:number)=>n.toLocaleString('en-US',{style:'currency',currency:'USD'});
  const unpaid = calm.bills.filter(b=>!b.paid);
  function logExpense(){
    show('Expenses');
    requestAnimationFrame(()=>document.getElementById('expense-value')?.focus());
  }
  const leftToday = Math.max(0, calm.dailyBudget - spentToday);
  const biggest = [...calm.categorySpend].sort((a, b) => b.amount - a.amount)[0];
  const budgetPct = Math.min(100, Math.round((totalSpent / Math.max(1, calm.monthlyBudget)) * 100));
  const monthNet = monthlyIncome - totalSpent;
  const recurringMonthly = subscriptions.reduce((sum, s) => sum + (s.cycle === 'yearly' ? s.amount / 12 : s.amount), 0);

  const handleLogReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amountInput);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const {date,hm: time} = nowInKolkata();
    const receipt: CalmReceipt = {
      id: `rc-${Date.now()}`,
      title: titleInput.trim() || catInput,
      amount: amt,
      category: catInput,
      date: date,
      time,
    };
    onUpdateCalm((c) => ({
      ...c,
      receipts: [receipt, ...c.receipts],
      categorySpend: c.categorySpend.map((cs) =>
        cs.category === catInput ? { ...cs, amount: cs.amount + amt } : cs
      ),
    }));
    setAmountInput('');
    setTitleInput('');
    toast(`Logged $${amt.toFixed(2)} for ${receipt.title}`);
  };

  const addToJar = (jarId: string, add: number) => {
    setJarPop({ id: jarId, amount: add, key: Date.now() });
    onUpdateCalm((c) => ({
      ...c,
      jars: c.jars.map((j) =>
        j.id === jarId ? { ...j, saved: Math.min(j.target, j.saved + add) } : j
      ),
    }));
    toast(`Added $${add} to jar`);
  };

  const toggleBill = (billId: string) => {
    onUpdateCalm((c) => ({
      ...c,
      bills: c.bills.map((b) => (b.id === billId ? { ...b, paid: !b.paid } : b)),
    }));
  };

  const donutR = 54;
  const donutCirc = 2 * Math.PI * donutR;
  let runningFrac = 0;

  const maxChart = Math.max(calm.monthlyBudget, ...calm.sixMonthSpend.map((m) => m.spent)) * 1.1;

  const dates = Array.from({length:14},(_,i)=>{const d=new Date(today+'T12:00:00');d.setDate(d.getDate()+i);return d});
  const billDays=dates.map(d=>d.getDate());
  const dayNames=dates.map(d=>d.toLocaleDateString('en',{weekday:'short'}));

  return (
    <div className="money-command-center space-y-5 pb-10">
      <section className="cash-banner">
        <div className="cash-copy">
          <h1><Wallet size={18}/> Money</h1>
          <p>Monthly income minus spending</p>
          <strong>{money(monthNet)}</strong>
          <div className="cash-flow"><span><ArrowDownLeft/> {money(monthlyIncome)} in</span><span><Out/> {money(totalSpent)} out</span></div>
          <button onClick={logExpense}><Plus size={17}/>Log expense</button>
          <button onClick={()=>show('Savings')}><PiggyBank size={17}/>View goals</button>
        </div>
        <div className="cash-art" aria-hidden="true">
          <div className="cash-card"><span/><i/><i/><b>••••　••••</b></div>
          <div className="cash-pocket"><Wallet/></div>
          <em>$</em><em>$</em><Sparkles/>
        </div>
      </section>
      <nav aria-label="Money sections" className="cash-tabs">
        {tabs.filter(([k])=>pageOpts.has(k)).map(([name,Icon])=><button key={name} aria-pressed={page===name} onClick={()=>show(name)}><Icon/>{name}</button>)}
      </nav>
      <div key={page} className="cash-panel space-y-5">
      {page==='Overview' && <>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {([
            ['Budget remaining',calm.monthlyBudget-totalSpent,calm.monthlyBudget ? Math.round(totalSpent/calm.monthlyBudget*100)+'% used':'No budget set',Wallet,'blue','Expenses'],
            ['Today remaining',calm.dailyBudget-spentToday,money(spentToday)+' spent',Receipt,'violet','Expenses'],
            ['Saved in goals',totalSaved,goalPct+'% of targets',PiggyBank,'emerald','Savings'],
            ['Unpaid bills',unpaid.reduce((s,b)=>s+b.amount,0),unpaid.length+' pending',CalendarDays,'amber','Bills']
          ] as const).map(([label,value,note,Icon,tone,target])=>
            <button className={'money-stat money-stat-'+tone+' text-left'} key={label} onClick={()=>show(target)}>
              <ArrowUpRight className="float-right opacity-60" size={16}/><span className="money-stat-icon"><Icon size={18}/></span>
              <div className="mt-2 text-xs">{label}</div><strong className="text-lg">{money(value)}</strong>
              <div className="text-xs opacity-75">{note}</div>
            </button>)}
        </div>
      {/* Monthly Income vs Budget strip */}
      <CalmCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-4 flex-wrap">
          <label className="text-xs text-slate-500 flex items-center gap-2">
            Monthly income ($)
            <input
              type="number"
              min={0}
              value={monthlyIncome}
              onChange={(e) => onUpdateCalm((c) => ({ ...c, monthlyIncome: Math.max(0, Number(e.target.value) || 0) }))}
              className="w-28 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-num text-sm font-semibold text-slate-900 dark:text-white"
            />
          </label>
          <span className="text-xs text-slate-500">
            Net after monthly spend:{' '}
            <strong className={monthlyIncome - totalSpent >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
              ${Math.round(monthlyIncome - totalSpent).toLocaleString()}
            </strong>
          </span>
        </div>
        <span className="text-[11px] text-slate-400">Free local tracking · never stores PINs or CVVs</span>
      </CalmCard>

      {/* 1. Where the month went */}
      <CalmCard>
        <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2 mb-1">
          <Wallet className="w-5 h-5 text-blue-600" />
          Spending by category
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-5 tabular-nums">
          ${totalSpent.toLocaleString()} of ${calm.monthlyBudget.toLocaleString()} budget
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div className="flex justify-center">
            <div className="relative w-44 h-44 flex items-center justify-center">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                <circle cx="70" cy="70" r={donutR} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="16" />
                {calm.categorySpend.map((cs) => {
                  const frac = cs.amount / Math.max(1, totalSpent);
                  const dash = donutCirc * frac;
                  const offset = -donutCirc * runningFrac;
                  runningFrac += frac;
                  return (
                    <circle
                      key={cs.category}
                      cx="70"
                      cy="70"
                      r={donutR}
                      fill="none"
                      stroke={cs.color}
                      strokeWidth="16"
                      strokeDasharray={`${dash} ${donutCirc}`}
                      strokeDashoffset={offset}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] text-slate-400">This month</span>
                <span className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
                  <AnimatedNumber value={Math.round(totalSpent)} format={(n) => `$${Math.round(n).toLocaleString()}`} />
                </span>
                <span className="text-[10px] text-slate-400 tabular-nums">
                  of ${calm.monthlyBudget.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {calm.categorySpend.map((cs) => (
              <div key={cs.category} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cs.color }} />
                  {cs.category}
                </span>
                <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                  ${cs.amount.toFixed(0)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-3">
            <div className="text-[10px] text-slate-400 uppercase font-semibold">Biggest</div>
            <div className="font-mono-num text-lg font-bold mt-0.5">
              {Math.round(((biggest?.amount || 0) / Math.max(1, totalSpent)) * 100)}%
            </div>
            <div className="text-[11px] text-slate-500">{biggest?.category}</div>
          </div>
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 p-3">
            <div className="text-[10px] text-emerald-700 dark:text-emerald-300 uppercase font-semibold">Left</div>
            <div className="font-mono-num text-lg font-bold mt-0.5">
              ${Math.max(0, calm.monthlyBudget - Math.round(totalSpent)).toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-500">this month</div>
          </div>
          <div className="rounded-2xl bg-blue-50 dark:bg-blue-950/30 p-3">
            <div className="text-[10px] text-blue-700 dark:text-blue-300 uppercase font-semibold">Per day</div>
            <div className="font-mono-num text-lg font-bold mt-0.5">${Math.round(totalSpent / 19)}</div>
            <div className="text-[11px] text-slate-500">on average</div>
          </div>
        </div>
      </CalmCard>
        <div className="flex flex-wrap gap-2">            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> CSV / Excel
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="px-3 py-1.5 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" /> PDF
            </button></div>
      </>}
      {page==='Expenses' && <>
      {/* 2. Today's spend */}
      <CalmCard>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
              <Receipt className="w-5 h-5 text-emerald-500" />
              Today&apos;s spend
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              ${spentToday.toFixed(2)} spent of ${calm.dailyBudget} a day
            </p>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-emerald-600 font-semibold">Left to spend today</div>
            <div className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
              <AnimatedNumber value={leftToday} format={(n) => `$${n.toFixed(0)}`} />
            </div>
          </div>
        </div>
        <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-4">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 progress-shimmer transition-all duration-500 ease-out"
            style={{ width: `${Math.min(100, (spentToday / calm.dailyBudget) * 100)}%` }}
          />
        </div>

        <form onSubmit={handleLogReceipt} className="grid grid-cols-1 sm:grid-cols-12 gap-2 mb-3">
          <input id="expense-value" aria-label="Expense amount"
            type="number"
            step="0.01"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            placeholder="$0.00"
            className="sm:col-span-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono-num"
          />
          <input
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder="What was it?"
            className="sm:col-span-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <select
            value={catInput}
            onChange={(e) => setCatInput(e.target.value as CalmReceipt['category'])}
            className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-medium"
          >
            {SPEND_CATS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <button
            type="submit"
            className="sm:col-span-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2 cursor-pointer"
          >
            Log
          </button>
        </form>

        <h3 className="font-semibold">Expense history</h3>
        {!calm.receipts.length && <p>No expenses logged yet.</p>}
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {calm.receipts.map((r) => (
            <div key={r.id} className="py-2.5 flex items-center justify-between text-xs">
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-100">{r.title}</div>
                <div className="text-[11px] text-slate-400">
                  {r.date} · {r.time} · {r.category}
                </div>
              </div>
              <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                -${r.amount.toFixed(2)}
              </span>
            </div>
          ))}
        </div>
      </CalmCard>
      </>}
      {page==='Bills' && <>
      <p className="flex gap-2 items-center"><Coins/>Subscriptions · {money(recurringMonthly)} per month on average</p>
      {/* 3. Bills & Subscriptions with 14-day dot calendar strip */}
      <CalmCard>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-violet-500" />
              Bills &amp; subscriptions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              ${calm.bills.reduce((s, b) => s + b.amount, 0)} a month · {calm.bills.filter((b) => !b.paid).length} unpaid
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-[11px] font-semibold">
            {unpaid.filter(b=>billDays.includes(b.dueDay)).length} due in 14 days
          </span>
        </div>

        {/* 14-day calendar dot strip matching video */}
        <div className="overflow-x-auto no-scrollbar pb-2 mb-4">
          <div className="grid grid-cols-14 gap-1 min-w-[540px]">
            {billDays.map((d, i) => {
              const billsHere = calm.bills.filter((b) => b.dueDay === d);
              const isToday = i === 0;
              return (
                <div
                  key={`${d}-${i}`}
                  className={`rounded-xl py-2 text-center border ${
                    isToday
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800'
                  }`}
                >
                  <div className={`text-[9px] font-semibold ${isToday ? 'text-blue-100' : 'text-slate-400'}`}>
                    {dayNames[i]}
                  </div>
                  <div className="font-mono-num text-xs font-bold mt-0.5">{d}</div>
                  <div className="mt-1 h-2 flex items-center justify-center gap-0.5">
                    {billsHere.map((b) => (
                      <span
                        key={b.id}
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: isToday ? '#ffffff' : b.color }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {calm.bills.map((b) => (
            <div
              key={b.id}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/60 dark:bg-slate-800/40 p-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-8 h-8 rounded-xl text-white flex items-center justify-center text-xs font-bold shrink-0"
                  style={{ backgroundColor: b.color }}
                >
                  {b.title[0]}
                </span>
                <div className="min-w-0">
                  <div className={`text-xs font-semibold truncate ${b.paid ? 'line-through text-slate-400' : ''}`}>
                    {b.title}
                  </div>
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    Day {b.dueDay} · ${b.amount}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleBill(b.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer transition-colors ${
                  b.paid
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200'
                }`}
              >
                {b.paid ? (
                  <span className="inline-flex items-center gap-1"><Check className="w-3 h-3" /> Paid</span>
                ) : (
                  'Mark as paid'
                )}
              </button>
            </div>
          ))}
        </div>
      </CalmCard>
      </>}
      {page==='Savings' && <>
      <h2 className="text-xl font-semibold">Savings goals · {money(totalSaved)} of {money(totalTarget)}</h2>
      {!calm.jars.length && <p>No savings goals yet.</p>}
      {/* 4. Savings Jars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {calm.jars.map((jar) => {
          const pct = Math.min(100, Math.round((jar.saved / Math.max(1, jar.target)) * 100));
          return (
            <CalmCard key={jar.id} className="relative flex flex-col items-center text-center overflow-visible">
              <ConfettiBurst trigger={jarPop?.id === jar.id ? jarPop.key : 0} count={10} radius={44} />
              {jarPop?.id === jar.id && (
                <span
                  key={jarPop.key}
                  aria-hidden="true"
                  className="animate-coin-pop absolute left-1/2 top-16 z-30 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white font-mono-num text-xs font-bold shadow-lg"
                >
                  +${jarPop.amount}
                </span>
              )}
              <div className="w-full flex items-center justify-between mb-1">
                <span className="text-sm font-bold text-slate-900 dark:text-white">{jar.title}</span>
                <span className="font-mono-num text-xs font-bold" style={{ color: jar.accent }}>{pct}%</span>
              </div>
              <p className="w-full text-left text-[11px] text-slate-400 mb-3">
                Target {jar.targetDate} · +${jar.monthlyAdd}/mo
              </p>
              <svg viewBox="0 0 110 130" className="w-24 h-28 mb-3">
                <defs>
                  <clipPath id={`jar-${jar.id}`}>
                    <rect x="18" y="26" width="74" height="94" rx="18" />
                  </clipPath>
                </defs>
                <rect x="30" y="10" width="50" height="12" rx="4" fill="#cbd5e1" />
                <rect x="33" y="12" width="44" height="3" rx="1.5" fill="#f8fafc" opacity="0.8" />
                <rect x="18" y="26" width="74" height="94" rx="18" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="2.5" />
                <g clipPath={`url(#jar-${jar.id})`}>
                  <g
                    style={{
                      transform: `translateY(${120 - (pct / 100) * 86}px)`,
                      transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    <path
                      d="M0 4 Q 20 -3 40 4 T 80 4 T 120 4 T 160 4 T 200 4 T 240 4 V 110 H 0 Z"
                      fill={jar.color}
                      opacity="0.86"
                      className="animate-water-wave"
                    />
                    <path
                      d="M0 8 Q 22 2 44 8 T 88 8 T 132 8 T 176 8 T 220 8 V 110 H 0 Z"
                      fill={jar.accent}
                      opacity="0.34"
                      className="animate-water-wave-slow"
                    />
                    {pct > 10 && (
                      <>
                        <circle cx="38" cy="36" r="2.6" fill="#ffffff" opacity="0.6" className="animate-bubble" />
                        <circle cx="66" cy="52" r="2" fill="#ffffff" opacity="0.52" className="animate-bubble" style={{ animationDelay: '-1.5s' }} />
                      </>
                    )}
                  </g>
                </g>
                {/* Specular glass reflection streak */}
                <rect x="25" y="36" width="5" height="58" rx="2.5" fill="#ffffff" opacity="0.6" />
              </svg>
              <div className="font-mono-num text-base font-bold text-slate-900 dark:text-white mb-3">
                <AnimatedNumber value={jar.saved} format={(n) => `$${Math.round(n).toLocaleString()}`} />{' '}
                <span className="text-xs font-normal text-slate-400">/ ${jar.target.toLocaleString()}</span>
              </div>
              <div className="flex gap-1.5 w-full">
                {[25, 100, 300].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => addToJar(jar.id, amt)}
                    className="flex-1 py-1.5 rounded-full text-[11px] font-semibold text-white cursor-pointer transition-transform active:scale-95"
                    style={{ backgroundColor: amt === 300 ? jar.accent : '#94a3b8' }}
                  >
                    +${amt}
                  </button>
                ))}
              </div>
            </CalmCard>
          );
        })}
      </div>
      </>}
      {page==='Overview' && <>
      {/* 5. Six months of spending area chart */}
      <CalmCard>
        <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white mb-1">
          Six months of spending
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 tabular-nums">
          Monthly spend vs ${calm.monthlyBudget.toLocaleString()} budget line
        </p>
        <svg viewBox="0 0 600 150" className="w-full h-36">
          <line
            x1="20"
            y1={130 - (calm.monthlyBudget / maxChart) * 110}
            x2="580"
            y2={130 - (calm.monthlyBudget / maxChart) * 110}
            stroke="#ec4899"
            strokeWidth="2"
            strokeDasharray="6 6"
          />
          <polygon
            fill="rgba(99, 102, 241, 0.18)"
            points={[
              '30,130',
              ...calm.sixMonthSpend.map(
                (m, i) => `${30 + i * 108},${130 - (m.spent / maxChart) * 110}`
              ),
              '570,130',
            ].join(' ')}
          />
          <polyline
            fill="none"
            stroke="#6366f1"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-draw-line"
            points={calm.sixMonthSpend
              .map((m, i) => `${30 + i * 108},${130 - (m.spent / maxChart) * 110}`)
              .join(' ')}
          />
          {calm.sixMonthSpend.map((m, i) => {
            const x = 30 + i * 108;
            const y = 130 - (m.spent / maxChart) * 110;
            return (
              <g key={m.month} className="cursor-pointer group">
                <circle cx={x} cy={y} r="9" fill="#6366f1" opacity="0.14" className="animate-sun-halo" style={{ animationDelay: `${i * -0.5}s` }} />
                <circle cx={x} cy={y} r="4.5" fill="#6366f1" stroke="#ffffff" strokeWidth="1.5" />
                <text x={x} y="146" textAnchor="middle" fontSize="11" fill="#64748b">
                  {m.month}
                </text>
              </g>
            );
          })}
        </svg>
      </CalmCard>
      </>}
      {page==='Credit' && <>
      {/* 6. Credit Card Management (no PINs/CVV stored!) */}
      <CalmCard className="space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-blue-600" /> Credit Cards
            </h2>
            <p className="text-xs text-slate-500">Track limits, utilisation %, statement/due dates, minimum due, annual fees &amp; rewards (never store card numbers/CVV).</p>
          </div>
        </div>

        <form onSubmit={addCard} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          <input required value={ccName} onChange={(e) => setCcName(e.target.value)} placeholder="Card name" className="col-span-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          <input type="number" min={0} value={ccLimit} onChange={(e) => setCcLimit(e.target.value)} placeholder="Limit $" className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          <input type="number" min={0} value={ccOut} onChange={(e) => setCcOut(e.target.value)} placeholder="Outstanding $" className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          <input type="number" min={0} value={ccMin} onChange={(e) => setCcMin(e.target.value)} placeholder="Min due $" className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          <input type="number" min={1} max={31} value={ccDue} onChange={(e) => setCcDue(e.target.value)} placeholder="Due day" className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          <input value={ccRewards} onChange={(e) => setCcRewards(e.target.value)} placeholder="Rewards / cashback info" className="col-span-2 sm:col-span-2 lg:col-span-5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          <button type="submit" className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">Add Card</button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {creditCards.map((c) => {
            const util = calculateCreditUtilisation(c.outstanding, c.creditLimit);
            const avail = Math.max(0, c.creditLimit - c.outstanding);
            return (
              <div key={c.id} className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{c.name}</h3>
                    <p className="text-[11px] text-slate-500">Statement day {c.statementDate} · Due day {c.dueDate}{c.annualFeeDate ? ` · Annual fee ${c.annualFeeDate}` : ''}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateCalm((prev) => ({
                        ...prev,
                        creditCards: (prev.creditCards || []).map((x) =>
                          x.id === c.id ? { ...x, paymentStatus: x.paymentStatus === 'paid' ? 'due' : 'paid' } : x
                        ),
                      }))
                    }
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase cursor-pointer ${
                      c.paymentStatus === 'paid'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    {c.paymentStatus}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs font-mono-num">
                  <div><span className="text-[10px] text-slate-400 block font-sans">Outstanding</span>${c.outstanding.toLocaleString()}</div>
                  <div><span className="text-[10px] text-slate-400 block font-sans">Available</span>${avail.toLocaleString()}</div>
                  <div><span className="text-[10px] text-slate-400 block font-sans">Min due</span>${c.minimumDue.toLocaleString()}</div>
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                    <span>Credit utilisation</span>
                    <span className="font-bold">{util}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${util > 60 ? 'bg-rose-500' : util > 30 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                      style={{ width: `${util}%` }}
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">Rewards: {c.rewards}</p>
              </div>
            );
          })}
        </div>
      </CalmCard>

      {/* 7. EMI & Loan Interest Calculator + Repayment & Subscriptions */}
      <div className="grid gap-5">
        <CalmCard className="space-y-4">
          <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white flex items-center gap-2">
            <Calculator className="w-5 h-5 text-indigo-500" /> EMI &amp; Loan Calculator
          </h2>
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="text-slate-500">Principal ($)</span>
              <input type="number" min={0} value={emiPrincipal} onChange={(e) => setEmiPrincipal(e.target.value)} className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-num" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Rate (%/yr)</span>
              <input type="number" step="0.1" min={0} value={emiRate} onChange={(e) => setEmiRate(e.target.value)} className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-num" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Months</span>
              <input type="number" min={1} value={emiMonths} onChange={(e) => setEmiMonths(e.target.value)} className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-num" />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-2.5 p-3 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/30 text-center">
            <div><div className="text-[10px] text-slate-500">Monthly EMI</div><div className="font-mono-num text-sm font-bold text-indigo-700 dark:text-indigo-300">${emiPreview.monthlyEmi.toLocaleString()}</div></div>
            <div><div className="text-[10px] text-slate-500">Total Interest</div><div className="font-mono-num text-sm font-bold text-amber-600">${emiPreview.totalInterest.toLocaleString()}</div></div>
            <div><div className="text-[10px] text-slate-500">Total Payable</div><div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">${emiPreview.totalPayment.toLocaleString()}</div></div>
          </div>

          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Active Repayments</div>
            {loans.map((ln: LoanItem) => {
              const pct = Math.round((ln.paidMonths / Math.max(1, ln.tenureMonths)) * 100);
              return (
                <div key={ln.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-100">{ln.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCalm((c) => ({
                          ...c,
                          loans: (c.loans || []).map((x) =>
                            x.id === ln.id ? { ...x, paidMonths: Math.min(x.tenureMonths, x.paidMonths + 1) } : x
                          ),
                        }))
                      }
                      className="text-[11px] font-semibold text-emerald-600 cursor-pointer"
                    >
                      +1 paid ({ln.paidMonths}/{ln.tenureMonths})
                    </button>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-indigo-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </CalmCard>
      </div>
      </>}
      {page==='Bills' && (
        <CalmCard className="space-y-4">
          <div>
            <h2 className="font-serif-editorial text-xl font-medium text-slate-900 dark:text-white">
              Subscriptions Tracker
            </h2>
            <p className="text-xs text-slate-500">Keep recurring digital &amp; household plans visible.</p>
          </div>
          <form onSubmit={addSubscription} className="flex flex-wrap gap-2">
            <input required value={subName} onChange={(e) => setSubName(e.target.value)} placeholder="Service name" className="flex-1 min-w-[120px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            <input required type="number" step="0.01" min={0} value={subAmt} onChange={(e) => setSubAmt(e.target.value)} placeholder="$" className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono-num" />
            <select value={subCycle} onChange={(e) => setSubCycle(e.target.value as 'monthly' | 'yearly')} className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
            <button type="submit" className="px-3 py-1.5 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold cursor-pointer">Add</button>
          </form>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {subscriptions.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">{s.name}</span>
                  <span className="text-slate-400 ml-2 capitalize">{s.cycle} · next {s.nextDueDate}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num font-bold">${s.amount}</span>
                  <button
                    type="button"
                    onClick={() => onUpdateCalm((c) => ({ ...c, subscriptions: (c.subscriptions || []).filter((x) => x.id !== s.id) }))}
                    className="text-slate-300 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </CalmCard>
      )}
      </div>
    </div>
  );
}
