import test from 'node:test';
import assert from 'node:assert/strict';
import { applyScoobyStructuredActions, buildScoobyContextSummary } from './scoobyBrainClient';
import { buildDefaultCalmState } from './calmLifeStore';
import { emptyStore } from './store';

const TODAY = '2026-12-24';
const NOW_HM = '15:10';

test('buildScoobyContextSummary includes user name, water, and tasks', () => {
  const calm = buildDefaultCalmState('Shibin Kuriakose');
  const lc = emptyStore();
  const summary = buildScoobyContextSummary(calm, lc, TODAY, NOW_HM);
  assert.ok(summary.includes('Name: Shibin'));
  assert.ok(summary.includes(`Water: ${calm.waterGlasses}/${calm.waterGoalGlasses}`));
  assert.ok(summary.includes('Today: 2026-12-24 15:10'));
});

test('applyScoobyStructuredActions chains multiple actions in one natural utterance', () => {
  const calm = buildDefaultCalmState('Shibin');
  const lc = emptyStore();
  const bundle = applyScoobyStructuredActions(
    {
      lang: 'en',
      spokenText: "Got it — two glasses logged and 350 added for lunch.",
      displayText: "Got it — 2 glasses logged and 350 added for lunch.",
      actions: [
        { type: 'water', glasses: 2, ml: 500 },
        { type: 'expense', title: 'Lunch', amount: 350, kind: 'food' },
      ],
    },
    calm,
    lc,
    TODAY,
    NOW_HM
  );
  assert.equal(bundle.hasMutation, true);
  assert.equal(bundle.receipts.length, 2);
  const nextCalm = bundle.calmPatch!(calm);
  assert.equal(nextCalm.waterGlasses, calm.waterGlasses + 2);
  assert.equal(nextCalm.receipts[0].title, 'Lunch');
  assert.equal(nextCalm.receipts[0].amount, 350);
  assert.equal(nextCalm.receipts[0].category, 'Food');
  const nextLc = bundle.lifecarePatch!(lc);
  assert.equal(nextLc.data.me.water[0].ml, 500);
});

test('applyScoobyStructuredActions handles confirm, undo, and Malayalam navigate', () => {
  const calm = buildDefaultCalmState('Shibin');
  const lc = emptyStore();

  const cf = applyScoobyStructuredActions(
    {
      lang: 'en',
      spokenText: 'Just checking before I delete anything — sure about that?',
      displayText: 'Just checking before I delete anything — sure about that?',
      actions: [{ type: 'confirm', confirmLabel: 'Delete file', confirmReason: 'Cannot be undone.' }],
    },
    calm,
    lc,
    TODAY,
    NOW_HM
  );
  assert.equal(cf.hasMutation, false);
  assert.equal(cf.confirmation?.actionLabel, 'Delete file');

  const un = applyScoobyStructuredActions(
    {
      lang: 'ml',
      spokenText: 'ശരി, അവസാന എൻട്രി മാറ്റാം.',
      displayText: 'ശരി, അവസാന എൻട്രി മാറ്റാം.',
      actions: [{ type: 'undo' }],
    },
    calm,
    lc,
    TODAY,
    NOW_HM
  );
  assert.equal(un.isUndo, true);

  const nav = applyScoobyStructuredActions(
    {
      lang: 'ml',
      spokenText: 'ഇതാ കലണ്ടർ തുറക്കുന്നു.',
      displayText: 'ഇതാ കലണ്ടർ തുറക്കുന്നു.',
      actions: [{ type: 'navigate', tab: 'calendar' }],
    },
    calm,
    lc,
    TODAY,
    NOW_HM
  );
  assert.equal(nav.navigateTo, 'calendar');
  assert.equal(nav.hasMutation, false);
});

test('applyScoobyStructuredActions updates tasks, habits, mood, steps, bills, books, plants, family, and scratchpad', () => {
  const calm = buildDefaultCalmState('Shibin');
  const lc = emptyStore();
  const firstTask = calm.tasks.find((t) => !t.done)!;
  const firstBill = calm.bills.find((b) => !b.paid)!;
  const firstPlant = calm.plants[0];
  const firstContact = calm.contacts[0];
  const readingBook = calm.books.find((b) => b.status === 'reading') || calm.books[0];

  const bundle = applyScoobyStructuredActions(
    {
      lang: 'en',
      voiceTone: 'upbeat',
      followUp: 'Want a quick check-in?',
      spokenText: 'All set — I updated everything across your day.',
      displayText: 'All set — I updated everything across your day.',
      actions: [
        { type: 'complete_task', title: firstTask.title },
        { type: 'toggle_habit', title: 'water' },
        { type: 'set_mood', moodLevel: 5 },
        { type: 'add_steps', steps: 1200 },
        { type: 'pay_bill', title: firstBill.title },
        { type: 'scratchpad', title: 'Call electrician tomorrow' },
      ],
    },
    calm,
    lc,
    TODAY,
    NOW_HM
  );

  assert.equal(bundle.voiceTone, 'upbeat');
  assert.equal(bundle.followUp, 'Want a quick check-in?');
  assert.equal(bundle.receipts.length, 6);
  const next = bundle.calmPatch!(calm);
  assert.equal(next.tasks.find((t) => t.id === firstTask.id)?.done, true);
  assert.equal(next.habits.find((h) => h.icon === 'water')?.weekDone[6], true);
  assert.equal(next.todayMood, 5);
  assert.equal(next.stepsToday, calm.stepsToday + 1200);
  assert.equal(next.bills.find((b) => b.id === firstBill.id)?.paid, true);
  assert.ok(next.scratchpad.includes('Call electrician tomorrow'));

  const bundle2 = applyScoobyStructuredActions(
    {
      lang: 'en',
      spokenText: 'Updated reading, plant, family, and bill.',
      displayText: 'Updated reading, plant, family, and bill.',
      actions: [
        { type: 'add_bill', title: 'Broadband', amount: 45, dueDay: 15 },
        { type: 'book_progress', title: readingBook.title, pagesRead: 12 },
        { type: 'water_plant', title: firstPlant.name },
        { type: 'family_contacted', title: firstContact.name },
      ],
    },
    next,
    lc,
    TODAY,
    NOW_HM
  );
  const next2 = bundle2.calmPatch!(next);
  assert.equal(next2.bills[0].title, 'Broadband');
  assert.equal(next2.bills[0].amount, 45);
  assert.equal(next2.books.find((b) => b.id === readingBook.id)?.currentPage, Math.min(readingBook.pages, readingBook.currentPage + 12));
  assert.equal(next2.plants.find((p) => p.id === firstPlant.id)?.daysUntilWater, firstPlant.intervalDays);
  assert.equal(next2.contacts.find((c) => c.id === firstContact.id)?.daysSince, 0);
});
