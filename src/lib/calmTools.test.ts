import test from 'node:test';
import assert from 'node:assert/strict';
import {
  answerLocalAssistant,
  calculateCreditUtilisation,
  calculateEmi,
  computeDashboardCompletion,
  getNextRoutineSuggestion,
} from './calmTools';
import { buildDefaultCalmState } from './calmLifeStore';
import { emptyStore } from './store';

test('calculateEmi computes accurate monthly payment and handles zero interest', () => {
  const zero = calculateEmi(1200, 0, 12);
  assert.equal(zero.monthlyEmi, 100);
  assert.equal(zero.totalInterest, 0);

  const loan = calculateEmi(10000, 12, 12);
  assert.ok(loan.monthlyEmi > 888 && loan.monthlyEmi < 889);
  assert.ok(loan.totalInterest > 600);
});

test('calculateCreditUtilisation clamps between 0 and 100', () => {
  assert.equal(calculateCreditUtilisation(0, 5000), 0);
  assert.equal(calculateCreditUtilisation(1000, 5000), 20);
  assert.equal(calculateCreditUtilisation(9000, 5000), 100);
  assert.equal(calculateCreditUtilisation(500, 0), 0);
});

test('getNextRoutineSuggestion picks upcoming pending or postponed item', () => {
  const items = [
    { id: '1', title: 'Wake', kind: 'wakeup' as const, time: '06:30', status: 'completed' as const, repeat: 'daily' as const },
    { id: '2', title: 'Cath', kind: 'cath' as const, time: '10:00', status: 'pending' as const, repeat: 'daily' as const },
    { id: '3', title: 'Dinner', kind: 'dinner' as const, time: '20:00', status: 'pending' as const, repeat: 'daily' as const },
  ];
  assert.equal(getNextRoutineSuggestion(items, 9 * 60)?.id, '2');
  assert.equal(getNextRoutineSuggestion(items, 15 * 60)?.id, '3');
  assert.equal(getNextRoutineSuggestion(items, 22 * 60)?.id, '2');
});

test('computeDashboardCompletion returns sensible percentage', () => {
  const calm = buildDefaultCalmState('Shibin');
  const res = computeDashboardCompletion(calm);
  assert.ok(res.total > 0);
  assert.ok(res.pct >= 0 && res.pct <= 100);
});

test('answerLocalAssistant answers queries and gates destructive actions', () => {
  const calm = buildDefaultCalmState('Shibin');
  const lc = emptyStore();
  const today = new Date().toISOString().slice(0, 10);

  const pendingReply = answerLocalAssistant('What tasks are pending today?', calm, lc, today);
  assert.match(pendingReply.text, /pending/i);

  const watchReply = answerLocalAssistant('What movies are on my watchlist?', calm, lc, today);
  assert.match(watchReply.text, /watchlist/i);

  const payReply = answerLocalAssistant('How much do I need to pay this month?', calm, lc, today);
  assert.match(payReply.text, /due this month/i);

  const delReply = answerLocalAssistant('Delete my medical document', calm, lc, today);
  assert.ok(delReply.confirmation);
  assert.match(delReply.confirmation!.actionLabel, /remove|delete/i);

  const medReply = answerLocalAssistant('Edit my medical record', calm, lc, today);
  assert.ok(medReply.confirmation);

  const payActionReply = answerLocalAssistant('Pay my phone bill now', calm, lc, today);
  assert.ok(payActionReply.confirmation);
});
