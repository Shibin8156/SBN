import test from 'node:test';
import assert from 'node:assert/strict';
import type { CalmEvent } from './calmLifeTypes';
import {
  buildMonthGrid,
  buildWeekGrid,
  computeHeatLevel,
  computeMonthStats,
  parseEventHour,
  shiftIsoDay,
  toLocalIso,
} from './calendarHelpers';

test('toLocalIso formats local calendar date without UTC shift', () => {
  const d = new Date(2026, 11, 20); // Dec 20, 2026 local
  assert.equal(toLocalIso(d), '2026-12-20');
});

test('shiftIsoDay rolls across month and year boundaries cleanly', () => {
  assert.equal(shiftIsoDay('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftIsoDay('2026-03-01', -1), '2026-02-28');
  assert.equal(shiftIsoDay('2026-05-10', -7), '2026-05-03');
});

test('buildMonthGrid always produces full 7-day rows including 6-row months', () => {
  // Aug 2026 starts on Saturday and has 31 days -> needs 42 cells (6 rows)
  const aug = buildMonthGrid(2026, 7);
  assert.equal(aug.length, 42);
  assert.equal(aug.filter((c) => c.inMonth).length, 31);
  assert.ok(aug.some((c) => c.iso === '2026-08-31' && c.inMonth));

  // Feb 2027 starts on Monday with 28 days -> exact 28 cells (4 rows)
  const feb = buildMonthGrid(2027, 1);
  assert.equal(feb.length, 28);
  assert.equal(feb[0].iso, '2027-02-01');
  assert.equal(feb[27].iso, '2027-02-28');
});

test('buildWeekGrid returns exact Monday-to-Sunday week containing anchor date', () => {
  // Sunday Dec 20, 2026 -> week starts Monday Dec 14
  const week = buildWeekGrid('2026-12-20');
  assert.equal(week.length, 7);
  assert.equal(week[0].iso, '2026-12-14');
  assert.equal(week[6].iso, '2026-12-20');
  assert.equal(week[5].isWeekend, true);
  assert.equal(week[6].isWeekend, true);
  assert.equal(week[0].isWeekend, false);
});

test('computeMonthStats calculates totals, completion %, busiest day, and categories', () => {
  const events: CalmEvent[] = [
    { id: '1', title: 'Walk', date: '2026-12-02', time: '07:00', category: 'Health', done: true },
    { id: '2', title: 'Clinic', date: '2026-12-02', time: '11:00', category: 'Health', done: false },
    { id: '3', title: 'Standup', date: '2026-12-05', time: '09:30', category: 'Work', done: true },
    { id: '4', title: 'Other Month', date: '2027-01-01', time: '10:00', category: 'Trips', done: false },
  ];
  const stats = computeMonthStats(events, 2026, 11);
  assert.equal(stats.daysInMonth, 31);
  assert.equal(stats.totalEvents, 3);
  assert.equal(stats.completedEvents, 2);
  assert.equal(stats.completionPct, 67);
  assert.equal(stats.bookedDays, 2);
  assert.equal(stats.freeDays, 29);
  assert.deepEqual(stats.busiestDay, { iso: '2026-12-02', count: 2 });
  assert.equal(stats.categoryBreakdown.length, 2);
  assert.equal(stats.categoryBreakdown[0].category, 'Work');
  assert.equal(stats.categoryBreakdown[1].category, 'Health');
});

test('computeHeatLevel and parseEventHour return expected bounds', () => {
  assert.equal(computeHeatLevel(0), 0);
  assert.equal(computeHeatLevel(1), 1);
  assert.equal(computeHeatLevel(2), 2);
  assert.equal(computeHeatLevel(4), 3);
  assert.equal(parseEventHour('09:30'), 9.5);
  assert.equal(parseEventHour('23:45'), 23.75);
  assert.equal(parseEventHour('All day'), null);
  assert.equal(parseEventHour(undefined), null);
});
