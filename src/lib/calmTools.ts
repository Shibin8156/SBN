import type { CalmLifeState, DailyRoutineItem } from './calmLifeTypes';
import type { LifeCareStore } from './types';

export interface EmiResult {
  monthlyEmi: number;
  totalInterest: number;
  totalPayment: number;
}

/** Standard reducing-balance EMI calculator. Pure & free. */
export function calculateEmi(principal: number, annualRatePct: number, tenureMonths: number): EmiResult {
  const p = Math.max(0, principal);
  const n = Math.max(1, Math.round(tenureMonths));
  const r = Math.max(0, annualRatePct) / 12 / 100;
  if (p === 0) return { monthlyEmi: 0, totalInterest: 0, totalPayment: 0 };
  if (r === 0) {
    const emi = p / n;
    return { monthlyEmi: emi, totalInterest: 0, totalPayment: p };
  }
  const factor = Math.pow(1 + r, n);
  const emi = (p * r * factor) / (factor - 1);
  const totalPayment = emi * n;
  return {
    monthlyEmi: Math.round(emi * 100) / 100,
    totalInterest: Math.round((totalPayment - p) * 100) / 100,
    totalPayment: Math.round(totalPayment * 100) / 100,
  };
}

export function calculateCreditUtilisation(outstanding: number, creditLimit: number): number {
  if (creditLimit <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((outstanding / creditLimit) * 100)));
}

export function parseHmToMinutes(hm: string): number {
  const [h, m] = hm.split(':').map((n) => parseInt(n, 10));
  if (!Number.isFinite(h)) return 0;
  return h * 60 + (Number.isFinite(m) ? m : 0);
}

/** Suggests the next pending/postponed flexible routine activity relative to current time. */
export function getNextRoutineSuggestion(
  items: DailyRoutineItem[],
  currentMinutes: number
): DailyRoutineItem | null {
  const open = items
    .filter((it) => it.status === 'pending' || it.status === 'postponed')
    .sort((a, b) => parseHmToMinutes(a.time) - parseHmToMinutes(b.time));
  if (open.length === 0) return null;
  const upcoming = open.find((it) => parseHmToMinutes(it.time) >= currentMinutes);
  return upcoming || open[0];
}

export function computeDashboardCompletion(calm: CalmLifeState): {
  pct: number;
  done: number;
  total: number;
} {
  const taskTotal = calm.tasks.length;
  const taskDone = calm.tasks.filter((t) => t.done).length;
  const habitTotal = calm.habits.length;
  const habitDone = calm.habits.filter((h) => h.weekDone[6]).length;
  const routine = calm.routineItems || [];
  const routineTotal = routine.length;
  const routineDone = routine.filter((r) => r.status === 'completed').length;
  const total = Math.max(1, taskTotal + habitTotal + routineTotal);
  const done = taskDone + habitDone + routineDone;
  return { pct: Math.round((done / total) * 100), done, total };
}

export interface AssistantConfirmation {
  id: string;
  actionLabel: string;
  reason: string;
}

export interface AssistantReply {
  text: string;
  highlights?: string[];
  confirmation?: AssistantConfirmation;
  navigateTo?: 'today' | 'health' | 'plans' | 'money' | 'family' | 'reading' | 'docs' | 'home' | 'notes';
}

const CONFIRM_ACTION_PATTERNS: Array<{ re: RegExp; label: string; reason: string }> = [
  { re: /\b(delete|remove|erase|wipe|clear all)\b.*\b(file|doc|document)/i, label: 'Permanently remove file', reason: 'Deleting a stored document cannot be undone.' },
  { re: /\b(delete|remove|erase|wipe|clear)\b/i, label: 'Delete data', reason: 'Confirm before permanently removing any record.' },
  { re: /\b(edit|change|update|modify)\b.*\b(medical|cath|medicine|record|prescription|health)\b/i, label: 'Edit medical record', reason: 'Medical records require explicit confirmation before editing.' },
  { re: /\b(send|email|upload)\b.*\b(doc|document|report|pdf|file)\b/i, label: 'Send document', reason: 'Confirm before sending personal documents externally.' },
  { re: /\b(share)\b.*\b(private|medical|health|note|family|info|record)\b/i, label: 'Share private information', reason: 'Private information should only be shared with your consent.' },
  { re: /\b(change|move|reschedule|turn off|disable)\b.*\b(reminder|alarm|schedule|medicine)\b/i, label: 'Change reminder', reason: 'Confirm before changing health or routine reminders.' },
  { re: /^(?!.*\bhow much\b)(?!.*\bneed to pay\b)(?!.*\bhave to pay\b).*\b(make a? ?payment|pay now|pay my|pay the|transfer|send money)\b/i, label: 'Make payment', reason: 'This free app never initiates real payments automatically.' },
];

/** 100% free, zero-API-key, local client-side assistant querying real app state. */
export function answerLocalAssistant(
  rawQuery: string,
  calm: CalmLifeState,
  lifecare: LifeCareStore,
  todayIso: string
): AssistantReply {
  const q = rawQuery.trim();
  const lower = q.toLowerCase();

  if (!q) {
    return {
      text: 'Ask me about your next reminder, pending tasks, last bowel movement, next medicine, bills due, recent expenses, doctor summary, notes, learning progress, or watchlist.',
    };
  }

  // Mandatory safety confirmation gate for destructive or sensitive actions
  for (const rule of CONFIRM_ACTION_PATTERNS) {
    if (rule.re.test(q)) {
      return {
        text: `I paused before continuing. Please confirm whether you want to proceed with: "${rule.label}".`,
        confirmation: {
          id: `conf-${Date.now()}`,
          actionLabel: rule.label,
          reason: rule.reason,
        },
      };
    }
  }

  // Next reminder / routine
  if (lower.includes('next reminder') || lower.includes('next activity') || lower.includes('what next')) {
    const now = new Date();
    const curMin = now.getHours() * 60 + now.getMinutes();
    const nextRoutine = getNextRoutineSuggestion(calm.routineItems || [], curMin);
    const nextMed = (calm.medications || []).find((m) => m.status === 'pending');
    const items: string[] = [];
    if (nextRoutine) items.push(`Routine: ${nextRoutine.title} at ${nextRoutine.time}`);
    if (nextMed) items.push(`Medicine: ${nextMed.name} (${nextMed.dosage}) at ${nextMed.reminderTime}`);
    return {
      text: nextRoutine
        ? `Your next flexible routine reminder is "${nextRoutine.title}" at ${nextRoutine.time}.`
        : 'All routine reminders are done for now!',
      highlights: items,
      navigateTo: 'plans',
    };
  }

  // Pending tasks
  if (lower.includes('pending') || lower.includes('task')) {
    const pending = calm.tasks.filter((t) => !t.done);
    return {
      text:
        pending.length > 0
          ? `You have ${pending.length} pending task${pending.length === 1 ? '' : 's'} today.`
          : 'Great job — no pending tasks left today!',
      highlights: pending.slice(0, 6).map((t) => `${t.topThree ? '★ ' : ''}${t.title} (${t.durationLabel})`),
      navigateTo: 'today',
    };
  }

  // Bowel movement
  if (lower.includes('bowel') || lower.includes('stool') || lower.includes('constipat')) {
    const sorted = [...lifecare.data.me.bowel].sort((a, b) => (b.when || '').localeCompare(a.when || ''));
    const last = sorted[0];
    if (!last) {
      return {
        text: 'No bowel movement has been recorded in your LifeCare diary yet. You can log one inside Health → My Condition (LifeCare).',
        navigateTo: 'health',
      };
    }
    return {
      text: `Your last recorded bowel movement was ${last.when.replace('T', ' ')} (${last.type || 'Recorded'}).`,
      highlights: last.note ? [`Note: ${last.note}`] : undefined,
      navigateTo: 'health',
    };
  }

  // Next medicine
  if (lower.includes('medicine') || lower.includes('medication') || lower.includes('pill') || lower.includes('dose')) {
    const meds = calm.medications || [];
    const pending = meds.filter((m) => m.status === 'pending').sort((a, b) => a.reminderTime.localeCompare(b.reminderTime));
    const list = (pending.length > 0 ? pending : meds).map(
      (m) => `${m.name} · ${m.dosage} at ${m.reminderTime} (${m.foodTiming} food) — ${m.status}`
    );
    return {
      text:
        pending.length > 0
          ? `Your next medicine is ${pending[0].name} (${pending[0].dosage}) at ${pending[0].reminderTime}, ${pending[0].foodTiming} food.`
          : `All ${meds.length} scheduled medicines are marked taken or updated.`,
      highlights: list,
      navigateTo: 'health',
    };
  }

  // Bills / pay this month
  if (lower.includes('pay this month') || lower.includes('bill') || lower.includes('due') || lower.includes('credit card')) {
    const unpaidBills = calm.bills.filter((b) => !b.paid);
    const billsSum = unpaidBills.reduce((s, b) => s + b.amount, 0);
    const cardDue = (calm.creditCards || []).reduce((s, c) => s + (c.paymentStatus === 'paid' ? 0 : c.outstanding), 0);
    const total = billsSum + cardDue;
    return {
      text: `Total remaining due this month: $${total.toLocaleString()} ($${billsSum} in unpaid bills + $${cardDue} on credit cards).`,
      highlights: [
        ...unpaidBills.map((b) => `Bill: ${b.title} — $${b.amount} (day ${b.dueDay})`),
        ...(calm.creditCards || []).map((c) => `Card: ${c.name} — $${c.outstanding} due (min $${c.minimumDue})`),
      ],
      navigateTo: 'money',
    };
  }

  // Recent expenses
  if (lower.includes('expense') || lower.includes('spent') || lower.includes('spend') || lower.includes('receipt')) {
    const spentToday = calm.receipts.reduce((s, r) => s + r.amount, 0);
    return {
      text: `You have logged ${calm.receipts.length} recent receipts totalling $${spentToday.toFixed(2)}.`,
      highlights: calm.receipts.slice(0, 6).map((r) => `${r.title} (${r.category}) — $${r.amount.toFixed(2)} at ${r.time}`),
      navigateTo: 'money',
    };
  }

  // Doctor summary
  if (lower.includes('summar') || lower.includes('doctor') || lower.includes('health record') || lower.includes('report')) {
    const todayUrine = lifecare.data.me.urine.filter((u) => (u.when || '').startsWith(todayIso));
    const totalMl = todayUrine.reduce((s, u) => s + (Number(u.ml) || 0), 0);
    const todayLeaks = lifecare.data.me.leak.filter((l) => (l.when || '').startsWith(todayIso));
    const lastVital = (calm.medicalVitals || [])[0];
    const highlights = [
      `Water today: ${calm.waterGlasses}/${calm.waterGoalGlasses} glasses`,
      `LifeCare caths today: ${todayUrine.length} (${totalMl} ml total output)`,
      `Leaks today: ${todayLeaks.length}`,
      `Steps today: ${calm.stepsToday.toLocaleString()} / ${calm.stepsGoal.toLocaleString()}`,
    ];
    if (lastVital) {
      if (lastVital.bpSystolic && lastVital.bpDiastolic) highlights.push(`Latest BP: ${lastVital.bpSystolic}/${lastVital.bpDiastolic} mmHg`);
      if (lastVital.temperatureC) highlights.push(`Latest temp: ${lastVital.temperatureC}°C`);
    }
    return {
      text: 'Here is a factual summary of your recorded logs for your doctor visit. (Records only — not a medical diagnosis.)',
      highlights,
      navigateTo: 'health',
    };
  }

  // Learning progress
  if (lower.includes('learning') || lower.includes('reading') || lower.includes('book') || lower.includes('spanish')) {
    const readCount = calm.books.filter((b) => b.status === 'read').length;
    const current = calm.books.find((b) => b.status === 'reading');
    const learnGoals = calm.goals.filter((g) => g.category === 'Learning' || g.category === 'Creative');
    return {
      text: `You have read ${readCount} of ${calm.readingGoal} books this year with a ${calm.flashcardStreak}-day flashcard streak.`,
      highlights: [
        ...(current ? [`Currently reading: ${current.title} (${current.currentPage}/${current.pages} pages)`] : []),
        ...learnGoals.map((g) => {
          const d = g.milestones.filter((m) => m.done).length;
          return `Goal: ${g.title} (${d}/${g.milestones.length} milestones)`;
        }),
      ],
      navigateTo: 'reading',
    };
  }

  // Watchlist
  if (lower.includes('movie') || lower.includes('watch') || lower.includes('series')) {
    const list = (calm.watchlist || []).filter((w) => !w.watched);
    return {
      text: list.length > 0 ? `You have ${list.length} unwatched item${list.length === 1 ? '' : 's'} on your watchlist.` : 'Your watchlist is empty right now.',
      highlights: (calm.watchlist || []).map((w) => `${w.watched ? '✓ ' : '• '}${w.title} (${w.kind})`),
      navigateTo: 'reading',
    };
  }

  // Search personal notes & journal
  if (lower.includes('note') || lower.includes('wrote') || lower.includes('memory') || lower.includes('journal')) {
    const stopWords = new Set(['what', 'did', 'i', 'write', 'in', 'my', 'notes', 'note', 'about', 'this', 'the', 'a', 'an', 'show', 'me', 'find']);
    const keywords = lower.replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter((w) => w.length > 2 && !stopWords.has(w));
    const notes = calm.notesVault || [];
    const matches = keywords.length === 0
      ? notes.filter((n) => !n.locked).slice(0, 5)
      : notes.filter((n) => !n.locked && keywords.some((k) => `${n.title} ${n.body} ${n.tags.join(' ')}`.toLowerCase().includes(k)));
    return {
      text: matches.length > 0 ? `Found ${matches.length} matching note${matches.length === 1 ? '' : 's'} (locked private notes stay hidden).` : 'No unlocked notes matched that search.',
      highlights: matches.map((n) => `${n.title} [${n.type}]: ${n.body.slice(0, 80)}`),
      navigateTo: 'notes',
    };
  }

  // Fallback — show helpful capabilities
  return {
    text: 'I am your free offline assistant — I can read your tasks, routines, medicines, LifeCare diary, bills, expenses, doctor summary, notes, learning progress, and watchlist.',
    highlights: [
      'Try: "What is my next reminder?"',
      'Try: "When did I last record my bowel movement?"',
      'Try: "How much do I need to pay this month?"',
      'Try: "Summarise my health records for the doctor."',
    ],
  };
}

/** Downloads an Excel-compatible CSV file using zero external paid tools. */
export function exportCsvFile(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const esc = (v: string | number) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Opens a clean print-to-PDF dialog using a hidden iframe (iframe-safe, zero popups, zero paid APIs). */
export function printCleanReport(
  title: string,
  subtitle: string,
  sections: Array<{ heading: string; lines: string[] }>
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const bodyHtml = sections
    .map(
      (sec) =>
        `<section style="margin-bottom:20px;"><h2 style="font-size:15px;margin:0 0 8px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">${esc(
          sec.heading
        )}</h2><ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.6;">${sec.lines
          .map((l) => `<li>${esc(l)}</li>`)
          .join('')}</ul></section>`
    )
    .join('');
  const html = `<!doctype html><html><head><title>${esc(title)}</title></head><body style="font-family:system-ui,-apple-system,sans-serif;padding:28px;color:#0f172a;max-width:760px;margin:0 auto;">
    <h1 style="font-size:22px;margin:0 0 4px;">${esc(title)}</h1>
    <p style="font-size:12px;color:#475569;margin:0 0 22px;">${esc(subtitle)}</p>
    ${bodyHtml}
    <p style="font-size:11px;color:#64748b;margin-top:28px;border-top:1px solid #e2e8f0;padding-top:10px;">Generated locally on your device. This report records and organises personal information only and is not medical advice.</p>
  </body></html>`;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 500);
  };
  window.setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      // Ignore if print dialog blocked by browser policy
    }
    cleanup();
  }, 150);
}
