import React, { useState } from 'react';
import { Search } from 'lucide-react';
import type { LifeCareStore } from '../lib/types';
import type { LifeHubStore } from '../lib/lifeTypes';
import { formatDateShort, formatTime12 } from '../lib/calculations';
import { formatMoney } from '../lib/finance';
import { SheetModal } from './UiPrimitives';
import type { PillarKey } from './OverviewView';

export function CommandSearchModal({
  open,
  lifecare,
  lifehub,
  onClose,
  onJump,
}: {
  open: boolean;
  lifecare: LifeCareStore;
  lifehub: LifeHubStore;
  onClose: () => void;
  onJump: (pillar: PillarKey, lifeCareRoute?: string) => void;
}) {
  const [query, setQuery] = useState('');
  if (!open) return null;

  const q = query.trim().toLowerCase();

  const quickLinks: Array<{ label: string; sub: string; pillar: PillarKey; route?: string }> = [
    { label: 'LifeCare Diary Home', sub: 'Catheterisation hero & daily KPIs', pillar: 'lifecare', route: 'home' },
    { label: 'Monthly Doctor PDF Report', sub: 'Generate A4 LifeCare PDF', pillar: 'lifecare', route: 'report' },
    { label: 'Insights & Ask AI', sub: '5 SVG charts & diary Q&A', pillar: 'lifecare', route: 'insights' },
    { label: 'Personal Finance Ledger', sub: 'Income, expenses, budgets & bills', pillar: 'finance' },
    { label: 'Family Health Records', sub: 'Members, vitals, vaccines & vault', pillar: 'family' },
    { label: 'Focus, Habits & Directory', sub: 'Tasks, streaks & contacts', pillar: 'planner' },
    { label: 'Calendar & Schedule', sub: 'LifeCare logs, bill due days, vaccines & tasks', pillar: 'calendar' },
    { label: 'AI Chat Companion', sub: 'Multi-turn Gemini threads, history & role presets', pillar: 'chat' },
    { label: 'Live Voice Studio', sub: 'Real-time spoken conversation & live transcript', pillar: 'voice' },
    { label: '3D Sanctuary', sub: 'Interactive Three.js sculpture of your daily stats', pillar: 'sanctuary' },
    { label: 'Analyze Docs & Files', sub: 'Summarize & extract PDF, Word, Excel, slides', pillar: 'docs' },
    { label: 'Sort, Score & Decide', sub: 'Calibrated expense routing & priority scoring', pillar: 'decide' },
    { label: 'Create Editable Layers', sub: 'SVG layers, text editing & transparent PNGs', pillar: 'layers' },
  ];

  const matchedLinks = q
    ? quickLinks.filter((l) => `${l.label} ${l.sub}`.toLowerCase().includes(q))
    : quickLinks;

  const matchedTxs = q
    ? lifehub.finance.transactions
        .filter((t) => `${t.category} ${t.note || ''}`.toLowerCase().includes(q))
        .slice(0, 4)
    : [];

  const matchedMembers = q
    ? lifehub.family.members.filter((m) => `${m.name} ${m.relation} ${m.conditions || ''}`.toLowerCase().includes(q))
    : [];

  const matchedCaths = q
    ? lifecare.data.me.urine
        .filter((u) => !u.total && `${u.note || ''} ${u.delay || ''} ${u.when}`.toLowerCase().includes(q))
        .slice(0, 4)
    : [];

  return (
    <SheetModal open={open} title="Search LifeOS" onClose={onClose}>
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search screens, transactions, family members, notes..."
            className="w-full min-h-[46px] pl-9 pr-3 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </div>

        <div className="space-y-1.5 max-h-80 overflow-y-auto">
          {matchedLinks.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                onJump(item.pillar, item.route);
                onClose();
              }}
              className="w-full min-h-[46px] px-3 py-2 rounded-xl border text-left flex items-center justify-between"
              style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
            >
              <div>
                <div className="text-sm font-semibold">{item.label}</div>
                <div className="text-xs" style={{ color: 'var(--muted)' }}>{item.sub}</div>
              </div>
              <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>Open</span>
            </button>
          ))}

          {matchedMembers.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                onJump('family');
                onClose();
              }}
              className="w-full min-h-[46px] px-3 py-2 rounded-xl border text-left"
              style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
            >
              <div className="text-sm font-semibold">{m.name} ({m.relation})</div>
              <div className="text-xs" style={{ color: 'var(--muted)' }}>{m.conditions || 'Family member'}</div>
            </button>
          ))}

          {matchedTxs.map((tx) => (
            <button
              key={tx.id}
              type="button"
              onClick={() => {
                onJump('finance');
                onClose();
              }}
              className="w-full min-h-[46px] px-3 py-2 rounded-xl border text-left flex justify-between items-center"
              style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
            >
              <div>
                <div className="text-sm font-semibold">{tx.category}</div>
                <div className="text-xs" style={{ color: 'var(--muted)' }}>{formatDateShort(tx.date)} {tx.note ? `· ${tx.note}` : ''}</div>
              </div>
              <span className="text-xs font-mono-num font-bold">{formatMoney(tx.amount, lifehub.finance.currency)}</span>
            </button>
          ))}

          {matchedCaths.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => {
                onJump('lifecare', 'section-urine');
                onClose();
              }}
              className="w-full min-h-[46px] px-3 py-2 rounded-xl border text-left"
              style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
            >
              <div className="text-sm font-semibold tabular-nums">
                Catheterisation · {formatDateShort(u.when.slice(0, 10))} {formatTime12(u.when)}
              </div>
              <div className="text-xs" style={{ color: 'var(--muted)' }}>{u.delay || u.note || `${u.ml} ml`}</div>
            </button>
          ))}
        </div>
      </div>
    </SheetModal>
  );
}
