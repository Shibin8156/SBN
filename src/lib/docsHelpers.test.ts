import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFolderSummaries,
  computeDocsSummary,
  daysUntilExpiry,
  getCategoryTheme,
  getDocExpiryMeta,
  getFolderPalette,
} from './docsHelpers';
import type { OrganizedDocument } from './calmLifeTypes';

const REF_NOW = new Date(2026, 11, 21); // 2026-12-21 local

test('daysUntilExpiry calculates exact local calendar day deltas', () => {
  assert.equal(daysUntilExpiry('2026-12-21', REF_NOW), 0);
  assert.equal(daysUntilExpiry('2026-12-31', REF_NOW), 10);
  assert.equal(daysUntilExpiry('2026-12-11', REF_NOW), -10);
  assert.equal(daysUntilExpiry(undefined, REF_NOW), null);
  assert.equal(daysUntilExpiry('bad-date', REF_NOW), null);
});

test('getDocExpiryMeta classifies expired, soon, upcoming, and ok properly', () => {
  const expired = getDocExpiryMeta('2026-12-01', REF_NOW);
  assert.equal(expired?.status, 'expired');
  assert.equal(expired?.label, 'Expired 20d ago');

  const soon = getDocExpiryMeta('2027-01-05', REF_NOW);
  assert.equal(soon?.status, 'soon');
  assert.equal(soon?.days, 15);

  const upcoming = getDocExpiryMeta('2027-01-30', REF_NOW);
  assert.equal(upcoming?.status, 'upcoming');

  const ok = getDocExpiryMeta('2027-08-01', REF_NOW);
  assert.equal(ok?.status, 'ok');
});

test('getCategoryTheme and getFolderPalette return distinct cohesive themes', () => {
  assert.equal(getCategoryTheme('Medical documents').kind, 'medical');
  assert.equal(getCategoryTheme('Vehicle documents').kind, 'vehicle');
  assert.equal(getCategoryTheme('Warranty cards').kind, 'warranty');
  assert.notEqual(getFolderPalette('Medical').tabColorHex, getFolderPalette('Warranties').tabColorHex);
});

test('buildFolderSummaries and computeDocsSummary aggregate counts accurately', () => {
  const docs: OrganizedDocument[] = [
    {
      id: '1',
      title: 'Passport',
      category: 'Identity documents',
      folder: 'Personal',
      expiryDate: '2027-01-10',
      locked: true,
      createdAt: '2026-12-01',
    },
    {
      id: '2',
      title: 'Health Policy',
      category: 'Insurance documents',
      folder: 'Medical',
      expiryDate: '2026-12-10',
      locked: false,
      createdAt: '2026-12-02',
    },
    {
      id: '3',
      title: 'Laptop Invoice',
      category: 'Laptop and phone invoices',
      folder: 'Warranties',
      locked: false,
      createdAt: '2026-12-03',
    },
  ];

  const folders = buildFolderSummaries(docs, ['Personal', 'Medical', 'Warranties'], REF_NOW);
  assert.equal(folders[0].name, 'All');
  assert.equal(folders[0].count, 3);
  assert.equal(folders[0].expiringCount, 2);
  assert.equal(folders[0].lockedCount, 1);

  const medicalFolder = folders.find((f) => f.name === 'Medical');
  assert.equal(medicalFolder?.count, 1);
  assert.equal(medicalFolder?.expiringCount, 1);

  const summary = computeDocsSummary(docs, folders.length - 1, REF_NOW);
  assert.equal(summary.total, 3);
  assert.equal(summary.expired, 1);
  assert.equal(summary.expiringSoon, 2);
  assert.equal(summary.locked, 1);
  assert.equal(summary.categorySegments.length, 3);
});
