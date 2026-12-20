import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Copy, Send, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { CalmLifeState, CalmTabKey } from '../../lib/calmLifeTypes';
import type { LifeCareStore } from '../../lib/types';
import { answerLocalAssistant, type AssistantReply } from '../../lib/calmTools';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  reply: AssistantReply;
  handledConfirmation?: 'confirmed' | 'cancelled';
}

const QUICK_PROMPTS = [
  'What is my next reminder?',
  'What tasks are pending today?',
  'When did I last record my bowel movement?',
  'When is my next medicine?',
  'How much do I need to pay this month?',
  'Show my recent expenses.',
  'Summarise my health records for the doctor.',
  'What did I write in my notes about water?',
  'Show my learning progress.',
  'What movies are on my watchlist?',
];

export function CalmAssistantDrawer({
  open,
  onClose,
  calm,
  lifecare,
  todayIso,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  calm: CalmLifeState;
  lifecare: LifeCareStore;
  todayIso: string;
  onNavigate: (tab: CalmTabKey) => void;
}) {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      reply: {
        text: 'Hi! I am your 100% free, private offline assistant. Ask me about your schedule, health diary, medicines, bills, expenses, notes, learning, or watchlist — I will always ask confirmation before sensitive actions.',
      },
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  const ask = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    const reply = answerLocalAssistant(trimmed, calm, lifecare, todayIso);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', reply: { text: trimmed } },
      { id: `a-${Date.now() + 1}`, role: 'assistant', reply },
    ]);
    setInput('');
  };

  const handleConfirmation = (msgId: string, decision: 'confirmed' | 'cancelled') => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, handledConfirmation: decision } : m))
    );
    setMessages((prev) => [
      ...prev,
      {
        id: `a-conf-${Date.now()}`,
        role: 'assistant',
        reply: {
          text:
            decision === 'confirmed'
              ? 'Confirmation noted. For safety, please complete this change directly inside the relevant tab so you stay in full control.'
              : 'Cancelled — nothing was changed, shared, or deleted.',
        },
      },
    ]);
  };

  const handleCopy = (msg: ChatMessage) => {
    const content = [msg.reply.text, ...(msg.reply.highlights || [])].join('\n');
    navigator.clipboard?.writeText(content).catch(() => {});
    setCopiedId(msg.id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px] z-[70]"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="fixed top-0 right-0 bottom-0 w-full max-w-md bg-white dark:bg-[#0f172a] border-l border-slate-200 dark:border-slate-800 shadow-2xl z-[80] flex flex-col"
            aria-label="Personal Assistant"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-sm">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Personal Assistant</h2>
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> Free &amp; local · zero API fees
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                aria-label="Close assistant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick prompts */}
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800/80 flex gap-1.5 overflow-x-auto no-scrollbar">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => ask(q)}
                  className="shrink-0 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-slate-100 hover:bg-blue-50 hover:text-blue-700 dark:bg-slate-800 dark:hover:bg-blue-950/50 dark:text-slate-200 transition"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-slate-900 text-white dark:bg-blue-600'
                        : 'bg-slate-100 dark:bg-slate-800/90 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <p>{m.reply.text}</p>

                    {m.reply.highlights && m.reply.highlights.length > 0 && (
                      <ul className="mt-2 space-y-1 border-t border-slate-200/70 dark:border-slate-700 pt-2">
                        {m.reply.highlights.map((h, i) => (
                          <li key={i} className="text-[11px] text-slate-600 dark:text-slate-300">
                            • {h}
                          </li>
                        ))}
                      </ul>
                    )}

                    {/* Confirmation gate */}
                    {m.reply.confirmation && (
                      <div className="mt-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-100 space-y-2">
                        <p className="font-semibold text-[11px]">Confirmation required: {m.reply.confirmation.actionLabel}</p>
                        <p className="text-[11px] opacity-90">{m.reply.confirmation.reason}</p>
                        {m.handledConfirmation ? (
                          <p className="text-[11px] font-semibold capitalize">Status: {m.handledConfirmation}</p>
                        ) : (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleConfirmation(m.id, 'confirmed')}
                              className="px-3 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => handleConfirmation(m.id, 'cancelled')}
                              className="px-3 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Action footer */}
                    {m.role === 'assistant' && m.id !== 'welcome' && (
                      <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-700 flex items-center gap-3">
                        {m.reply.navigateTo && (
                          <button
                            type="button"
                            onClick={() => {
                              onNavigate(m.reply.navigateTo!);
                              onClose();
                            }}
                            className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1"
                          >
                            Open tab <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopy(m)}
                          className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-white inline-flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" /> {copiedId === m.id ? 'Copied!' : 'Copy summary'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <div ref={endRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask(input);
              }}
              className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything about your app..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                className="p-2.5 rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition"
                aria-label="Send"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
