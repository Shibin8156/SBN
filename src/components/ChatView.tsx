import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bot,
  Brain,
  Check,
  Copy,
  History,
  MessageSquarePlus,
  Send,
  Sparkles,
  Square,
  Trash2,
  User as UserIcon,
  Zap,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import type { LifeCareStore } from '../lib/types';
import type { LifeHubStore } from '../lib/lifeTypes';
import { formatDateShort, formatTime12, getDayStats, getSortedCatheterisations, nowInKolkata } from '../lib/calculations';
import { computeFinanceSummary, formatMoney } from '../lib/finance';
import { parseQuickLogIntent, type ParsedQuickAction } from '../lib/quickLogParser';
import { GradientIconTile } from './AppIcons';

type ChatModelId = 'gemini-helium' | 'gemini-3.5-flash-lite' | 'gemini-4-neon' | 'gemini-4-carbon';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  thought?: string;
  model?: ChatModelId;
  time: string;
  error?: boolean;
}

interface ChatThread {
  id: string;
  title: string;
  roleId: string;
  model: ChatModelId;
  updatedAt: string;
  messages: ChatMessage[];
}

const STORAGE_KEY = 'lifeos_chat_threads_v1';

const MODELS: Array<{
  id: ChatModelId;
  label: string;
  desc: string;
  badge?: string;
  paid?: boolean;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'gemini-helium', label: 'Gemini Helium', desc: 'Balanced everyday tasks', badge: 'Default', Icon: Sparkles },
  { id: 'gemini-3.5-flash-lite', label: 'Flash-Lite', desc: 'Ultra-fast quick answers', badge: 'Fast', Icon: Zap },
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon', desc: 'Complex interactive reasoning', badge: 'Paid key', paid: true, Icon: Bot },
  { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon', desc: 'Deep multi-step reasoning', badge: 'Paid key', paid: true, Icon: Brain },
];

const ROLES: Array<{ id: string; label: string; prompt: string }> = [
  {
    id: 'coach',
    label: 'LifeOS Companion',
    prompt:
      'You are LifeOS Companion, a warm, practical, organized assistant helping the user plan their day, build steady habits, and think clearly. Keep answers crisp, structured, and easy to read on mobile. Never give medical diagnoses.',
  },
  {
    id: 'finance',
    label: 'Finance Analyst',
    prompt:
      'You are a careful personal finance organizer. Help categorize expenses, explain cashflow and savings rate, spot budget pressure, and suggest simple saving ideas. Never invent transactions not provided by the user.',
  },
  {
    id: 'diary',
    label: 'Health Diary Reviewer',
    prompt:
      'You help the user review their personal LifeCare diary in plain English. STRICT RULES: (1) Only reference entries actually provided; unlogged days are unknown, never zero or leak-free. (2) Describe patterns only as associations, never causes. (3) Never diagnose or prescribe treatment. (4) Always remind the user this summary is not medical advice and to share numbers with their doctor.',
  },
  {
    id: 'reasoner',
    label: 'Deep Strategist',
    prompt:
      'You are a calm, rigorous analytical partner. Break complex problems into clear first principles, weigh trade-offs explicitly, surface blind spots, and finish with concrete next actions.',
  },
];

const STARTERS = [
  'Help me plan a calm, realistic routine for tomorrow.',
  'Summarize my recorded today stats and budget snapshot.',
  'Give me 3 practical ways to boost my monthly savings rate.',
  'Prepare a concise question list to share with my doctor.',
];

function loadThreads(): ChatThread[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveThreads(threads: ChatThread[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(threads.slice(0, 20)));
  } catch {
    // ignore quota errors
  }
}

function buildWorkspaceContext(lifecare: LifeCareStore, lifehub: LifeHubStore): string {
  const now = nowInKolkata();
  const caths = getSortedCatheterisations(lifecare);
  const st = getDayStats(lifecare, now.date, caths);
  const fin = computeFinanceSummary(lifehub.finance, now.date.slice(0, 7));
  const openTasks = lifehub.planner.tasks.filter((t) => !t.done).slice(0, 5);
  return [
    `Date: ${formatDateShort(now.date)} ${now.date.slice(0, 4)} (${formatTime12(now.hm)} IST)`,
    `LifeCare today (recorded entries only; unlogged items unknown): caths=${st.count} (${st.totalMl} ml), drinks=${st.drinks.count} (${st.drinks.totalMl} ml / goal ${lifecare.settings.waterGoal} ml), leaks=${st.leaks.length}, doses=${st.doses.length}`,
    `Finance (${now.date.slice(0, 7)}): netWorth=${formatMoney(fin.netWorth, lifehub.finance.currency)}, income=${formatMoney(fin.monthlyIncome, lifehub.finance.currency)}, expense=${formatMoney(fin.monthlyExpense, lifehub.finance.currency)}, unpaidBills=${fin.unpaidBillsCount}`,
    `Family: ${lifehub.family.members.length} members, ${lifehub.family.records.length} records`,
    `Open tasks (${openTasks.length} shown): ${openTasks.map((t) => t.title).join('; ') || 'none'}`,
  ].join('\n');
}

function createEmptyThread(roleId = 'coach', model: ChatModelId = 'gemini-helium'): ChatThread {
  return {
    id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: 'New chat',
    roleId,
    model,
    updatedAt: nowInKolkata().when,
    messages: [],
  };
}

export function ChatView({
  lifecare,
  lifehub,
  onToast,
  initialRoleId,
  onConsumeInitialRole,
  onQuickSaveAction,
}: {
  lifecare: LifeCareStore;
  lifehub: LifeHubStore;
  onToast: (msg: string) => void;
  initialRoleId?: string;
  onConsumeInitialRole?: () => void;
  onQuickSaveAction?: (action: ParsedQuickAction) => void;
}) {
  const [threads, setThreads] = useState<ChatThread[]>(() => {
    const existing = loadThreads();
    return existing.length > 0 ? existing : [createEmptyThread()];
  });
  const [activeId, setActiveId] = useState<string>(() => threads[0]?.id || '');
  const [showHistory, setShowHistory] = useState(false);
  const [showPaidModels, setShowPaidModels] = useState(false);
  const [input, setInput] = useState('');
  const [attachContext, setAttachContext] = useState(true);
  const [streaming, setStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<ParsedQuickAction | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeId) || threads[0],
    [threads, activeId]
  );

  useEffect(() => {
    saveThreads(threads);
  }, [threads]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeThread?.messages.length, streaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!initialRoleId || !ROLES.some((r) => r.id === initialRoleId)) return;
    if (activeThread && activeThread.messages.length === 0) {
      setThreads((prev) =>
        prev.map((t) => (t.id === activeThread.id ? { ...t, roleId: initialRoleId } : t))
      );
    } else {
      const next = createEmptyThread(initialRoleId, 'gemini-helium');
      setThreads((prev) => [next, ...prev]);
      setActiveId(next.id);
    }
    onConsumeInitialRole?.();
  }, [initialRoleId, activeThread, onConsumeInitialRole]);

  useEffect(() => {
    if (!showPaidModels && activeThread) {
      const current = MODELS.find((m) => m.id === activeThread.model);
      if (current?.paid) {
        setThreads((prev) =>
          prev.map((t) => (t.id === activeThread.id ? { ...t, model: 'gemini-helium' } : t))
        );
      }
    }
  }, [showPaidModels, activeThread]);

  const updateThread = (id: string, fn: (t: ChatThread) => ChatThread) => {
    setThreads((prev) => prev.map((t) => (t.id === id ? fn(t) : t)));
  };

  const handleNewChat = () => {
    abortRef.current?.abort();
    setStreaming(false);
    const next = createEmptyThread(activeThread?.roleId || 'coach', activeThread?.model || 'gemini-helium');
    setThreads((prev) => [next, ...prev]);
    setActiveId(next.id);
    setShowHistory(false);
  };

  const handleDeleteThread = (id: string) => {
    setThreads((prev) => {
      const filtered = prev.filter((t) => t.id !== id);
      if (filtered.length === 0) {
        const fresh = createEmptyThread();
        setActiveId(fresh.id);
        return [fresh];
      }
      if (id === activeId) setActiveId(filtered[0].id);
      return filtered;
    });
  };

  const sendMessage = async (textRaw: string) => {
    const text = textRaw.trim();
    if (!text || !activeThread || streaming) return;
    setInput('');

    if (onQuickSaveAction) {
      const detected = parseQuickLogIntent(text, nowInKolkata().date, lifehub.finance.accounts);
      if (detected) setPendingAction(detected);
    }

    const role = ROLES.find((r) => r.id === activeThread.roleId) || ROLES[0];
    const nowTime = formatTime12(nowInKolkata().hm);
    const userMsg: ChatMessage = {
      id: `m_${Date.now()}_u`,
      role: 'user',
      text,
      time: nowTime,
    };
    const botMsgId = `m_${Date.now()}_a`;
    const botPlaceholder: ChatMessage = {
      id: botMsgId,
      role: 'assistant',
      text: '',
      model: activeThread.model,
      time: nowTime,
    };

    const priorMsgs = [...activeThread.messages.filter((m) => !m.error), userMsg];
    const title =
      activeThread.messages.length === 0
        ? text.length > 42
          ? `${text.slice(0, 42)}…`
          : text
        : activeThread.title;

    updateThread(activeThread.id, (t) => ({
      ...t,
      title,
      updatedAt: nowInKolkata().when,
      messages: [...t.messages, userMsg, botPlaceholder],
    }));

    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);

    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: activeThread.model,
          systemInstruction: role.prompt,
          contextSummary: attachContext ? buildWorkspaceContext(lifecare, lifehub) : undefined,
          messages: priorMsgs.map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      if (!resp.ok) {
        let errText = `Request failed (${resp.status})`;
        try {
          const data = (await resp.json()) as { error?: string };
          if (data.error) errText = data.error;
        } catch {
          // keep fallback status text
        }
        throw new Error(errText);
      }

      if (!resp.body) throw new Error('Empty response stream.');
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accText = '';
      let accThought = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';
        for (const chunk of events) {
          const line = chunk.split('\n').find((l) => l.startsWith('data: '));
          if (!line) continue;
          let payload: { type?: string; text?: string; error?: string };
          try {
            payload = JSON.parse(line.slice(6));
          } catch {
            continue;
          }
          if (payload.type === 'delta' && payload.text) {
            accText += payload.text;
            updateThread(activeThread.id, (t) => ({
              ...t,
              messages: t.messages.map((m) => (m.id === botMsgId ? { ...m, text: accText } : m)),
            }));
          } else if (payload.type === 'thought' && payload.text) {
            accThought += payload.text;
            updateThread(activeThread.id, (t) => ({
              ...t,
              messages: t.messages.map((m) => (m.id === botMsgId ? { ...m, thought: accThought } : m)),
            }));
          } else if (payload.type === 'error') {
            throw new Error(payload.error || 'Model returned an error.');
          }
        }
      }

      if (!accText.trim()) {
        updateThread(activeThread.id, (t) => ({
          ...t,
          messages: t.messages.map((m) =>
            m.id === botMsgId
              ? { ...m, text: 'No text response returned. Try again or pick another model.', error: true }
              : m
          ),
        }));
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') {
        updateThread(activeThread.id, (t) => ({
          ...t,
          messages: t.messages.map((m) =>
            m.id === botMsgId && !m.text ? { ...m, text: 'Stopped.' } : m
          ),
        }));
      } else {
        const msg = err instanceof Error ? err.message : 'Could not reach the chat service.';
        updateThread(activeThread.id, (t) => ({
          ...t,
          messages: t.messages.map((m) =>
            m.id === botMsgId ? { ...m, text: msg, error: true } : m
          ),
        }));
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onToast('Copied reply');
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      onToast('Copy unavailable');
    }
  };

  const visibleModels = useMemo(
    () => (showPaidModels ? MODELS : MODELS.filter((m) => !m.paid)),
    [showPaidModels]
  );
  const currentModel = MODELS.find((m) => m.id === activeThread?.model) || visibleModels[0] || MODELS[0];
  const currentRole = ROLES.find((r) => r.id === activeThread?.roleId) || ROLES[0];

  return (
    <div className="space-y-4 animate-view">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <GradientIconTile gradient="linear-gradient(135deg, #4f46e5 0%, #06b6d4 100%)" glow="rgba(79, 70, 229, 0.35)" size="md">
            <Bot className="w-5 h-5" />
          </GradientIconTile>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">AI Assistant</h1>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Multi-turn chat with role presets &amp; model switching
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
            style={{
              backgroundColor: showHistory ? 'var(--accent-soft)' : 'var(--card)',
              borderColor: showHistory ? 'var(--accent)' : 'var(--border)',
              color: showHistory ? 'var(--accent)' : 'var(--text)',
            }}
          >
            <History className="w-4 h-4" />
            History ({threads.length})
          </button>
          <button
            type="button"
            onClick={handleNewChat}
            className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 accent-btn"
          >
            <MessageSquarePlus className="w-4 h-4" />
            New chat
          </button>
        </div>
      </div>

      {/* Controls Strip: Model + Role + Context Toggle */}
      <section
        className="rounded-2xl border p-3.5 space-y-3 glass-surface"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className={`grid grid-cols-2 ${showPaidModels ? 'lg:grid-cols-4' : 'lg:grid-cols-2'} gap-2`}>
          {visibleModels.map(({ id, label, desc, badge, paid, Icon }) => {
            const active = activeThread?.model === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => activeThread && updateThread(activeThread.id, (t) => ({ ...t, model: id }))}
                className="p-2.5 rounded-xl border text-left transition-all"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--card-elevated)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                }}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1.5 text-xs font-semibold truncate" style={{ color: active ? 'var(--accent)' : 'var(--text)' }}>
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </span>
                  {badge && (
                    <span
                      className="text-[9px] font-bold uppercase tracking-wide shrink-0"
                      style={{ color: paid ? 'var(--urine)' : 'var(--accent)' }}
                    >
                      {badge}
                    </span>
                  )}
                </div>
                <p className="text-[10px] mt-0.5 truncate" style={{ color: 'var(--muted)' }}>
                  {desc}
                </p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto flex-nowrap sm:flex-wrap max-w-full pb-0.5">
            {ROLES.map((r) => {
              const active = activeThread?.roleId === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => activeThread && updateThread(activeThread.id, (t) => ({ ...t, roleId: r.id }))}
                  className="min-h-[38px] px-3 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'transparent',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? 'var(--accent-fg)' : 'var(--muted)',
                  }}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5 text-[11px] font-medium cursor-pointer select-none" style={{ color: 'var(--muted)' }}>
              <input
                type="checkbox"
                checked={showPaidModels}
                onChange={(e) => setShowPaidModels(e.target.checked)}
                className="accent-[var(--accent)] rounded"
              />
              Show paid models
            </label>
            <label className="flex items-center gap-1.5 text-[11px] font-medium cursor-pointer select-none" style={{ color: 'var(--muted)' }}>
              <input
                type="checkbox"
                checked={attachContext}
                onChange={(e) => setAttachContext(e.target.checked)}
                className="accent-[var(--accent)] rounded"
              />
              Share today&apos;s summary
            </label>
          </div>
        </div>
      </section>

      <div className={`grid gap-4 ${showHistory ? 'lg:grid-cols-12' : 'grid-cols-1'}`}>
        {showHistory && (
          <aside
            className="lg:col-span-4 rounded-2xl border p-3 space-y-2 max-h-[540px] overflow-y-auto glass-surface"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="text-xs font-semibold px-1" style={{ color: 'var(--muted)' }}>
              Saved conversations
            </div>
            {threads.map((t) => {
              const isAct = t.id === activeThread?.id;
              return (
                <div
                  key={t.id}
                  className="flex items-center gap-1 rounded-xl border p-2 transition-colors"
                  style={{
                    backgroundColor: isAct ? 'var(--accent-soft)' : 'var(--card-elevated)',
                    borderColor: isAct ? 'var(--accent)' : 'var(--border)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveId(t.id);
                      setShowHistory(false);
                    }}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="text-xs font-semibold truncate">{t.title}</div>
                    <div className="text-[10px] truncate" style={{ color: 'var(--muted)' }}>
                      {t.messages.length} msgs · {t.model}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteThread(t.id)}
                    aria-label="Delete conversation"
                    className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
                    style={{ color: 'var(--muted)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </aside>
        )}

        {/* Main Scrollable Thread */}
        <section
          className={`${showHistory ? 'lg:col-span-8' : ''} rounded-2xl border flex flex-col h-[54dvh] min-h-[340px] md:h-auto md:min-h-[460px] md:max-h-[640px] overflow-hidden glass-surface`}
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="px-4 py-2.5 border-b flex items-center justify-between text-[11px]" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
            <span>
              Role: <strong style={{ color: 'var(--text)' }}>{currentRole.label}</strong> · Model:{' '}
              <strong style={{ color: 'var(--accent)' }}>{currentModel.label}</strong>
            </span>
            <span className="hidden sm:inline">Not medical advice</span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {!activeThread || activeThread.messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-8 space-y-5">
                <GradientIconTile gradient="linear-gradient(135deg, var(--accent) 0%, var(--accent-2) 100%)" glow="var(--accent-glow)" size="lg">
                  <Sparkles className="w-6 h-6" />
                </GradientIconTile>
                <div className="space-y-1 max-w-md">
                  <h2 className="font-display text-lg font-bold">Start a conversation</h2>
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>
                    Ask anything about routines, finances, planning, or your recorded diary. Switch models anytime.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg">
                  {STARTERS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void sendMessage(s)}
                      className="p-3 rounded-xl border text-left text-xs font-medium interactive-card"
                      style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeThread.messages.map((m) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.role === 'assistant' && (
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white mt-0.5"
                      style={{ backgroundImage: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-2) 100%)' }}
                    >
                      {m.error ? <AlertCircle className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                    </span>
                  )}
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2 border ${
                      m.role === 'user' ? 'rounded-tr-sm' : 'rounded-tl-sm'
                    }`}
                    style={{
                      backgroundColor:
                        m.role === 'user'
                          ? 'var(--accent-soft)'
                          : m.error
                          ? 'var(--leak-soft)'
                          : 'var(--card-elevated)',
                      borderColor:
                        m.role === 'user'
                          ? 'var(--accent)'
                          : m.error
                          ? 'var(--leak)'
                          : 'var(--border)',
                    }}
                  >
                    {m.thought && (
                      <details className="text-[11px] opacity-80">
                        <summary className="cursor-pointer font-semibold" style={{ color: 'var(--accent)' }}>
                          Reasoning notes
                        </summary>
                        <p className="mt-1 whitespace-pre-wrap" style={{ color: 'var(--muted)' }}>
                          {m.thought}
                        </p>
                      </details>
                    )}
                    <div className="whitespace-pre-wrap break-words">
                      {m.text || (streaming && m.role === 'assistant' ? 'Thinking…' : '')}
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-1 text-[10px]" style={{ color: 'var(--muted)' }}>
                      <span className="tabular-nums">
                        {m.time}
                        {m.model ? ` · ${m.model}` : ''}
                      </span>
                      {m.role === 'assistant' && m.text && !m.error && (
                        <button
                          type="button"
                          onClick={() => void handleCopy(m.id, m.text)}
                          className="inline-flex items-center gap-1 hover:opacity-100 opacity-75"
                        >
                          {copiedId === m.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedId === m.id ? 'Copied' : 'Copy'}
                        </button>
                      )}
                    </div>
                  </div>
                  {m.role === 'user' && (
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border"
                      style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--muted)' }}
                    >
                      <UserIcon className="w-4 h-4" />
                    </span>
                  )}
                </motion.div>
              ))
            )}
            <div ref={scrollEndRef} />
          </div>

          {pendingAction && onQuickSaveAction && (
            <div
              className="mx-3 mb-2 p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2.5"
              style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{pendingAction.summary}</div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                    {pendingAction.detail}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onQuickSaveAction(pendingAction);
                    setPendingAction(null);
                  }}
                  className="min-h-[34px] px-3 rounded-lg text-xs font-semibold accent-btn"
                >
                  Save to LifeOS
                </button>
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  aria-label="Dismiss detected action"
                  className="h-8 w-8 rounded-lg border flex items-center justify-center"
                  style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-3 border-t flex items-end gap-2"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
          >
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage(input);
                }
              }}
              placeholder={`Message ${currentModel.label}…`}
              className="flex-1 min-h-[44px] max-h-32 px-3.5 py-2.5 rounded-xl border text-sm resize-none focus:outline-none focus:border-[var(--accent)]"
              style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            {streaming ? (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                aria-label="Stop response"
                className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0 text-white"
                style={{ backgroundColor: 'var(--leak)' }}
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send message"
                className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0 accent-btn disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </form>
        </section>
      </div>
    </div>
  );
}
