import test from 'node:test';
import assert from 'node:assert/strict';
import { parseQuickLogIntent } from './quickLogParser.ts';
import { normalizeLifeHub } from './lifeStore.ts';

const accounts = [
  { id: 'acc-bank', name: 'Primary Bank', type: 'Bank' as const, balance: 50000 },
  { id: 'acc-cash', name: 'Cash Wallet', type: 'Cash' as const, balance: 2000 },
];

test('parseQuickLogIntent parses catheterisation, water, and leaks strictly', () => {
  const cath = parseQuickLogIntent('Log 320 ml catheterisation', '2026-04-14', accounts);
  assert.equal(cath?.kind, 'urine');
  if (cath?.kind === 'urine') assert.equal(cath.volume, 320);

  const waterMl = parseQuickLogIntent('Drank 250 ml water', '2026-04-14', accounts);
  assert.equal(waterMl?.kind, 'water');
  if (waterMl?.kind === 'water') assert.equal(waterMl.volume, 250);

  const waterL = parseQuickLogIntent('Drank 1.5 L water', '2026-04-14', accounts);
  assert.equal(waterL?.kind, 'water');
  if (waterL?.kind === 'water') assert.equal(waterL.volume, 1500);

  const leak = parseQuickLogIntent('Log a moderate leak', '2026-04-14', accounts);
  assert.equal(leak?.kind, 'leak');
  if (leak?.kind === 'leak') assert.equal(leak.level, 'Moderate');
});

test('parseQuickLogIntent parses expenses, income, and tasks without hallucinating', () => {
  const exp = parseQuickLogIntent('Spent 450 on pharmacy supplies', '2026-04-14', accounts);
  assert.equal(exp?.kind, 'finance');
  if (exp?.kind === 'finance') {
    assert.equal(exp.txType, 'expense');
    assert.equal(exp.amount, 450);
    assert.equal(exp.category, 'Medical & Pharmacy');
  }

  const inc = parseQuickLogIntent('Received 15000 freelance project', '2026-04-14', accounts);
  assert.equal(inc?.kind, 'finance');
  if (inc?.kind === 'finance') {
    assert.equal(inc.txType, 'income');
    assert.equal(inc.amount, 15000);
    assert.equal(inc.category, 'Freelance');
  }

  const task = parseQuickLogIntent('Add task Order catheters today', '2026-04-14', accounts);
  assert.equal(task?.kind, 'task');
  if (task?.kind === 'task') {
    assert.equal(task.category, 'Health');
    assert.equal(task.priority, 'High');
  }

  // Informational questions must not trigger log cards
  const question = parseQuickLogIntent('What should my daily water intake be if I had 300 ml cath?', '2026-04-14', accounts);
  assert.equal(question, null);
});

test('normalizeLifeHub preserves recurring templates safely', () => {
  const normalized = normalizeLifeHub({
    finance: {
      recurring: [
        {
          id: 'r1',
          title: 'Rent',
          type: 'expense',
          amount: 12000,
          category: 'Housing & Rent',
          accountId: 'acc-bank',
          dayOfMonth: 5,
          active: true,
        },
      ],
    },
  });
  assert.equal(normalized.finance.recurring?.length, 1);
  assert.equal(normalized.finance.recurring?.[0].title, 'Rent');
});
