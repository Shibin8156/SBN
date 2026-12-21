import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysIso,
  containsWakeWord,
  detectScoobyLang,
  extractSpokenNumber,
  extractSpokenTime,
  interpretScoobyCommand,
  stripWakeWord,
} from './scoobyEngine';
import { buildDefaultCalmState } from './calmLifeStore';
import { emptyStore } from './store';

const TODAY = '2026-12-20';
const NOW_HM = '14:30';

test('detectScoobyLang identifies Malayalam script, Manglish, and English', () => {
  assert.equal(detectScoobyLang('രണ്ട് ഗ്ലാസ് വെള്ളം കുടിച്ചു', 'auto'), 'ml');
  assert.equal(detectScoobyLang('vellam kudichu', 'auto'), 'ml');
  assert.equal(detectScoobyLang('Drank 2 glasses of water', 'auto'), 'en');
  assert.equal(detectScoobyLang('Drank water', 'ml'), 'ml');
  assert.equal(detectScoobyLang('വെള്ളം കുടിച്ചു', 'en'), 'en');
});

test('wake word detection and stripping work in English and Malayalam', () => {
  assert.equal(containsWakeWord('Hey Scooby, log water'), true);
  assert.equal(containsWakeWord('ഹേയ് സ്കൂബി കലണ്ടർ തുറക്കുക'), true);
  assert.equal(stripWakeWord('Hey Scooby, drank 2 glasses of water'), 'drank 2 glasses of water');
  assert.equal(stripWakeWord('സ്കൂബി മരുന്ന് കഴിച്ചു'), 'മരുന്ന് കഴിച്ചു');
});

test('extractSpokenNumber and extractSpokenTime parse bilingual inputs', () => {
  assert.equal(extractSpokenNumber('രണ്ട് ഗ്ലാസ് വെള്ളം'), 2);
  assert.equal(extractSpokenNumber('350 ml cath'), 350);
  assert.equal(extractSpokenNumber('oru glass vellam'), 1);
  assert.equal(extractSpokenTime('doctor tomorrow at 10:30 am'), '10:30');
  assert.equal(extractSpokenTime('call at 6 pm'), '18:00');
  assert.equal(addDaysIso('2026-12-31', 1), '2027-01-01');
});

test('logs water in both English and Malayalam updating Calm and LifeCare stores', () => {
  const calm = buildDefaultCalmState('Shibin');
  const lc = emptyStore();

  const en = interpretScoobyCommand('Drank 2 glasses of water', calm, lc, TODAY, NOW_HM, 'auto');
  assert.equal(en.kind, 'water');
  assert.equal(en.lang, 'en');
  assert.ok(en.calmPatch && en.lifecarePatch);
  assert.equal(en.calmPatch!(calm).waterGlasses, calm.waterGlasses + 2);
  assert.equal(en.lifecarePatch!(lc).data.me.water[0].ml, 500);

  const ml = interpretScoobyCommand('രണ്ട് ഗ്ലാസ് വെള്ളം കുടിച്ചു', calm, lc, TODAY, NOW_HM, 'auto');
  assert.equal(ml.kind, 'water');
  assert.equal(ml.lang, 'ml');
  assert.equal(ml.calmPatch!(calm).waterGlasses, calm.waterGlasses + 2);
  assert.equal(ml.lifecarePatch!(lc).data.me.water[0].ml, 500);
});

test('logs catheterisation, bowel, leak, and medication directly into LifeCare', () => {
  const calm = buildDefaultCalmState('Shibin');
  const lc = emptyStore();

  const cath = interpretScoobyCommand('Catheterisation 350 ml', calm, lc, TODAY, NOW_HM);
  assert.equal(cath.kind, 'urine');
  assert.equal(cath.lifecarePatch!(lc).data.me.urine[0].ml, 350);

  const bowel = interpretScoobyCommand('Log bowel movement', calm, lc, TODAY, NOW_HM);
  assert.equal(bowel.kind, 'bowel');
  assert.equal(bowel.lifecarePatch!(lc).data.me.bowel.length, 1);

  const leak = interpretScoobyCommand('Heavy leakage happened', calm, lc, TODAY, NOW_HM);
  assert.equal(leak.kind, 'leak');
  assert.equal(leak.lifecarePatch!(lc).data.me.leak[0].level, 'Heavy');

  const med = interpretScoobyCommand('മരുന്ന് കഴിച്ചു', calm, lc, TODAY, NOW_HM);
  assert.equal(med.kind, 'medication_taken');
  assert.equal(med.lang, 'ml');
  assert.equal(med.lifecarePatch!(lc).data.me.dose.length, 1);
});

test('logs expenses, vehicle fuel, tasks, events, home ideas, watchlist, journal, and notes', () => {
  const calm = buildDefaultCalmState('Shibin');
  const lc = emptyStore();

  const exp = interpretScoobyCommand('ഭക്ഷണത്തിന് 300 രൂപ ചെലവായി', calm, lc, TODAY, NOW_HM);
  assert.equal(exp.kind, 'expense');
  assert.equal(exp.calmPatch!(calm).receipts[0].amount, 300);
  assert.equal(exp.calmPatch!(calm).receipts[0].category, 'Food');

  const fuel = interpretScoobyCommand('കാറിൽ 1500 രൂപ പെട്രോൾ അടിച്ചു', calm, lc, TODAY, NOW_HM);
  assert.equal(fuel.kind, 'vehicle_expense');
  const nextVeh = fuel.calmPatch!(calm).vehicles![0];
  assert.equal(nextVeh.expenses[0].kind, 'fuel');
  assert.equal(nextVeh.expenses[0].amount, 1500);

  const task = interpretScoobyCommand('ടാസ്ക് ചേർക്കുക ഡോക്ടറെ വിളിക്കുക', calm, lc, TODAY, NOW_HM);
  assert.equal(task.kind, 'task');
  assert.equal(task.calmPatch!(calm).tasks[0].category, 'Health');

  const ev = interpretScoobyCommand('Schedule doctor appointment tomorrow at 10 am', calm, lc, TODAY, NOW_HM);
  assert.equal(ev.kind, 'event');
  assert.equal(ev.calmPatch!(calm).events[0].date, '2026-12-21');
  assert.equal(ev.calmPatch!(calm).events[0].time, '10:00');

  const movie = interpretScoobyCommand('Add movie Drishyam to watchlist', calm, lc, TODAY, NOW_HM);
  assert.equal(movie.kind, 'watchlist');
  assert.equal(movie.calmPatch!(calm).watchlist![0].title, 'Drishyam');

  const idea = interpretScoobyCommand('Home idea buy LED bulbs', calm, lc, TODAY, NOW_HM);
  assert.equal(idea.kind, 'home_idea');
  assert.equal(idea.calmPatch!(calm).homeIdeas![0].kind, 'purchase');

  const jr = interpretScoobyCommand('Journal felt energetic after morning stretch', calm, lc, TODAY, NOW_HM);
  assert.equal(jr.kind, 'journal');
  assert.equal(jr.calmPatch!(calm).journalEntries.length, calm.journalEntries.length + 1);

  const nt = interpretScoobyCommand('Save note call plumber tomorrow', calm, lc, TODAY, NOW_HM);
  assert.equal(nt.kind, 'note');
  assert.ok(nt.calmPatch!(calm).notesVault![0].body.toLowerCase().includes('plumber'));
});

test('navigates by voice, answers questions, triggers confirmation gates, and handles undo', () => {
  const calm = buildDefaultCalmState('Shibin');
  const lc = emptyStore();

  const nav = interpretScoobyCommand('കലണ്ടർ തുറക്കുക', calm, lc, TODAY, NOW_HM);
  assert.equal(nav.kind, 'navigate');
  assert.equal(nav.navigateTo, 'calendar');

  const navHome = interpretScoobyCommand('Open Home and Car', calm, lc, TODAY, NOW_HM);
  assert.equal(navHome.kind, 'navigate');
  assert.equal(navHome.navigateTo, 'home');

  const q = interpretScoobyCommand('What is my next reminder?', calm, lc, TODAY, NOW_HM);
  assert.equal(q.kind, 'answer');

  const danger = interpretScoobyCommand('Delete all my documents', calm, lc, TODAY, NOW_HM);
  assert.equal(danger.kind, 'confirm');
  assert.ok(danger.confirmation);

  const dangerMl = interpretScoobyCommand('എന്റെ ഫയൽ ഡിലീറ്റ് ചെയ്യുക', calm, lc, TODAY, NOW_HM);
  assert.equal(dangerMl.kind, 'confirm');
  assert.equal(dangerMl.lang, 'ml');

  const undo = interpretScoobyCommand('അത് മാറ്റുക', calm, lc, TODAY, NOW_HM);
  assert.equal(undo.kind, 'undo');
});
