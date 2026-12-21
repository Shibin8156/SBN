import test from 'node:test';
import assert from 'node:assert/strict';
import type { HomeAppliance, HomeIdeaItem, VehicleRecord } from './calmLifeTypes';
import {
  computeHomeSummary,
  computeVehicleTotals,
  getApplianceTheme,
  getExpiryMeta,
} from './homeVehicleHelpers';

test('getExpiryMeta classifies expired, soon, and ok cleanly', () => {
  const ref = '2026-12-20';
  assert.equal(getExpiryMeta('2026-12-10', ref)?.status, 'expired');
  assert.equal(getExpiryMeta('2026-12-10', ref)?.label, 'Expired 10d ago');
  assert.equal(getExpiryMeta('2026-12-20', ref)?.label, 'Due today');
  assert.equal(getExpiryMeta('2027-01-05', ref)?.status, 'soon');
  assert.equal(getExpiryMeta('2027-08-20', ref)?.status, 'ok');
  assert.equal(getExpiryMeta(undefined, ref), null);
  assert.equal(getExpiryMeta('invalid-date', ref), null);
});

test('computeHomeSummary counts active warranties, due items, ideas %, and pending budget', () => {
  const appliances: HomeAppliance[] = [
    { id: '1', name: 'AC Unit', purchaseDate: '2025-01-01', warrantyExpiry: '2028-01-01', maintenanceReminder: '2026-12-25' },
    { id: '2', name: 'Fridge', purchaseDate: '2023-01-01', warrantyExpiry: '2026-12-15' },
  ];
  const ideas: HomeIdeaItem[] = [
    { id: 'i1', title: 'LED bulbs', kind: 'purchase', estimatedCost: 40, done: true },
    { id: 'i2', title: 'Paint hallway', kind: 'idea', estimatedCost: 220, done: false },
    { id: 'i3', title: 'Smart plug', kind: 'purchase', estimatedCost: 30, done: false },
  ];
  const s = computeHomeSummary(appliances, ideas, '2026-12-20');
  assert.equal(s.totalAppliances, 2);
  assert.equal(s.activeWarranties, 1);
  assert.equal(s.expiringSoon, 2); // AC maintenance due soon + Fridge warranty expired
  assert.equal(s.totalIdeas, 3);
  assert.equal(s.doneIdeas, 1);
  assert.equal(s.ideasPct, 33);
  assert.equal(s.pendingBudget, 250);
});

test('computeVehicleTotals calculates fuel/repair totals and percentages', () => {
  const v: VehicleRecord = {
    id: 'v1',
    name: 'Civic',
    registration: 'KL-01-AB-1234',
    expenses: [
      { id: 'e1', date: '2026-12-01', kind: 'fuel', amount: 60 },
      { id: 'e2', date: '2026-12-10', kind: 'repair', amount: 40 },
    ],
  };
  const totals = computeVehicleTotals(v);
  assert.equal(totals.fuel, 60);
  assert.equal(totals.repair, 40);
  assert.equal(totals.total, 100);
  assert.equal(totals.fuelPct, 60);
  assert.equal(totals.repairPct, 40);
});

test('getApplianceTheme maps device names to semantic visual kinds', () => {
  assert.equal(getApplianceTheme('Living Room AC').kind, 'climate');
  assert.equal(getApplianceTheme('RO Water Filter').kind, 'kitchen');
  assert.equal(getApplianceTheme('Water Purifier').kind, 'kitchen');
  assert.equal(getApplianceTheme('Washing Machine').kind, 'laundry');
  assert.equal(getApplianceTheme('Home Inverter').kind, 'power');
  assert.equal(getApplianceTheme('OLED TV').kind, 'media');
  assert.equal(getApplianceTheme('Shelf Lamp', 1).kind, 'general');
});
