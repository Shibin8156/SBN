import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyStore, normalizeStore, findSlotConflict } from './store';
import {
  formatDateShort,
  formatTime12,
  getDayStats,
  getSortedCatheterisations,
  getUsualStats,
  isFeverCheckin,
  toPdfSafeText,
} from './calculations';

test('formatting uses 12-hour AM/PM and day + short month', () => {
  assert.equal(formatDateShort('2026-10-13'), '13 Oct');
  assert.equal(formatTime12('07:05'), '7:05 AM');
  assert.equal(formatTime12('2026-10-13T23:15'), '11:15 PM');
  assert.equal(formatTime12('00:00'), '12:00 AM');
  assert.equal(formatTime12('12:30'), '12:30 PM');
});

test('catheterisation gaps ignore total:true rows, cap at 1440m, and mark overnight/over-target', () => {
  const store = emptyStore();
  store.settings.targetH = 4;
  store.data.me.urine = [
    { id: 't1', created: '2026-10-12T23:00:00Z', when: '2026-10-12T23:00', ml: 1400, cls: '', slot: null, total: true },
    { id: 'u1', created: '2026-10-12T23:00:00Z', when: '2026-10-12T23:00', ml: 300, cls: 'routine', slot: 4 },
    { id: 'u2', created: '2026-10-13T07:15:00Z', when: '2026-10-13T07:15', ml: 410, cls: 'routine', slot: 0 },
    { id: 'u3', created: '2026-10-13T11:00:00Z', when: '2026-10-13T11:00', ml: 220, cls: 'routine', slot: 1 },
    { id: 'u4', created: '2026-10-15T07:00:00Z', when: '2026-10-15T07:00', ml: 350, cls: 'routine', slot: 0 },
  ];

  const sorted = getSortedCatheterisations(store);
  assert.equal(sorted.length, 4); // total:true excluded
  assert.equal(sorted[0].gapMin, null);
  assert.equal(sorted[1].gapMin, 495); // 8h 15m
  assert.equal(sorted[1].overnight, true);
  assert.equal(sorted[1].overTarget, true);
  assert.equal(sorted[2].gapMin, 225); // 3h 45m
  assert.equal(sorted[2].overTarget, false);
  assert.equal(sorted[3].gapMin, null); // > 1440m (2 days gap)
});

test('day with no entries is marked hasAnyEntry:false and excluded from 7-day usual average', () => {
  const store = emptyStore();
  store.data.me.urine = [
    { id: 'u1', created: '2026-10-10T07:00:00Z', when: '2026-10-10T07:00', ml: 300, cls: 'routine', slot: 0 },
    { id: 'u2', created: '2026-10-12T07:00:00Z', when: '2026-10-12T07:00', ml: 500, cls: 'routine', slot: 0 },
  ];
  const emptyDay = getDayStats(store, '2026-10-11');
  assert.equal(emptyDay.hasAnyEntry, false);
  assert.equal(emptyDay.count, 0);

  const usual = getUsualStats(store, '2026-10-13');
  assert.equal(usual.daysCount, 2); // Only 10 Oct and 12 Oct counted, NOT 11 Oct!
  assert.equal(usual.avgUrineMl, 400);
});

test('leak computes time since previous catheterisation and fever flags >= 37.8 and >= 39', () => {
  const store = emptyStore();
  store.data.me.urine = [
    { id: 'u1', created: '2026-10-13T11:00:00Z', when: '2026-10-13T11:00', ml: 180, cls: 'routine', slot: 1 },
  ];
  store.data.me.leak = [
    { id: 'l1', created: '2026-10-13T12:45:00Z', when: '2026-10-13T12:45', level: 'Moderate' },
  ];
  const stats = getDayStats(store, '2026-10-13');
  assert.equal(stats.leaks[0].sincePrevMin, 105);
  assert.equal(stats.leaks[0].prevCathWhen, '2026-10-13T11:00');

  assert.deepEqual(isFeverCheckin({ id: 'c1', created: '', date: '2026-10-13', tags: [], temp: '37.8' }), {
    fever: true,
    high: false,
    tempNum: 37.8,
  });
  assert.deepEqual(isFeverCheckin({ id: 'c2', created: '', date: '2026-10-13', tags: [], temp: '39.2' }), {
    fever: true,
    high: true,
    tempNum: 39.2,
  });
});

test('slot conflict detection and PDF ASCII safety', () => {
  const store = normalizeStore(null);
  const conflict = findSlotConflict(
    [{ id: 'a', created: '', when: '2026-10-13T07:10', ml: 300, cls: 'routine', slot: 0 }],
    '2026-10-13',
    0
  );
  assert.equal(conflict?.id, 'a');
  assert.equal(store.profile, 'me');
  assert.equal(toPdfSafeText('Note: മലയാളം test'), 'Note: ?????? test');
});
