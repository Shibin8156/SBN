import React, { useState } from 'react';
import { CheckSquare, Plus, Scale, Sparkles } from 'lucide-react';
import type { FinanceTransaction, PlannerTask } from '../lib/lifeTypes';
import { uid } from '../lib/store';
import { nowInKolkata } from '../lib/calculations';

interface DecisionLabViewProps {
  onAddFinanceTx: (tx: FinanceTransaction) => void;
  onAddTask: (task: PlannerTask) => void;
  onToast: (msg: string) => void;
}

type DecisionAnswer =
  | { type: 'noul'; noul: number; confidence: number }
  | { type: 'choice'; choice: string; probabilities: Record<string, number>; confidence: number }
  | {
      type: 'score';
      score: number;
      legend: Record<string, string>;
      probabilities: Record<string, number>;
      confidence: number;
    };

const CATEGORY_MAP: Record<string, string> = {
  medical_pharmacy: 'Medical & Pharmacy',
  groceries: 'Groceries',
  utilities: 'Utilities',
  transport: 'Transport',
  housing: 'Housing',
  income_refund: 'Income / Salary',
  other: 'Other',
};

const PILLAR_MAP: Record<string, PlannerTask['category']> = {
  health: 'Health',
  finance: 'Finance',
  family: 'Family',
  personal: 'Personal',
};

export function DecisionLabView({
  onAddFinanceTx,
  onAddTask,
  onToast,
}: DecisionLabViewProps) {
  const [preset, setPreset] = useState<'expense' | 'task' | 'custom'>('expense');
  const [inputText, setInputText] = useState('');
  const [customPrompt, setCustomPrompt] = useState('Does this text require immediate follow-up today?');
  const [customType, setCustomType] = useState<'noul' | 'score'>('noul');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState<Record<string, DecisionAnswer> | null>(null);

  const runDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    setBusy(true);
    setError('');
    setAnswers(null);

    try {
      const body =
        preset === 'custom'
          ? {
              preset: 'custom',
              inputText: inputText.trim(),
              customQuestions:
                customType === 'noul'
                  ? {
                      custom_check: {
                        type: 'noul',
                        instructions: customPrompt.trim() || 'Is this statement true?',
                      },
                    }
                  : {
                      custom_score: {
                        type: 'score',
                        instructions: customPrompt.trim() || 'Rate this from lowest to highest.',
                        criteria: ['Low (0)', 'Moderate (1)', 'High (2)', 'Critical (3)'],
                      },
                    },
            }
          : { preset, inputText: inputText.trim() };

      const res = await fetch('/api/ai/decide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Could not score input.');
        return;
      }
      setAnswers(data.answers || null);
    } catch {
      setError('Error contacting Gemini Decisions API.');
    } finally {
      setBusy(false);
    }
  };

  const parsedAmount = (() => {
    const match = inputText.replace(/,/g, '').match(/(?:rs\.?|inr|₹|\$)?\s*(\d+(?:\.\d+)?)/i);
    return match ? Math.round(Number(match[1])) : 0;
  })();

  return (
    <div className="space-y-5 animate-view">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Sort, Score &amp; Decide</h1>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          Calibrated yes/no gates, multi-class routing, and rubric scoring powered by Gemini Decision 2 (zero generated output tokens).
        </p>
      </div>

      <div className="no-scrollbar flex sm:grid sm:grid-cols-3 gap-1 p-1 rounded-xl border overflow-x-auto" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        {([
          { id: 'expense', label: 'Expense & Bill Sorter' },
          { id: 'task', label: 'Task Priority Scorer' },
          { id: 'custom', label: 'Custom Check / Rubric' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setPreset(t.id);
              setAnswers(null);
              setError('');
            }}
            className="min-h-[42px] rounded-lg text-xs font-semibold px-3 whitespace-nowrap shrink-0 flex-1"
            style={{
              backgroundColor: preset === t.id ? 'var(--accent)' : 'transparent',
              color: preset === t.id ? 'var(--accent-fg)' : 'var(--muted)',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={runDecision}
          className="lg:col-span-6 rounded-2xl border p-5 space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {preset === 'expense'
                ? 'Paste receipt text, bank SMS, or bill note'
                : preset === 'task'
                ? 'Paste a to-do item, reminder, or note'
                : 'Text to evaluate'}
            </label>
            <textarea
              rows={4}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                preset === 'expense'
                  ? 'e.g. Apollo Pharmacy Rs 1480 for hydrophilic catheters & sterile swabs'
                  : preset === 'task'
                  ? 'e.g. Book blood creatinine check and refill prescription before clinic visit'
                  : 'Paste any note or policy item to check...'
              }
              className="w-full p-3 rounded-xl border text-sm"
              style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>

          {preset === 'custom' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {(['noul', 'score'] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setCustomType(tp)}
                    className="min-h-[40px] rounded-xl border text-xs font-semibold"
                    style={{
                      backgroundColor: customType === tp ? 'var(--accent-soft)' : 'var(--card-elevated)',
                      borderColor: customType === tp ? 'var(--accent)' : 'var(--border)',
                      color: customType === tp ? 'var(--accent)' : 'var(--text)',
                    }}
                  >
                    {tp === 'noul' ? 'Yes / No Probability' : '0-3 Rubric Score'}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="Question or scoring instruction"
                className="w-full min-h-[42px] px-3 rounded-xl border text-xs"
                style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                setInputText(
                  preset === 'expense'
                    ? 'Paid ₹1,650 at Medical Store for 12Fr hydrophilic catheters'
                    : 'Call Dr. Rajesh urology clinic and bring monthly PDF report'
                )
              }
              className="min-h-[38px] px-3 rounded-xl border text-xs"
              style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
            >
              Fill example
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex-1 min-h-[44px] px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Scale className="w-4 h-4" />
              {busy ? 'Evaluating...' : 'Score with Decision 2'}
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl border text-xs" style={{ borderColor: 'var(--leak)', color: 'var(--leak)' }}>
              {error}
            </div>
          )}
        </form>

        <section
          className="lg:col-span-6 rounded-2xl border p-5 space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            Calibrated Scores &amp; Routing
          </h2>

          {!answers ? (
            <p className="text-xs leading-relaxed py-6" style={{ color: 'var(--muted)' }}>
              Run an evaluation to see calibrated probabilities (`noul`, `choice`, and rubric `score`) and route the item straight into Finance or Tasks.
            </p>
          ) : (
            <div className="space-y-3">
              {Object.entries(answers).map(([key, ans]) => (
                <div
                  key={key}
                  className="p-3.5 rounded-xl border space-y-2"
                  style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold capitalize">{key.replace(/_/g, ' ')}</span>
                    <span className="font-mono-num" style={{ color: 'var(--muted)' }}>
                      Confidence {Math.round(ans.confidence * 100)}%
                    </span>
                  </div>

                  {ans.type === 'noul' && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs font-mono-num">
                        <span>{ans.noul >= 0.5 ? 'Yes' : 'No'}</span>
                        <span>P(yes) = {Math.round(ans.noul * 100)}%</span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--card)' }}>
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.round(ans.noul * 100)}%`,
                            backgroundColor: ans.noul >= 0.5 ? 'var(--dose)' : 'var(--muted)',
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {ans.type === 'choice' && (
                    <div className="space-y-1.5">
                      <div className="text-sm font-bold" style={{ color: 'var(--accent)' }}>
                        {CATEGORY_MAP[ans.choice] || PILLAR_MAP[ans.choice] || ans.choice}
                      </div>
                      <div className="space-y-1">
                        {Object.entries(ans.probabilities)
                          .sort(([, a], [, b]) => b - a)
                          .slice(0, 3)
                          .map(([opt, prob]) => (
                            <div key={opt} className="flex items-center justify-between text-[11px] font-mono-num">
                              <span style={{ color: 'var(--muted)' }}>
                                {CATEGORY_MAP[opt] || PILLAR_MAP[opt] || opt}
                              </span>
                              <span>{Math.round(prob * 100)}%</span>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {ans.type === 'score' && (
                    <div className="space-y-1">
                      <div className="text-sm font-bold font-mono-num" style={{ color: 'var(--urine)' }}>
                        Score: {ans.score.toFixed(2)} / {Math.max(1, Object.keys(ans.legend).length - 1)}
                      </div>
                      {Object.entries(ans.probabilities)
                        .sort(([, a], [, b]) => b - a)
                        .slice(0, 2)
                        .map(([idx, p]) => (
                          <div key={idx} className="text-[11px]" style={{ color: 'var(--muted)' }}>
                            {ans.legend[idx]} ({Math.round(p * 100)}%)
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              ))}

              {preset === 'expense' && answers.category?.type === 'choice' && (
                <button
                  type="button"
                  onClick={() => {
                    const isInc = answers.is_income?.type === 'noul' && answers.is_income.noul >= 0.6;
                    const cat = CATEGORY_MAP[answers.category.type === 'choice' ? answers.category.choice : 'other'] || 'Other';
                    onAddFinanceTx({
                      id: uid(),
                      date: nowInKolkata().date,
                      type: isInc ? 'income' : 'expense',
                      amount: parsedAmount > 0 ? parsedAmount : 500,
                      category: cat,
                      accountId: '',
                      note: inputText.trim().slice(0, 100),
                      created: new Date().toISOString(),
                    });
                    onToast(`Added ${cat} transaction to Finance`);
                  }}
                  className="w-full min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  <Plus className="w-4 h-4" />
                  Add to Finance Ledger ({CATEGORY_MAP[answers.category.choice] || 'Other'}
                  {parsedAmount > 0 ? ` · ₹${parsedAmount}` : ''})
                </button>
              )}

              {preset === 'task' && answers.pillar?.type === 'choice' && (
                <button
                  type="button"
                  onClick={() => {
                    const p = PILLAR_MAP[answers.pillar.type === 'choice' ? answers.pillar.choice : 'personal'] || 'Personal';
                    const isHigh = answers.urgency?.type === 'score' && answers.urgency.score >= 1.8;
                    onAddTask({
                      id: uid(),
                      title: inputText.trim().slice(0, 120),
                      category: p,
                      priority: isHigh ? 'High' : 'Normal',
                      done: false,
                      created: nowInKolkata().date,
                    });
                    onToast(`Added ${p} task (${isHigh ? 'High' : 'Normal'})`);
                  }}
                  className="w-full min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  <CheckSquare className="w-4 h-4" />
                  Add to Priority Tasks ({PILLAR_MAP[answers.pillar.choice] || 'Personal'})
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
