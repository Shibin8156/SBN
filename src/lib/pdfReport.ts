import { jsPDF } from 'jspdf';
import type { LifeCareStore } from './types';
import {
  enumerateDates,
  formatDateShort,
  formatDurationMin,
  formatMonthYear,
  formatTime12,
  getDayStats,
  getSortedCatheterisations,
  getTimeOfDayBucket,
  toPdfSafeText,
} from './calculations';

export function buildMonthlyPdf(store: LifeCareStore, yearMonth: string): jsPDF {
  const [yStr, mStr] = yearMonth.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const startDate = `${yearMonth}-01`;
  const endDate = `${yearMonth}-${String(lastDay).padStart(2, '0')}`;
  const allDates = enumerateDates(startDate, endDate);

  const caths = getSortedCatheterisations(store);
  const allDayStats = allDates.map((d) => getDayStats(store, d, caths));
  const loggedDays = allDayStats.filter((d) => d.hasAnyEntry);
  const missingDays = allDayStats.filter((d) => !d.hasAnyEntry).map((d) => d.date);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const margin = 14;
  const contentW = pageW - margin * 2;
  let curY = 16;

  const ensureSpace = (need: number) => {
    if (curY + need > 278) {
      doc.addPage();
      curY = 16;
    }
  };

  // 1. Title & Period & 8 summary tiles
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(16, 25, 28);
  doc.text(toPdfSafeText(`LifeCare Monthly Diary Report - ${formatMonthYear(yearMonth)}`), margin, curY);
  curY += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(82, 99, 105);
  doc.text(
    toPdfSafeText(
      `Name: ${store.settings.name || 'Patient'} | Days with entries: ${loggedDays.length} of ${allDates.length} | Personal diary only, not medical advice.`
    ),
    margin,
    curY
  );
  curY += 7;

  const totalCaths = loggedDays.reduce((a, d) => a + d.count, 0);
  const totalUrine = loggedDays.reduce((a, d) => a + d.totalMl, 0);
  const totalFluids = loggedDays.reduce((a, d) => a + d.drinks.totalMl, 0);
  const totalLeaks = loggedDays.reduce((a, d) => a + d.leaks.length, 0);
  const allGaps = loggedDays.flatMap((d) => d.gaps);
  const avgGap = allGaps.length > 0 ? Math.round(allGaps.reduce((a, b) => a + b, 0) / allGaps.length) : null;
  const longestGap = allGaps.length > 0 ? Math.max(...allGaps) : null;
  const overTargetGaps = loggedDays.reduce((a, d) => a + d.overTargetCount, 0);
  const feverDays = loggedDays.filter((d) => d.fever).length;

  const tiles = [
    ['Catheterisations', `${totalCaths}`],
    ['Urine drained', `${totalUrine} ml`],
    ['Fluids in', `${totalFluids} ml`],
    ['Leaks', `${totalLeaks}`],
    ['Average gap', formatDurationMin(avgGap)],
    ['Longest gap', formatDurationMin(longestGap)],
    [`Over ${store.settings.targetH}h target`, `${overTargetGaps}`],
    ['Fever days', `${feverDays}`],
  ];

  const tileW = (contentW - 6) / 4;
  const tileH = 14;
  tiles.forEach(([label, val], i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const tx = margin + col * (tileW + 2);
    const ty = curY + row * (tileH + 2);
    doc.setDrawColor(210, 218, 222);
    doc.setFillColor(246, 248, 249);
    doc.roundedRect(tx, ty, tileW, tileH, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(90, 105, 112);
    doc.text(toPdfSafeText(label), tx + 2.5, ty + 4.8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(16, 25, 28);
    doc.text(toPdfSafeText(val), tx + 2.5, ty + 10.8);
  });
  curY += tileH * 2 + 8;

  // 2. Day-by-day table (only days with entries) + unlogged days line
  ensureSpace(22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(16, 25, 28);
  doc.text('Day-by-day summary (logged days only)', margin, curY);
  curY += 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setFillColor(236, 240, 242);
  doc.rect(margin, curY, contentW, 6, 'F');
  doc.text('Date', margin + 2, curY + 4.2);
  doc.text('Caths', margin + 26, curY + 4.2);
  doc.text('Urine ml', margin + 44, curY + 4.2);
  doc.text('Fluids ml', margin + 68, curY + 4.2);
  doc.text('Leaks', margin + 94, curY + 4.2);
  doc.text('Avg / Max gap', margin + 112, curY + 4.2);
  doc.text('Temp / Note', margin + 150, curY + 4.2);
  curY += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  for (const d of loggedDays) {
    ensureSpace(6);
    doc.setDrawColor(230, 234, 236);
    doc.line(margin, curY + 5.2, margin + contentW, curY + 5.2);
    doc.setTextColor(16, 25, 28);
    doc.text(toPdfSafeText(formatDateShort(d.date)), margin + 2, curY + 3.8);
    doc.text(String(d.count), margin + 26, curY + 3.8);
    doc.text(`${d.totalMl}`, margin + 44, curY + 3.8);
    doc.text(`${d.drinks.totalMl}`, margin + 68, curY + 3.8);
    doc.text(String(d.leaks.length), margin + 94, curY + 3.8);
    doc.text(
      toPdfSafeText(`${formatDurationMin(d.avgGap)} / ${formatDurationMin(d.longestGap)}`),
      margin + 112,
      curY + 3.8
    );
    const tempNote = d.tempNum !== null ? `${d.tempNum}C${d.fever ? ' (Fever)' : ''}` : d.fever ? 'Fever tag' : '-';
    doc.text(toPdfSafeText(tempNote), margin + 150, curY + 3.8);
    curY += 5.4;
  }

  curY += 3;
  ensureSpace(12);
  doc.setFontSize(8);
  doc.setTextColor(90, 105, 112);
  const missingText =
    missingDays.length > 0
      ? `Days with no entry (unknown, not zero and not leak-free): ${missingDays.map(formatDateShort).join(', ')}`
      : 'All days in this month have at least one diary entry.';
  const wrappedMissing = doc.splitTextToSize(toPdfSafeText(missingText), contentW);
  doc.text(wrappedMissing, margin, curY);
  curY += wrappedMissing.length * 4 + 4;

  // 3. Four vector charts drawn directly with PDF shapes
  ensureSpace(86);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(16, 25, 28);
  doc.text('Monthly charts', margin, curY);
  curY += 5;

  const chartW = (contentW - 4) / 2;
  const chartH = 34;

  // Chart 1: Fluids vs Urine per logged day
  const drawChartBox = (x: number, y: number, title: string) => {
    doc.setDrawColor(210, 218, 222);
    doc.setFillColor(252, 253, 253);
    doc.rect(x, y, chartW, chartH, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(16, 25, 28);
    doc.text(toPdfSafeText(title), x + 2.5, y + 4.5);
  };

  // Box 1: Fluids (blue) vs Urine (amber)
  drawChartBox(margin, curY, 'Fluids in (blue) vs Urine out (amber)');
  const cDays = loggedDays.slice(-16);
  const maxFU = Math.max(store.settings.waterGoal || 2000, ...cDays.map((d) => Math.max(d.drinks.totalMl, d.totalMl)), 1);
  cDays.forEach((d, idx) => {
    const step = (chartW - 6) / Math.max(1, cDays.length);
    const bx = margin + 3 + idx * step;
    const bw = Math.max(1, step * 0.36);
    const fh = (d.drinks.totalMl / maxFU) * 22;
    const uh = (d.totalMl / maxFU) * 22;
    doc.setFillColor(14, 116, 144);
    doc.rect(bx, curY + 30 - fh, bw, fh, 'F');
    doc.setFillColor(184, 123, 8);
    doc.rect(bx + bw + 0.4, curY + 30 - uh, bw, uh, 'F');
  });

  // Box 2: Average gap per day with target line
  const c2x = margin + chartW + 4;
  drawChartBox(c2x, curY, `Average gap per day (target ${store.settings.targetH}h)`);
  const targetMin = (store.settings.targetH || 4) * 60;
  const maxG = Math.max(targetMin + 60, ...cDays.map((d) => d.avgGap || 0), 300);
  const ty = curY + 30 - (targetMin / maxG) * 22;
  doc.setDrawColor(184, 123, 8);
  doc.line(c2x + 3, ty, c2x + chartW - 3, ty);
  cDays.forEach((d, idx) => {
    const step = (chartW - 6) / Math.max(1, cDays.length);
    const bx = c2x + 3 + idx * step;
    const bw = Math.max(1.4, step * 0.55);
    const g = d.avgGap || 0;
    const gh = (g / maxG) * 22;
    if (g > targetMin) doc.setFillColor(200, 62, 51);
    else doc.setFillColor(184, 123, 8);
    doc.rect(bx, curY + 30 - gh, bw, gh, 'F');
  });

  curY += chartH + 4;

  // Box 3: Leaks by 2-hour block (12 bins)
  drawChartBox(margin, curY, 'Leaks by 2-hour block');
  const leakBins = new Array(12).fill(0) as number[];
  for (const d of loggedDays) {
    for (const l of d.leaks) {
      const h = Number(l.when.slice(11, 13));
      const bin = Math.min(11, Math.max(0, Math.floor(h / 2)));
      leakBins[bin] += 1;
    }
  }
  const maxLB = Math.max(1, ...leakBins);
  leakBins.forEach((cnt, b) => {
    const step = (chartW - 8) / 12;
    const bx = margin + 4 + b * step;
    const bh = (cnt / maxLB) * 20;
    doc.setFillColor(200, 62, 51);
    if (bh > 0) doc.rect(bx, curY + 28 - bh, Math.max(2, step * 0.65), bh, 'F');
    if (b % 3 === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(90, 105, 112);
      doc.text(`${b * 2}h`, bx, curY + 32.5);
    }
  });

  // Box 4: Average volume by time of day
  drawChartBox(c2x, curY, 'Average volume by time of day');
  const tod: Record<'Morning' | 'Afternoon' | 'Evening' | 'Night', number[]> = {
    Morning: [],
    Afternoon: [],
    Evening: [],
    Night: [],
  };
  for (const d of loggedDays) {
    for (const ev of d.events) {
      if (typeof ev.ml === 'number') tod[getTimeOfDayBucket(ev.when)].push(ev.ml);
    }
  }
  const todList = (['Morning', 'Afternoon', 'Evening', 'Night'] as const).map((k) => ({
    label: k,
    avg: tod[k].length > 0 ? Math.round(tod[k].reduce((a, b) => a + b, 0) / tod[k].length) : 0,
  }));
  const maxTod = Math.max(1, ...todList.map((t) => t.avg));
  todList.forEach((t, idx) => {
    const step = (chartW - 8) / 4;
    const bx = c2x + 5 + idx * step;
    const bh = (t.avg / maxTod) * 18;
    doc.setFillColor(184, 123, 8);
    if (bh > 0) doc.rect(bx, curY + 27 - bh, step * 0.6, bh, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(16, 25, 28);
    doc.text(`${t.avg}`, bx + 2, curY + 25 - bh);
    doc.setTextColor(90, 105, 112);
    doc.text(t.label.slice(0, 4), bx + 1, curY + 32);
  });

  curY += chartH + 8;

  // 4. Every catheterisation with gap, overnight marker, type, note
  ensureSpace(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(16, 25, 28);
  doc.text('All catheterisations', margin, curY);
  curY += 5;

  const monthCaths = loggedDays.flatMap((d) => d.events);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  if (monthCaths.length === 0) {
    doc.text('No catheterisations recorded in this month.', margin, curY);
    curY += 6;
  } else {
    for (const ev of monthCaths) {
      ensureSpace(5.5);
      const line = `${formatDateShort(ev.when.slice(0, 10))} ${formatTime12(ev.when)} | ${typeof ev.ml === 'number' ? `${ev.ml} ml` : 'No ml'} | Gap: ${
        ev.gapMin !== null ? formatDurationMin(ev.gapMin) : '-'
      }${ev.overnight ? ' (overnight)' : ''} | ${ev.cls === 'routine' ? 'Scheduled' : ev.cls === 'extra' ? 'Extra' : 'Unclassified'}${
        ev.delay ? ` | Delay: ${ev.delay}` : ''
      }${ev.note ? ` | ${ev.note}` : ''}`;
      doc.text(toPdfSafeText(line).slice(0, 115), margin, curY);
      curY += 4.6;
    }
  }
  curY += 4;

  // 5. Every leak with time since previous catheterisation
  ensureSpace(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('All leaks', margin, curY);
  curY += 5;

  const monthLeaks = loggedDays.flatMap((d) => d.leaks);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  if (monthLeaks.length === 0) {
    doc.text('No leaks recorded on logged days in this month.', margin, curY);
    curY += 6;
  } else {
    for (const l of monthLeaks) {
      ensureSpace(5.5);
      const sinceStr =
        l.sincePrevMin !== null && l.prevCathWhen
          ? `${formatDurationMin(l.sincePrevMin)} after ${formatTime12(l.prevCathWhen)}`
          : 'No prior catheterisation recorded';
      const line = `${formatDateShort(l.when.slice(0, 10))} ${formatTime12(l.when)} | ${l.level} | ${sinceStr}${
        l.trigger ? ` | ${l.trigger}` : ''
      }${l.note ? ` | ${l.note}` : ''}`;
      doc.text(toPdfSafeText(line).slice(0, 115), margin, curY);
      curY += 4.6;
    }
  }
  curY += 4;

  // 6. Medicines, bowel movements, daily check-ins
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Medicines, Bowel & Daily Check-ins', margin, curY);
  curY += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);

  const monthDoses = loggedDays.flatMap((d) => d.doses);
  const daysWithDose = loggedDays.filter((d) => d.doses.length > 0).length;
  const lastDose = monthDoses.length > 0 ? monthDoses[monthDoses.length - 1] : null;
  doc.text(
    toPdfSafeText(
      `Medicines: ${monthDoses.length} doses recorded across ${daysWithDose} days${
        lastDose ? ` | Last dose: ${formatDateShort(lastDose.when.slice(0, 10))} ${formatTime12(lastDose.when)} (${lastDose.name})` : ''
      }`
    ),
    margin,
    curY
  );
  curY += 5;

  const monthBowels = loggedDays.flatMap((d) => d.bowels);
  doc.text(toPdfSafeText(`Bowel movements: ${monthBowels.length} entries recorded.`), margin, curY);
  curY += 5;
  for (const b of monthBowels.slice(0, 25)) {
    ensureSpace(4.8);
    doc.setFontSize(8);
    doc.text(
      toPdfSafeText(`- ${formatDateShort(b.when.slice(0, 10))} ${formatTime12(b.when)}: ${[b.type, b.amt, b.how].filter(Boolean).join(', ')}`),
      margin + 2,
      curY
    );
    curY += 4.4;
  }

  const monthCheckins = loggedDays.filter((d) => Boolean(d.checkin));
  curY += 2;
  ensureSpace(8);
  doc.setFontSize(8.5);
  doc.text(`Daily check-ins: ${monthCheckins.length} recorded.`, margin, curY);
  curY += 4.8;
  for (const d of monthCheckins) {
    ensureSpace(5);
    const c = d.checkin!;
    doc.setFontSize(8);
    doc.text(
      toPdfSafeText(
        `- ${formatDateShort(c.date)}: ${c.temp ? `${c.temp} C` : 'Temp not recorded'}${d.highFever ? ' [HIGH FEVER]' : d.fever ? ' [Fever]' : ''}${
          c.spasm ? ` | Spasms: ${c.spasm}` : ''
        }${c.note ? ` | ${c.note}` : ''}`
      ).slice(0, 115),
      margin + 2,
      curY
    );
    curY += 4.4;
  }
  curY += 5;

  // 7. Disclaimer box
  ensureSpace(18);
  doc.setDrawColor(184, 123, 8);
  doc.setFillColor(253, 248, 236);
  doc.roundedRect(margin, curY, contentW, 14, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(120, 75, 5);
  doc.text('Important Note', margin + 3, curY + 4.8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.text(
    'This report is from a personal health diary, not medical advice. Days with no entry are unknown, never zero and never leak-free.',
    margin + 3,
    curY + 9.8
  );

  // Page X of N footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(110, 120, 125);
    doc.text(`LifeCare Diary · Page ${p} of ${totalPages}`, pageW / 2, 289, { align: 'center' });
  }

  return doc;
}
