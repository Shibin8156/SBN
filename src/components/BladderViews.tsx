import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, Pencil } from 'lucide-react';
import type { LifeCareStore } from '../lib/types';
import { rows } from '../lib/store';
import {
  addDays,
  enumerateDates,
  formatDateShort,
  formatDurationMin,
  formatTime12,
  getAllLoggedDates,
  getDayStats,
  getLeakTimeSincePrevCath,
  getSortedCatheterisations,
  parseWhenToMinutes,
} from '../lib/calculations';
import { DisclaimerBanner } from './UiPrimitives';
import { safeCopyText } from './SectionReportView';
import type { EntryKind } from './EntryForms';
import type { ScreenRoute } from './HomeView';

export function BladderReportsView({
  store,
  selectedDate,
  onBack,
  onNavigate,
  onToast,
}: {
  store: LifeCareStore;
  selectedDate: string;
  onBack: () => void;
  onNavigate: (r: ScreenRoute) => void;
  onToast: (msg: string) => void;
}) {
  const [mode, setMode] = useState<'daily' | 'weekly' | 'monthly' | 'custom'>('weekly');
  const [customStart, setCustomStart] = useState(addDays(selectedDate, -13));
  const [customEnd, setCustomEnd] = useState(selectedDate);
  const [copied, setCopied] = useState(false);

  let start = selectedDate;
  let end = selectedDate;
  if (mode === 'weekly') {
    start = addDays(selectedDate, -6);
    end = selectedDate;
  } else if (mode === 'monthly') {
    start = `${selectedDate.slice(0, 7)}-01`;
    end = selectedDate;
  } else if (mode === 'custom') {
    start = customStart <= customEnd ? customStart : customEnd;
    end = customStart <= customEnd ? customEnd : customStart;
  }

  const dates = enumerateDates(start, end);
  const caths = getSortedCatheterisations(store);
  const dayList = dates.map((d) => getDayStats(store, d, caths));
  const allGaps = dayList.flatMap((d) => d.gaps);
  const avgGap = allGaps.length > 0 ? Math.round(allGaps.reduce((a, b) => a + b, 0) / allGaps.length) : null;
  const maxGap = allGaps.length > 0 ? Math.max(...allGaps) : null;
  const overTarget = dayList.reduce((a, d) => a + d.overTargetCount, 0);
  const nightCount = dayList.reduce((a, d) => a + d.nightCount, 0);
  const missingDays = dayList.filter((d) => !d.hasAnyEntry).map((d) => d.date);

  const summary = [
    `Bladder Report (${formatDateShort(start)} to ${formatDateShort(end)})`,
    `Personal diary only, not medical advice.`,
    `Average gap: ${formatDurationMin(avgGap)} · Longest gap: ${formatDurationMin(maxGap)}`,
    `Over ${store.settings.targetH}h target: ${overTarget} · Night (10 PM - 6 AM): ${nightCount}`,
    missingDays.length > 0 ? `Days with no entry (unknown): ${missingDays.map(formatDateShort).join(', ')}` : 'No missing days in range.',
  ].join('\n');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="min-h-[44px] px-3 rounded-xl border flex items-center gap-1.5 text-sm font-medium" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <h1 className="font-display text-lg font-bold">Bladder Reports</h1>
        <button type="button" onClick={() => onNavigate('patterns')} className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold" style={{ borderColor: 'var(--border)', color: 'var(--accent)', backgroundColor: 'var(--card)' }}>
          Patterns
        </button>
      </div>

      <DisclaimerBanner compact />

      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl border" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        {(['daily', 'weekly', 'monthly', 'custom'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className="min-h-[40px] rounded-lg text-xs font-semibold capitalize"
            style={{
              backgroundColor: mode === m ? 'var(--accent)' : 'transparent',
              color: mode === m ? 'var(--accent-fg)' : 'var(--muted)',
            }}
          >
            {m}
          </button>
        ))}
      </div>

      {mode === 'custom' && (
        <div className="grid grid-cols-2 gap-2">
          <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="min-h-[44px] px-2 rounded-xl border text-xs tabular-nums" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="min-h-[44px] px-2 rounded-xl border text-xs tabular-nums" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        </div>
      )}

      {/* Gap cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border p-3.5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <span className="text-xs" style={{ color: 'var(--muted)' }}>Average gap</span>
          <div className="font-display text-xl font-bold tabular-nums mt-0.5">{formatDurationMin(avgGap)}</div>
        </div>
        <div className="rounded-2xl border p-3.5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <span className="text-xs" style={{ color: 'var(--muted)' }}>Longest gap</span>
          <div className="font-display text-xl font-bold tabular-nums mt-0.5">{formatDurationMin(maxGap)}</div>
        </div>
        <div className="rounded-2xl border p-3.5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <span className="text-xs" style={{ color: 'var(--muted)' }}>Over {store.settings.targetH}h target</span>
          <div className="font-display text-xl font-bold tabular-nums mt-0.5">{overTarget}</div>
        </div>
        <div className="rounded-2xl border p-3.5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <span className="text-xs" style={{ color: 'var(--muted)' }}>Night (10 PM–6 AM)</span>
          <div className="font-display text-xl font-bold tabular-nums mt-0.5">{nightCount}</div>
        </div>
      </div>

      {/* Per-day scheduled slots strip */}
      <section className="rounded-2xl border p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold">Scheduled slots per day</h2>
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {dayList.slice().reverse().map((day) => (
            <div key={day.date} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b" style={{ borderColor: 'var(--border)' }}>
              <span className="tabular-nums font-medium w-14 shrink-0">{formatDateShort(day.date)}</span>
              {!day.hasAnyEntry ? (
                <span style={{ color: 'var(--muted)' }}>No entry</span>
              ) : (
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  {store.settings.routine.map((rTime, idx) => {
                    const hit = day.events.find((e) => e.cls === 'routine' && e.slot === idx);
                    return (
                      <span
                        key={rTime + idx}
                        className="px-2 py-0.5 rounded-md border tabular-nums text-[11px]"
                        style={{
                          borderColor: hit ? 'var(--urine)' : 'var(--border)',
                          backgroundColor: hit ? 'var(--urine-soft)' : 'transparent',
                          color: hit ? 'var(--urine)' : 'var(--muted)',
                        }}
                      >
                        {hit ? '✓ ' : ''}{formatTime12(rTime).replace(':00 ', '')}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Doctor summary</h2>
          <button
            type="button"
            onClick={async () => {
              const ok = await safeCopyText(summary);
              if (ok) {
                setCopied(true);
                onToast('Bladder summary copied');
                setTimeout(() => setCopied(false), 2000);
              }
            }}
            className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
            style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <pre className="text-xs whitespace-pre-wrap font-sans p-3 rounded-xl border" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
          {summary}
        </pre>
      </section>
    </div>
  );
}

export function PatternsView({ store, onBack }: { store: LifeCareStore; onBack: () => void }) {
  const caths = getSortedCatheterisations(store);
  const leaks = rows(store, 'leak');
  const loggedDates = getAllLoggedDates(store);
  const targetMin = (store.settings.targetH || 4) * 60;

  // Leaks vs previous cath gap
  let leakAfterLongGap = 0;
  let leakWithinTarget = 0;
  let leakNoPrior = 0;
  for (const l of leaks) {
    const info = getLeakTimeSincePrevCath(l.when, caths);
    if (info.minutes === null) leakNoPrior += 1;
    else if (info.minutes > targetMin) leakAfterLongGap += 1;
    else leakWithinTarget += 1;
  }

  // Leaks on days with bowel entry same/previous day vs 2+ days without bowel
  const bowelDates = rows(store, 'bowel').map((b) => b.when.slice(0, 10)).sort();
  let leakWithRecentBowel = 0;
  let leakAfter2PlusNoBowel = 0;
  for (const l of leaks) {
    const ld = l.when.slice(0, 10);
    const lm = parseWhenToMinutes(`${ld}T00:00`) || 0;
    const prevB = bowelDates.filter((bd) => bd <= ld).pop();
    if (!prevB) {
      leakAfter2PlusNoBowel += 1;
    } else {
      const bm = parseWhenToMinutes(`${prevB}T00:00`) || 0;
      if ((lm - bm) / 1440 >= 2) leakAfter2PlusNoBowel += 1;
      else leakWithRecentBowel += 1;
    }
  }

  // Leaks vs water goal on logged days
  const daysWithGoal = loggedDates.filter((d) => {
    const s = getDayStats(store, d, caths);
    return s.drinks.count > 0 && s.drinks.totalMl >= store.settings.waterGoal;
  });
  const daysBelowGoal = loggedDates.filter((d) => {
    const s = getDayStats(store, d, caths);
    return s.drinks.count > 0 && s.drinks.totalMl < store.settings.waterGoal;
  });
  const leaksOnGoalDays = daysWithGoal.reduce((a, d) => a + getDayStats(store, d, caths).leaks.length, 0);
  const leaksOnLowFluidDays = daysBelowGoal.reduce((a, d) => a + getDayStats(store, d, caths).leaks.length, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="min-h-[44px] px-3 rounded-xl border flex items-center gap-1.5 text-sm font-medium" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <h1 className="font-display text-lg font-bold">Patterns</h1>
        <div className="w-16" />
      </div>

      <DisclaimerBanner />

      <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
          These numbers show associations seen together in your recorded diary — never causes. Unlogged days are left out and never counted as zero.
        </p>
      </div>

      {leaks.length === 0 && loggedDates.length === 0 ? (
        <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <p className="text-sm font-medium">No entry recorded yet</p>
          <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
            Once you log catheterisations, fluids, bowels, and leaks, associations will appear here.
          </p>
        </div>
      ) : (
        <>
          <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <h2 className="text-sm font-semibold">Leaks &amp; time since catheterisation</h2>
            <div className="text-xs space-y-1 tabular-nums">
              <p>Seen more than {store.settings.targetH}h after last catheterisation: <strong>{leakAfterLongGap}</strong></p>
              <p>Seen within {store.settings.targetH}h of last catheterisation: <strong>{leakWithinTarget}</strong></p>
              {leakNoPrior > 0 && <p>No earlier catheterisation recorded: <strong>{leakNoPrior}</strong></p>}
            </div>
          </section>

          <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <h2 className="text-sm font-semibold">Leaks &amp; bowel timing</h2>
            <div className="text-xs space-y-1 tabular-nums">
              <p>Leaks on days with a bowel entry within 0–1 day: <strong>{leakWithRecentBowel}</strong></p>
              <p>Leaks when 2+ days since last bowel entry (or none recorded): <strong>{leakAfter2PlusNoBowel}</strong></p>
            </div>
          </section>

          <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <h2 className="text-sm font-semibold">Leaks &amp; fluid intake</h2>
            <div className="text-xs space-y-1 tabular-nums">
              <p>Days meeting {store.settings.waterGoal} ml goal ({daysWithGoal.length} days): <strong>{leaksOnGoalDays} leaks</strong></p>
              <p>Days below {store.settings.waterGoal} ml goal ({daysBelowGoal.length} days): <strong>{leaksOnLowFluidDays} leaks</strong></p>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export function DiaryHistoryView({
  store,
  onBack,
  onEdit,
}: {
  store: LifeCareStore;
  onBack: () => void;
  onEdit: (kind: EntryKind, id?: string, date?: string) => void;
}) {
  const logged = getAllLoggedDates(store).slice().reverse();
  const caths = getSortedCatheterisations(store);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="min-h-[44px] px-3 rounded-xl border flex items-center gap-1.5 text-sm font-medium" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <h1 className="font-display text-lg font-bold">Diary History</h1>
        <div className="w-16" />
      </div>

      <DisclaimerBanner compact />

      {logged.length === 0 ? (
        <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <p className="text-sm">No entries recorded yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {logged.slice(0, 45).map((d) => {
            const s = getDayStats(store, d, caths);
            return (
              <section key={d} className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold tabular-nums">{formatDateShort(d)}</h2>
                  <span className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                    {s.count} caths · {s.totalMl} ml · {s.drinks.totalMl} ml fluids
                  </span>
                </div>
                <div className="space-y-1 text-xs">
                  {s.events.map((ev) => (
                    <div key={ev.id} className="flex items-center justify-between gap-2">
                      <span className="tabular-nums">
                        <strong style={{ color: 'var(--urine)' }}>Cath</strong> {formatTime12(ev.when)} · {typeof ev.ml === 'number' ? `${ev.ml} ml` : 'No ml'}
                      </span>
                      <button type="button" onClick={() => onEdit('urine', ev.id, d)} aria-label="Edit entry" className="min-h-[36px] min-w-[36px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {s.leaks.map((l) => (
                    <div key={l.id} className="flex items-center justify-between gap-2">
                      <span className="tabular-nums">
                        <strong style={{ color: 'var(--leak)' }}>Leak</strong> {formatTime12(l.when)} · {l.level}
                      </span>
                      <button type="button" onClick={() => onEdit('leak', l.id, d)} aria-label="Edit leak" className="min-h-[36px] min-w-[36px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {s.checkin && (
                    <div className="flex items-center justify-between gap-2">
                      <span>
                        <strong>Check-in</strong> {s.tempNum !== null ? `${s.tempNum} °C` : ''} {s.fever ? '· Fever day' : ''}
                      </span>
                      <button type="button" onClick={() => onEdit('checkin', s.checkin?.id, d)} aria-label="Edit check-in" className="min-h-[36px] min-w-[36px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
