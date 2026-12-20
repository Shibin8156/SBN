import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, Download, MessageSquare, Send } from 'lucide-react';
import type { LifeCareStore } from '../lib/types';
import {
  addDays,
  enumerateDates,
  formatDateShort,
  formatDurationMin,
  formatTime12,
  getAllLoggedDates,
  getDayStats,
  getSortedCatheterisations,
  getTimeOfDayBucket,
  nowInKolkata,
} from '../lib/calculations';
import { DisclaimerBanner } from './UiPrimitives';
import { safeCopyText } from './SectionReportView';

type PeriodChip = '7' | '14' | '30' | 'all';

const PRESET_QUESTIONS = [
  'What times do my leaks happen most?',
  'How do my catheterisation gaps look?',
  'What was recorded on my fever days?',
  'What key numbers should I share with my doctor?',
];

export function InsightsView({
  store,
  onBack,
  onToast,
  onOpenDiaryChat,
}: {
  store: LifeCareStore;
  onBack: () => void;
  onToast: (msg: string) => void;
  onOpenDiaryChat?: () => void;
}) {
  const [period, setPeriod] = useState<PeriodChip>('14');
  const [question, setQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState('');
  const [aiError, setAiError] = useState('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [copied, setCopied] = useState(false);

  const today = nowInKolkata().date;
  const allLogged = getAllLoggedDates(store);
  const startDate =
    period === 'all'
      ? allLogged[0] || today
      : addDays(today, -(Number(period) - 1));
  const endDate = allLogged.length > 0 && allLogged[allLogged.length - 1] > today
    ? allLogged[allLogged.length - 1]
    : today;

  const dates = enumerateDates(startDate, endDate);
  const caths = getSortedCatheterisations(store);
  const dayList = dates.map((d) => getDayStats(store, d, caths));
  const loggedDays = dayList.filter((d) => d.hasAnyEntry);
  const missingDays = dayList.filter((d) => !d.hasAnyEntry).map((d) => d.date);

  const totalCaths = loggedDays.reduce((a, d) => a + d.count, 0);
  const totalUrine = loggedDays.reduce((a, d) => a + d.totalMl, 0);
  const totalFluids = loggedDays.reduce((a, d) => a + d.drinks.totalMl, 0);
  const totalLeaks = loggedDays.reduce((a, d) => a + d.leaks.length, 0);
  const allGaps = loggedDays.flatMap((d) => d.gaps);
  const avgGap = allGaps.length > 0 ? Math.round(allGaps.reduce((a, b) => a + b, 0) / allGaps.length) : null;
  const overTargetGaps = loggedDays.reduce((a, d) => a + d.overTargetCount, 0);
  const feverDays = loggedDays.filter((d) => d.fever);

  // Chart data
  const chartDays = loggedDays.slice(-14);
  const maxFluidUrine = Math.max(
    store.settings.waterGoal || 2000,
    ...chartDays.map((d) => Math.max(d.drinks.totalMl, d.totalMl)),
    1
  );
  const targetMin = (store.settings.targetH || 4) * 60;
  const maxGapChart = Math.max(targetMin + 60, ...chartDays.map((d) => d.longestGap || 0), 300);

  // Leaks by hour (24 bins)
  const leaksByHour = new Array(24).fill(0) as number[];
  for (const d of loggedDays) {
    for (const l of d.leaks) {
      const h = Number(l.when.slice(11, 13));
      if (h >= 0 && h < 24) leaksByHour[h] += 1;
    }
  }
  const maxLeakHour = Math.max(1, ...leaksByHour);

  // Average volume by time of day
  const todBuckets: Record<'Morning' | 'Afternoon' | 'Evening' | 'Night', number[]> = {
    Morning: [],
    Afternoon: [],
    Evening: [],
    Night: [],
  };
  for (const d of loggedDays) {
    for (const ev of d.events) {
      if (typeof ev.ml === 'number') {
        todBuckets[getTimeOfDayBucket(ev.when)].push(ev.ml);
      }
    }
  }
  const todAverages = (['Morning', 'Afternoon', 'Evening', 'Night'] as const).map((label) => {
    const arr = todBuckets[label];
    return {
      label,
      avg: arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0,
      count: arr.length,
    };
  });
  const maxTodAvg = Math.max(1, ...todAverages.map((t) => t.avg));
  const maxDoseDay = Math.max(store.settings.dosesPerDay || 2, ...chartDays.map((d) => d.doses.length), 1);

  const shareText = [
    `LifeCare Insights (${formatDateShort(startDate)} to ${formatDateShort(endDate)})`,
    `Personal diary only, not medical advice. Days with no entry are unknown, never zero.`,
    `Days with entries: ${loggedDays.length} of ${dates.length}.`,
    `Catheterisations: ${totalCaths} (${totalUrine} ml total).`,
    `Fluids recorded: ${totalFluids} ml total.`,
    `Leaks recorded: ${totalLeaks}.`,
    `Average gap: ${formatDurationMin(avgGap)} (over ${store.settings.targetH}h target: ${overTargetGaps}).`,
    `Fever days recorded: ${feverDays.length}.`,
    missingDays.length > 0 ? `Days with no entry (unknown): ${missingDays.map(formatDateShort).join(', ')}.` : 'All days logged.',
  ].join('\n');

  const askAi = async (promptQ: string) => {
    const q = promptQ.trim();
    if (!q) return;
    setQuestion(q);
    setLoadingAi(true);
    setAiError('');
    setAiAnswer('');
    try {
      const compactDays = loggedDays.slice(-30).map((d) => ({
        date: formatDateShort(d.date),
        caths: d.events.map((e) => `${formatTime12(e.when)} ${e.ml || '?'}ml${e.gapMin ? ` (gap ${e.gapMin}m)` : ''}`),
        fluidsMl: d.drinks.totalMl,
        leaks: d.leaks.map((l) => `${formatTime12(l.when)} ${l.level}${l.sincePrevMin !== null ? ` (${l.sincePrevMin}m after cath)` : ''}`),
        bowels: d.bowels.length,
        doses: d.doses.length,
        checkin: d.checkin ? { temp: d.checkin.temp, tags: d.checkin.tags, spasm: d.checkin.spasm } : null,
      }));
      const res = await fetch('/api/ai/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          diarySummary: JSON.stringify({
            period: `${formatDateShort(startDate)} to ${formatDateShort(endDate)}`,
            targetGapHours: store.settings.targetH,
            waterGoalMl: store.settings.waterGoal,
            daysWithNoEntry: missingDays.map(formatDateShort),
            loggedDays: compactDays,
          }),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data?.error || 'Could not reach AI assistant.');
      } else {
        setAiAnswer(data.answer || '');
      }
    } catch {
      setAiError('Network error while contacting AI assistant.');
    } finally {
      setLoadingAi(false);
    }
  };

  const downloadHtmlReport = () => {
    const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>LifeCare Summary</title>
<style>body{font-family:system-ui,sans-serif;max-width:680px;margin:24px auto;padding:0 16px;color:#10191c;line-height:1.5}
.box{border:1px solid #d5dde0;border-radius:12px;padding:16px;margin:12px 0;background:#f8fafb}</style></head>
<body>
<h1>LifeCare Diary Summary</h1>
<p><strong>Period:</strong> ${formatDateShort(startDate)} to ${formatDateShort(endDate)}</p>
<div class="box"><strong>Notice:</strong> Personal diary only — not medical advice. Days with no entry are unknown, never zero and never leak-free.</div>
<div class="box"><pre style="white-space:pre-wrap;font-family:inherit">${shareText.replace(/</g, '&lt;')}</pre></div>
</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LifeCare-summary-${startDate}-to-${endDate}.html`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('HTML summary downloaded');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="min-h-[44px] px-3 rounded-xl border flex items-center gap-1.5 text-sm font-medium" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <h1 className="font-display text-lg font-bold">Insights</h1>
        <div className="w-16" />
      </div>

      <DisclaimerBanner compact />

      {/* Period chips */}
      <div className="grid grid-cols-4 gap-1.5">
        {([
          { id: '7', label: '7 days' },
          { id: '14', label: '14 days' },
          { id: '30', label: '30 days' },
          { id: 'all', label: 'All' },
        ] as const).map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPeriod(p.id)}
            className="min-h-[42px] rounded-xl border text-xs font-semibold"
            style={{
              backgroundColor: period === p.id ? 'var(--accent)' : 'var(--card)',
              borderColor: period === p.id ? 'var(--accent)' : 'var(--border)',
              color: period === p.id ? 'var(--accent-fg)' : 'var(--text)',
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Findings summary */}
      <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold">Findings ({loggedDays.length} logged days)</h2>
        <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
          <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
            <span style={{ color: 'var(--muted)' }}>Catheterisations</span>
            <div className="font-bold mt-0.5">{loggedDays.length > 0 ? `${totalCaths} · ${totalUrine} ml` : 'No entry'}</div>
          </div>
          <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
            <span style={{ color: 'var(--muted)' }}>Leaks</span>
            <div className="font-bold mt-0.5">{loggedDays.length > 0 ? `${totalLeaks} recorded` : 'No entry'}</div>
          </div>
          <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
            <span style={{ color: 'var(--muted)' }}>Avg gap / Over {store.settings.targetH}h</span>
            <div className="font-bold mt-0.5">{avgGap !== null ? `${formatDurationMin(avgGap)} · ${overTargetGaps}` : 'Not recorded'}</div>
          </div>
          <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--card-elevated)' }}>
            <span style={{ color: 'var(--muted)' }}>Unlogged days</span>
            <div className="font-bold mt-0.5">{missingDays.length} (unknown)</div>
          </div>
        </div>
      </section>

      {/* Five Inline SVG Charts */}
      <section className="space-y-3">
        {/* 1. Fluids in vs Urine out */}
        <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold">1. Fluids in vs Urine out (last {chartDays.length} logged days)</h3>
            <span className="text-[11px]" style={{ color: 'var(--muted)' }}>Blue: Fluids · Amber: Urine</span>
          </div>
          {chartDays.length === 0 ? <p className="text-xs" style={{ color: 'var(--muted)' }}>No entry yet.</p> : (
            <svg viewBox="0 0 320 120" className="w-full h-32">
              {chartDays.map((d, i) => {
                const bw = 300 / Math.max(1, chartDays.length);
                const x = 10 + i * bw;
                const fh = Math.round((d.drinks.totalMl / maxFluidUrine) * 86);
                const uh = Math.round((d.totalMl / maxFluidUrine) * 86);
                const barW = Math.max(3, Math.floor(bw * 0.34));
                return (
                  <g key={d.date}>
                    <rect x={x + 2} y={96 - fh} width={barW} height={fh} rx="2" fill="var(--water)" />
                    <rect x={x + 4 + barW} y={96 - uh} width={barW} height={uh} rx="2" fill="var(--urine)" />
                    {i % Math.max(1, Math.ceil(chartDays.length / 5)) === 0 && (
                      <text x={x + barW} y="112" fontSize="8" textAnchor="middle" fill="var(--muted)">{formatDateShort(d.date)}</text>
                    )}
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {/* 2. Gaps against target */}
        <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-semibold">2. Longest gap per day vs {store.settings.targetH}h target</h3>
            <span className="text-[11px] shrink-0" style={{ color: 'var(--muted)' }}>Red: &gt; {store.settings.targetH}h</span>
          </div>
          {chartDays.length === 0 ? <p className="text-xs" style={{ color: 'var(--muted)' }}>No entry yet.</p> : (
            <svg viewBox="0 0 320 120" className="w-full h-32">
              {(() => {
                const ty = 96 - Math.round((targetMin / maxGapChart) * 86);
                return <line x1="10" y1={ty} x2="310" y2={ty} stroke="var(--accent)" strokeDasharray="3 3" strokeWidth="1" />;
              })()}
              {chartDays.map((d, i) => {
                const bw = 300 / Math.max(1, chartDays.length);
                const x = 10 + i * bw;
                const g = d.longestGap || 0;
                const gh = Math.round((g / maxGapChart) * 86);
                const barW = Math.max(4, Math.floor(bw * 0.5));
                return (
                  <g key={d.date}>
                    <rect x={x + 3} y={96 - gh} width={barW} height={gh} rx="2" fill={g > targetMin ? 'var(--leak)' : 'var(--urine)'} />
                    {i % Math.max(1, Math.ceil(chartDays.length / 5)) === 0 && (
                      <text x={x + barW / 2} y="112" fontSize="8" textAnchor="middle" fill="var(--muted)">{formatDateShort(d.date)}</text>
                    )}
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {/* 3. Leaks by hour */}
        <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <h3 className="text-xs font-semibold mb-2">3. Leaks by hour of day</h3>
          <svg viewBox="0 0 320 110" className="w-full h-28">
            {leaksByHour.map((cnt, h) => {
              const x = 10 + h * 12.5;
              const bh = Math.round((cnt / maxLeakHour) * 76);
              return (
                <g key={h}>
                  <rect x={x} y={88 - bh} width="9" height={bh} rx="2" fill="var(--leak)" opacity={cnt > 0 ? 1 : 0.15} />
                  {h % 6 === 0 && (
                    <text x={x + 4} y="102" fontSize="8" textAnchor="middle" fill="var(--muted)">
                      {h === 0 ? '12a' : h === 12 ? '12p' : h > 12 ? `${h - 12}p` : `${h}a`}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* 4. Volume by time of day */}
        <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <h3 className="text-xs font-semibold mb-2">4. Average catheterisation volume by time of day</h3>
          <svg viewBox="0 0 320 115" className="w-full h-28">
            {todAverages.map((t, i) => {
              const x = 22 + i * 74;
              const bh = Math.round((t.avg / maxTodAvg) * 70);
              return (
                <g key={t.label}>
                  <rect x={x} y={86 - bh} width="46" height={bh} rx="4" fill="var(--urine)" />
                  <text x={x + 23} y={80 - bh} fontSize="9" textAnchor="middle" fill="var(--text)">{t.avg > 0 ? `${t.avg}` : '—'}</text>
                  <text x={x + 23} y="102" fontSize="9" textAnchor="middle" fill="var(--muted)">{t.label}</text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* 5. Doses */}
        <div className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <h3 className="text-xs font-semibold mb-2">5. Medicine doses per logged day</h3>
          {chartDays.length === 0 ? <p className="text-xs" style={{ color: 'var(--muted)' }}>No entry yet.</p> : (
            <svg viewBox="0 0 320 110" className="w-full h-28">
              {chartDays.map((d, i) => {
                const bw = 300 / Math.max(1, chartDays.length);
                const x = 10 + i * bw;
                const bh = Math.round((d.doses.length / maxDoseDay) * 76);
                const barW = Math.max(4, Math.floor(bw * 0.55));
                return (
                  <g key={d.date}>
                    <rect x={x + 3} y={88 - bh} width={barW} height={bh} rx="2" fill="var(--dose)" />
                    {i % Math.max(1, Math.ceil(chartDays.length / 5)) === 0 && (
                      <text x={x + barW / 2} y="102" fontSize="8" textAnchor="middle" fill="var(--muted)">{formatDateShort(d.date)}</text>
                    )}
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </section>

      {/* Ask AI Box */}
      <section className="rounded-2xl border p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Ask AI about your diary</h2>
          {onOpenDiaryChat && (
            <button
              type="button"
              onClick={onOpenDiaryChat}
              className="min-h-[34px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Open in AI Chat
            </button>
          )}
        </div>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          Only your recorded entries for this period are sent. AI can be wrong and this is not a diagnosis or medical advice.
        </p>
        <div className="flex flex-wrap gap-2">
          {PRESET_QUESTIONS.map((pq) => (
            <button
              key={pq}
              type="button"
              onClick={() => askAi(pq)}
              disabled={loadingAi}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs text-left"
              style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              {pq}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            askAi(question);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question about these entries..."
            className="flex-1 min-h-[44px] px-3 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
          <button
            type="submit"
            disabled={loadingAi || !question.trim()}
            aria-label="Send question to AI"
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
        {loadingAi && <p className="text-xs" style={{ color: 'var(--muted)' }}>Reading your recorded entries...</p>}
        {aiError && <p className="text-xs" style={{ color: 'var(--leak)' }}>{aiError}</p>}
        {aiAnswer && (
          <div className="p-3 rounded-xl border text-xs whitespace-pre-wrap leading-relaxed" style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)' }}>
            {aiAnswer}
          </div>
        )}
      </section>

      {/* Report to share */}
      <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold">Report to share</h2>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={async () => {
              const ok = await safeCopyText(shareText);
              if (ok) {
                setCopied(true);
                onToast('Summary copied');
                setTimeout(() => setCopied(false), 2000);
              }
            }}
            className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5"
            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied' : 'Copy summary'}
          </button>
          <button
            type="button"
            onClick={downloadHtmlReport}
            className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5"
            style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
          >
            <Download className="w-4 h-4" />
            Save as HTML
          </button>
        </div>
      </section>
    </div>
  );
}
