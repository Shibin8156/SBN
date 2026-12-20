import test from 'node:test';
import assert from 'node:assert/strict';
import { computeFinanceSummary, formatMoney } from './finance';
import { buildMemberDoctorSummary, getMemberSummary } from './family';
import { computeHabitStreak } from './planner';
import { buildSampleAllInOne, exportFullBackup, importAnyBackup } from './lifeStore';

test('finance summary calculates net worth, cashflow, savings rate, and budgets', () => {
  const { lifehub } = buildSampleAllInOne();
  const ym = lifehub.finance.transactions[0].date.slice(0, 7);
  const summary = computeFinanceSummary(lifehub.finance, ym);

  assert.equal(summary.netWorth, 68500 + 185000 + 4200);
  assert.equal(summary.monthlyIncome, 52000 + 9500);
  assert.equal(summary.monthlyExpense, 6400 + 4250 + 1850 + 2100 + 1950);
  assert.equal(summary.netCashflow, 61500 - 16550);
  assert.equal(summary.savingsRatePct, 73);
  assert.equal(summary.unpaidBillsCount, 2);

  const medBudget = summary.categoryBreakdown.find((c) => c.category === 'Medical & Pharmacy');
  assert.equal(medBudget?.spent, 8350);
  assert.equal(medBudget?.limit, 10000);
  assert.equal(medBudget?.overBudget, false);
  assert.match(formatMoney(45200, 'INR'), /45,200/);
});

test('family health summary tracks alerts and generates non-advice clinic text', () => {
  const { lifehub } = buildSampleAllInOne();
  const appa = getMemberSummary(lifehub.family, 'fam-appa');
  assert.ok(appa);
  assert.equal(appa.overdueCount, 1);
  assert.equal(appa.activeMeds.length, 1);
  const text = buildMemberDoctorSummary(appa);
  assert.match(text, /Personal record only — not medical advice/);
  assert.match(text, /Metformin/);
});

test('habit streak counts consecutive days up to today or yesterday', () => {
  assert.equal(computeHabitStreak(['2026-12-16', '2026-12-17', '2026-12-18'], '2026-12-18'), 3);
  assert.equal(computeHabitStreak(['2026-12-16', '2026-12-17'], '2026-12-18'), 2);
  assert.equal(computeHabitStreak(['2026-12-15'], '2026-12-18'), 0);
});

test('unified backup export and import preserves lifecare_v2 and lifehub', () => {
  const { lifecare, lifehub } = buildSampleAllInOne();
  const json = exportFullBackup(lifecare, lifehub);
  const restored = importAnyBackup(JSON.parse(json));
  assert.ok(restored.lifehub);
  assert.equal(restored.lifehub?.finance.accounts.length, 3);
  assert.equal(restored.lifehub?.family.members.length, 3);
  assert.ok(restored.lifecare.data.me.urine.length > 0);

  // Also test importing legacy lifecare-only backup
  const legacyOnly = importAnyBackup(lifecare);
  assert.equal(legacyOnly.lifehub, undefined);
  assert.equal(legacyOnly.lifecare.settings.name, 'Shibin Kuriakose');
});
