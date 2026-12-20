import React, { useState } from 'react';
import { ChevronRight, FileDown } from 'lucide-react';
import type { LifeCareStore } from '../lib/types';
import { formatMonthYear, getLoggedMonths } from '../lib/calculations';
import { buildMonthlyPdf } from '../lib/pdfReport';
import { DisclaimerBanner } from './UiPrimitives';
import type { ScreenRoute } from './HomeView';

export function ReportHubView({
  store,
  onNavigate,
  onToast,
}: {
  store: LifeCareStore;
  onNavigate: (r: ScreenRoute) => void;
  onToast: (msg: string) => void;
}) {
  const months = getLoggedMonths(store);
  const [selectedMonth, setSelectedMonth] = useState(months[0] || '');

  const activeMonth = months.includes(selectedMonth) ? selectedMonth : months[0] || '';

  const handleMakePdf = () => {
    if (!activeMonth) return;
    try {
      const doc = buildMonthlyPdf(store, activeMonth);
      doc.save(`LifeCare-report-${activeMonth}.pdf`);
      onToast(`Saved LifeCare-report-${activeMonth}.pdf`);
    } catch {
      onToast('Could not generate PDF report.');
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display text-xl font-bold">Reports</h1>
      <DisclaimerBanner compact />

      {/* Monthly PDF report card */}
      <section className="rounded-2xl border p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <div>
          <h2 className="text-sm font-semibold">Monthly PDF report for your doctor</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
            Built directly in your browser (A4 PDF). Only months with entries are listed.
          </p>
        </div>

        {months.length === 0 ? (
          <p className="text-xs py-2" style={{ color: 'var(--muted)' }}>
            No months with diary entries yet. Log an entry or import a backup first.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {months.map((ym) => (
                <button
                  key={ym}
                  type="button"
                  onClick={() => setSelectedMonth(ym)}
                  className="min-h-[42px] px-3 rounded-xl border text-xs font-semibold tabular-nums"
                  style={{
                    backgroundColor: activeMonth === ym ? 'var(--accent-soft)' : 'var(--card-elevated)',
                    borderColor: activeMonth === ym ? 'var(--accent)' : 'var(--border)',
                    color: activeMonth === ym ? 'var(--accent)' : 'var(--text)',
                  }}
                >
                  {formatMonthYear(ym)}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleMakePdf}
              className="w-full min-h-[48px] rounded-xl text-sm font-semibold flex items-center justify-center gap-2"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <FileDown className="w-4 h-4" />
              Make PDF report ({formatMonthYear(activeMonth)})
            </button>
          </>
        )}
      </section>

      {/* Bladder & diary reports */}
      <section className="rounded-2xl border divide-y overflow-hidden" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        {[
          { label: 'Bladder reports', sub: 'Daily, weekly, monthly & slot strip', route: 'bladder-reports' as ScreenRoute },
          { label: 'Patterns', sub: 'Leaks alongside gaps, bowel & fluids', route: 'patterns' as ScreenRoute },
          { label: 'Diary history', sub: 'Full chronological timeline', route: 'diary-history' as ScreenRoute },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigate(item.route)}
            className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left"
            style={{ borderColor: 'var(--border)' }}
          >
            <div>
              <div className="text-sm font-semibold">{item.label}</div>
              <div className="text-xs" style={{ color: 'var(--muted)' }}>{item.sub}</div>
            </div>
            <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--muted)' }} />
          </button>
        ))}
      </section>

      {/* Section reports */}
      <section className="rounded-2xl border divide-y overflow-hidden" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        {[
          { label: 'Urine & catheterisations', route: 'section-urine' as ScreenRoute, color: 'var(--urine)' },
          { label: 'Water & fluids', route: 'section-water' as ScreenRoute, color: 'var(--water)' },
          { label: 'Urine leaks', route: 'section-leak' as ScreenRoute, color: 'var(--leak)' },
          { label: 'Medicines', route: 'section-medicine' as ScreenRoute, color: 'var(--dose)' },
          { label: 'Bowel movements', route: 'section-bowel' as ScreenRoute, color: 'var(--bowel)' },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigate(item.route)}
            className="w-full min-h-[48px] px-4 py-2.5 flex items-center justify-between gap-3 text-left"
            style={{ borderColor: 'var(--border)' }}
          >
            <span className="text-sm font-semibold" style={{ color: item.color }}>{item.label}</span>
            <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--muted)' }} />
          </button>
        ))}
      </section>
    </div>
  );
}
