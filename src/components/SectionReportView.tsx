import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import type { LifeCareStore, MyMedRow, TableName } from '../lib/types';
import { uid } from '../lib/store';
import {
  addDays,
  enumerateDates,
  formatDateShort,
  formatDurationMin,
  formatTime12,
  getAllLoggedDates,
  getDayStats,
  getSortedCatheterisations,
  nowInKolkata,
} from '../lib/calculations';
import { DisclaimerBanner, SheetModal } from './UiPrimitives';
import type { EntryKind } from './EntryForms';

export type SectionType = 'water' | 'urine' | 'medicine' | 'leak' | 'bowel';
type RangeMode = 'day' | 'week' | 'month' | 'custom';

interface SectionReportViewProps {
  section: SectionType;
  store: LifeCareStore;
  selectedDate: string;
  onBack: () => void;
  onEdit: (kind: EntryKind, id?: string) => void;
  onDelete: (table: TableName, id: string, label: string) => void;
  onSaveMed: (med: MyMedRow) => void;
  onDeleteMed: (id: string) => void;
  onToast: (msg: string) => void;
}

export function safeCopyText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function SectionReportView({
  section,
  store,
  selectedDate,
  onBack,
  onEdit,
  onDelete,
  onSaveMed,
  onDeleteMed,
  onToast,
}: SectionReportViewProps) {
  const [rangeMode, setRangeMode] = useState<RangeMode>('week');
  const [customStart, setCustomStart] = useState(addDays(selectedDate, -6));
  const [customEnd, setCustomEnd] = useState(selectedDate);
  const [copied, setCopied] = useState(false);
  const [medModalOpen, setMedModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<MyMedRow | null>(null);

  const meta: Record<SectionType, { title: string; color: string; table: TableName; kind: EntryKind }> = {
    water: { title: 'Water & Fluids', color: 'var(--water)', table: 'water', kind: 'water' },
    urine: { title: 'Urine & Catheterisations', color: 'var(--urine)', table: 'urine', kind: 'urine' },
    medicine: { title: 'Medicines & Doses', color: 'var(--dose)', table: 'dose', kind: 'dose' },
    leak: { title: 'Urine Leaks', color: 'var(--leak)', table: 'leak', kind: 'leak' },
    bowel: { title: 'Bowel Movements', color: 'var(--bowel)', table: 'bowel', kind: 'bowel' },
  };
  const info = meta[section];

  let startDate = selectedDate;
  let endDate = selectedDate;
  if (rangeMode === 'week') {
    startDate = addDays(selectedDate, -6);
    endDate = selectedDate;
  } else if (rangeMode === 'month') {
    startDate = `${selectedDate.slice(0, 7)}-01`;
    endDate = selectedDate;
  } else if (rangeMode === 'custom') {
    startDate = customStart <= customEnd ? customStart : customEnd;
    endDate = customStart <= customEnd ? customEnd : customStart;
  }

  const datesInRange = enumerateDates(startDate, endDate);
  const caths = getSortedCatheterisations(store);
  const allLoggedSet = new Set(getAllLoggedDates(store));
  const dayStatsList = datesInRange.map((d) => getDayStats(store, d, caths));
  const daysWithAnyDiary = dayStatsList.filter((d) => allLoggedSet.has(d.date));
  const missingDays = dayStatsList.filter((d) => !allLoggedSet.has(d.date)).map((d) => d.date);

  // Build entries & stats for this section
  const urineEntries = dayStatsList.flatMap((d) => d.events).slice().reverse();
  const waterEntries = dayStatsList.flatMap((d) => d.drinks.rows).slice().reverse();
  const leakEntries = dayStatsList.flatMap((d) => d.leaks).slice().reverse();
  const doseEntries = dayStatsList.flatMap((d) => d.doses).slice().reverse();
  const bowelEntries = dayStatsList.flatMap((d) => d.bowels).slice().reverse();

  let primaryTotal = 'No entry';
  let secondaryAvg = 'Not recorded';
  let doctorSummary = '';
  const gapLine =
    missingDays.length > 0
      ? `Days with no entry (unknown, not zero): ${missingDays.map(formatDateShort).join(', ')}.`
      : 'All days in this range have diary entries.';

  if (section === 'urine') {
    const totalMl = urineEntries.reduce((a, e) => a + (typeof e.ml === 'number' ? e.ml : 0), 0);
    const daysWithUrine = dayStatsList.filter((d) => d.count > 0).length;
    const allGaps = urineEntries.map((e) => e.gapMin).filter((g): g is number => g !== null);
    const avgGap = allGaps.length > 0 ? Math.round(allGaps.reduce((a, b) => a + b, 0) / allGaps.length) : null;
    primaryTotal = urineEntries.length > 0 ? `${urineEntries.length} caths · ${totalMl} ml` : 'No entry';
    secondaryAvg =
      daysWithUrine > 0
        ? `Avg ${Math.round(totalMl / daysWithUrine)} ml/logged day · Avg gap ${formatDurationMin(avgGap)}`
        : 'Not recorded';
    doctorSummary = [
      `LifeCare Urine Summary (${formatDateShort(startDate)} to ${formatDateShort(endDate)})`,
      `Personal diary only, not medical advice.`,
      `Catheterisations recorded: ${urineEntries.length} across ${daysWithUrine} logged days.`,
      `Total urine drained: ${totalMl} ml (${daysWithUrine > 0 ? `avg ${Math.round(totalMl / daysWithUrine)} ml/logged day` : 'No entry'}).`,
      `Average gap: ${formatDurationMin(avgGap)}. Over ${store.settings.targetH}h target: ${urineEntries.filter((e) => e.overTarget).length}.`,
      gapLine,
    ].join('\n');
  } else if (section === 'water') {
    const totalMl = waterEntries.reduce((a, w) => a + w.ml, 0);
    const daysWithWater = dayStatsList.filter((d) => d.drinks.count > 0).length;
    primaryTotal = waterEntries.length > 0 ? `${totalMl} ml (${waterEntries.length} drinks)` : 'No entry';
    secondaryAvg = daysWithWater > 0 ? `Avg ${Math.round(totalMl / daysWithWater)} ml/logged day` : 'Not recorded';
    doctorSummary = [
      `LifeCare Fluids Summary (${formatDateShort(startDate)} to ${formatDateShort(endDate)})`,
      `Personal diary only, not medical advice.`,
      `Total fluids recorded: ${totalMl} ml across ${daysWithWater} logged days (Goal: ${store.settings.waterGoal} ml/day).`,
      daysWithWater > 0 ? `Average per logged day: ${Math.round(totalMl / daysWithWater)} ml.` : 'Average: Not recorded.',
      gapLine,
    ].join('\n');
  } else if (section === 'leak') {
    primaryTotal = leakEntries.length > 0 ? `${leakEntries.length} leaks` : daysWithAnyDiary.length > 0 ? '0 on logged days' : 'No entry';
    const withPrev = leakEntries.filter((l) => l.sincePrevMin !== null);
    const avgSince = withPrev.length > 0 ? Math.round(withPrev.reduce((a, l) => a + (l.sincePrevMin || 0), 0) / withPrev.length) : null;
    secondaryAvg = avgSince !== null ? `Avg ${formatDurationMin(avgSince)} after prev cath` : 'Not recorded';
    doctorSummary = [
      `LifeCare Leak Summary (${formatDateShort(startDate)} to ${formatDateShort(endDate)})`,
      `Personal diary only, not medical advice.`,
      `Leaks recorded: ${leakEntries.length} (${daysWithAnyDiary.length} days with diary entries).`,
      ...leakEntries.slice(0, 12).map((l) => `- ${formatDateShort(l.when.slice(0, 10))} ${formatTime12(l.when)}: ${l.level}${l.sincePrevMin !== null ? ` (${formatDurationMin(l.sincePrevMin)} after ${formatTime12(l.prevCathWhen || '')})` : ''}`),
      gapLine,
    ].join('\n');
  } else if (section === 'medicine') {
    const daysWithDose = dayStatsList.filter((d) => d.doses.length > 0).length;
    primaryTotal = doseEntries.length > 0 ? `${doseEntries.length} doses` : 'No entry';
    secondaryAvg = daysWithDose > 0 ? `${daysWithDose} days with a dose` : 'Not recorded';
    doctorSummary = [
      `LifeCare Medicine Summary (${formatDateShort(startDate)} to ${formatDateShort(endDate)})`,
      `Personal diary only, not medical advice.`,
      `Doses recorded: ${doseEntries.length} across ${daysWithDose} days.`,
      gapLine,
    ].join('\n');
  } else {
    const daysWithBowel = dayStatsList.filter((d) => d.bowels.length > 0).length;
    primaryTotal = bowelEntries.length > 0 ? `${bowelEntries.length} entries` : 'No entry';
    secondaryAvg = daysWithBowel > 0 ? `${daysWithBowel} days with bowel entry` : 'Not recorded';
    doctorSummary = [
      `LifeCare Bowel Summary (${formatDateShort(startDate)} to ${formatDateShort(endDate)})`,
      `Personal diary only, not medical advice.`,
      `Bowel entries recorded: ${bowelEntries.length} across ${daysWithBowel} days.`,
      gapLine,
    ].join('\n');
  }

  const handleCopy = async () => {
    const ok = await safeCopyText(doctorSummary);
    if (ok) {
      setCopied(true);
      onToast('Doctor summary copied');
      setTimeout(() => setCopied(false), 2000);
    } else {
      onToast('Copy failed — please select and copy the text manually.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3 rounded-xl border flex items-center gap-1.5 text-sm font-medium"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <h1 className="font-display text-lg font-bold truncate" style={{ color: info.color }}>
          {info.title}
        </h1>
        <button
          type="button"
          onClick={() => onEdit(info.kind)}
          className="min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <Plus className="w-4 h-4" />
          Add
        </button>
      </div>

      <DisclaimerBanner compact />

      {/* Range switch */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl border" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        {(['day', 'week', 'month', 'custom'] as RangeMode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setRangeMode(mode)}
            className="min-h-[40px] rounded-lg text-xs font-semibold capitalize transition-colors"
            style={{
              backgroundColor: rangeMode === mode ? 'var(--accent)' : 'transparent',
              color: rangeMode === mode ? 'var(--accent-fg)' : 'var(--muted)',
            }}
          >
            {mode}
          </button>
        ))}
      </div>

      {rangeMode === 'custom' && (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>From</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="w-full min-h-[44px] px-2.5 rounded-xl border text-xs tabular-nums"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>To</label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="w-full min-h-[44px] px-2.5 rounded-xl border text-xs tabular-nums"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>
        </div>
      )}

      {/* Totals & Averages */}
      <section className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <div className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
          {formatDateShort(startDate)} – {formatDateShort(endDate)}
        </div>
        <div className="font-display text-2xl font-bold tabular-nums mt-1">{primaryTotal}</div>
        <div className="text-xs mt-1 tabular-nums" style={{ color: 'var(--muted)' }}>
          {secondaryAvg}
        </div>
      </section>

      {/* My Meds management on medicine section */}
      {section === 'medicine' && (
        <section className="rounded-2xl border p-4 space-y-2.5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Saved medicines</h2>
            <button
              type="button"
              onClick={() => {
                setEditingMed(null);
                setMedModalOpen(true);
              }}
              className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold"
              style={{ borderColor: 'var(--border)', color: 'var(--dose)' }}
            >
              + Add medicine
            </button>
          </div>
          {store.data.me.mymeds.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              No saved medicines yet. Save your regular medicines for quick dose logging.
            </p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {store.data.me.mymeds.map((m) => (
                <div key={m.id} className="py-2 flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
                  <div>
                    <div className="text-sm font-semibold">{m.name}</div>
                    <div className="text-xs" style={{ color: 'var(--muted)' }}>
                      {[m.dose, m.stock !== '' && m.stock !== undefined ? `Stock: ${m.stock}` : '', m.from].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMed(m);
                        setMedModalOpen(true);
                      }}
                      aria-label={`Edit ${m.name}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center"
                      style={{ color: 'var(--muted)' }}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMed(m.id)}
                      aria-label={`Delete ${m.name}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center"
                      style={{ color: 'var(--muted)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Doctor summary */}
      <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Doctor summary</h2>
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
            style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <pre
          className="text-xs whitespace-pre-wrap font-sans leading-relaxed p-3 rounded-xl border"
          style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          {doctorSummary}
        </pre>
      </section>

      {/* Gap table */}
      <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold">Days with no entry ({missingDays.length})</h2>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          Days with no entry are unknown — never zero and never leak-free.
        </p>
        {missingDays.length === 0 ? (
          <p className="text-xs font-medium" style={{ color: 'var(--dose)' }}>
            Every day in this range has at least one entry.
          </p>
        ) : (
          <div className="divide-y max-h-48 overflow-y-auto" style={{ borderColor: 'var(--border)' }}>
            {missingDays.map((d) => (
              <div key={d} className="py-1.5 flex items-center justify-between text-xs tabular-nums" style={{ borderColor: 'var(--border)' }}>
                <span>{formatDateShort(d)}</span>
                <span style={{ color: 'var(--muted)' }}>No entry (unknown)</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Entries list with edit pencils */}
      <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold">Entries</h2>
        {section === 'urine' && (
          urineEntries.length === 0 ? <p className="text-xs" style={{ color: 'var(--muted)' }}>No entry in this range.</p> :
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {urineEntries.map((ev) => (
              <div key={ev.id} className="py-2.5 flex items-start justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
                <div>
                  <div className="text-sm font-semibold tabular-nums">
                    {formatDateShort(ev.when.slice(0, 10))} · {formatTime12(ev.when)} · {typeof ev.ml === 'number' ? `${ev.ml} ml` : 'No ml'}
                  </div>
                  <div className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                    {ev.cls === 'routine' ? 'Scheduled' : ev.cls === 'extra' ? 'Extra' : 'Unclassified'}
                    {ev.gapMin !== null ? ` · Gap ${formatDurationMin(ev.gapMin)}${ev.overnight ? ' (overnight)' : ''}` : ''}
                    {ev.delay ? ` · ${ev.delay}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={() => onEdit('urine', ev.id)} aria-label={`Edit catheterisation ${ev.id}`} className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => onDelete('urine', ev.id, 'Catheterisation deleted')} aria-label={`Delete catheterisation ${ev.id}`} className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {section === 'water' && (
          waterEntries.length === 0 ? <p className="text-xs" style={{ color: 'var(--muted)' }}>No entry in this range.</p> :
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {waterEntries.map((w) => (
              <div key={w.id} className="py-2 flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
                <div className="text-sm tabular-nums">
                  {formatDateShort(w.when.slice(0, 10))} · {formatTime12(w.when)} · {w.ml} ml ({w.kind})
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => onEdit('water', w.id)} aria-label="Edit drink" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}><Pencil className="w-4 h-4" /></button>
                  <button type="button" onClick={() => onDelete('water', w.id, 'Drink deleted')} aria-label="Delete drink" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        )}

        {section === 'leak' && (
          leakEntries.length === 0 ? <p className="text-xs" style={{ color: 'var(--muted)' }}>No entry in this range.</p> :
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {leakEntries.map((l) => (
              <div key={l.id} className="py-2 flex items-start justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
                <div>
                  <div className="text-sm font-semibold tabular-nums">
                    {formatDateShort(l.when.slice(0, 10))} · {formatTime12(l.when)} · {l.level}
                  </div>
                  <div className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                    {l.sincePrevMin !== null && l.prevCathWhen
                      ? `${formatDurationMin(l.sincePrevMin)} after ${formatTime12(l.prevCathWhen)}`
                      : 'No prior catheterisation'}
                    {l.trigger ? ` · ${l.trigger}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => onEdit('leak', l.id)} aria-label="Edit leak" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}><Pencil className="w-4 h-4" /></button>
                  <button type="button" onClick={() => onDelete('leak', l.id, 'Leak deleted')} aria-label="Delete leak" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        )}

        {section === 'medicine' && (
          doseEntries.length === 0 ? <p className="text-xs" style={{ color: 'var(--muted)' }}>No entry in this range.</p> :
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {doseEntries.map((d) => (
              <div key={d.id} className="py-2 flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
                <div className="text-sm tabular-nums">
                  {formatDateShort(d.when.slice(0, 10))} · {formatTime12(d.when)} · {d.name}{d.dose ? ` (${d.dose})` : ''}
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => onEdit('dose', d.id)} aria-label="Edit dose" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}><Pencil className="w-4 h-4" /></button>
                  <button type="button" onClick={() => onDelete('dose', d.id, 'Dose deleted')} aria-label="Delete dose" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        )}

        {section === 'bowel' && (
          bowelEntries.length === 0 ? <p className="text-xs" style={{ color: 'var(--muted)' }}>No entry in this range.</p> :
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {bowelEntries.map((b) => (
              <div key={b.id} className="py-2 flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
                <div className="text-sm tabular-nums">
                  {formatDateShort(b.when.slice(0, 10))} · {formatTime12(b.when)} · {[b.type, b.amt, b.how].filter(Boolean).join(' · ')}
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => onEdit('bowel', b.id)} aria-label="Edit bowel" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}><Pencil className="w-4 h-4" /></button>
                  <button type="button" onClick={() => onDelete('bowel', b.id, 'Bowel entry deleted')} aria-label="Delete bowel" className="min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ color: 'var(--muted)' }}><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <MyMedModal
        open={medModalOpen}
        existing={editingMed}
        onClose={() => setMedModalOpen(false)}
        onSave={(med) => {
          onSaveMed(med);
          setMedModalOpen(false);
        }}
      />
    </div>
  );
}

function MyMedModal({
  open,
  existing,
  onClose,
  onSave,
}: {
  open: boolean;
  existing: MyMedRow | null;
  onClose: () => void;
  onSave: (m: MyMedRow) => void;
}) {
  const [name, setName] = useState(existing?.name || '');
  const [dose, setDose] = useState(existing?.dose || '1 tablet');
  const [stock, setStock] = useState(existing?.stock !== undefined && existing?.stock !== '' ? String(existing.stock) : '');
  const [from, setFrom] = useState(existing?.from || '');
  const [note, setNote] = useState(existing?.note || '');

  React.useEffect(() => {
    setName(existing?.name || '');
    setDose(existing?.dose || '1 tablet');
    setStock(existing?.stock !== undefined && existing?.stock !== '' ? String(existing.stock) : '');
    setFrom(existing?.from || '');
    setNote(existing?.note || '');
  }, [existing, open]);

  if (!open) return null;

  return (
    <SheetModal open={open} title={existing ? 'Edit medicine' : 'Add medicine'} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onSave({
            id: existing?.id || uid(),
            created: existing?.created || new Date().toISOString(),
            name: name.trim(),
            dose: dose.trim(),
            stock: stock.trim() === '' ? '' : Number(stock),
            from: from.trim(),
            note: note.trim(),
            times: existing?.times || [],
            taken: existing?.taken || [nowInKolkata().date],
          });
        }}
        className="space-y-3"
      >
        <div>
          <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Medicine name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Dose</label>
            <input
              type="text"
              value={dose}
              onChange={(e) => setDose(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
              style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Stock left</label>
            <input
              type="number"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums"
              style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Prescribed by / From</label>
          <input
            type="text"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: 'var(--muted)' }}>Note</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </div>
        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onClose} className="flex-1 min-h-[46px] rounded-xl border text-sm">Cancel</button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl text-sm font-semibold" style={{ backgroundColor: 'var(--dose)', color: '#0c1315' }}>
            Save medicine
          </button>
        </div>
      </form>
    </SheetModal>
  );
}
