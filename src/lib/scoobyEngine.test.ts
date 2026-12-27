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

test('mobile wake variants, punctuation and microphone checks get a spoken reply', () => {
  const calm = buildDefaultCalmState('Ria');
  const ask = (text: string) => interpretScoobyCommand(text, calm, emptyStore(), TODAY, NOW_HM);
  for (const text of ['Hey, Scooby!', 'Hello Scoobie', 'ഹേയ് സ്കൂബി', 'സ്കോബി', 'ഹലോ സ്കൂബീ!']) {
    assert.equal(containsWakeWord(text), true, text);
    assert.equal(stripWakeWord(text), '', text);
    assert.equal(ask(text).kind, 'greeting', text);
    assert.ok(ask(text).spokenText);
  }
  assert.equal(ask('Hey Scooby, can you hear me?').kind, 'greeting');
  assert.equal(ask('സ്കോബി കേൾക്കുന്നുണ്ടോ').lang, 'ml');
  assert.equal(ask('Hey Scooby, undo.').kind, 'undo');
  assert.equal(ask('Save a note buy petrol').lang, 'en');
  assert.equal(ask('Please delete my files.').kind, 'confirm');
});

test('navigation shortcuts and conversational navigation use the same spoken response', () => {
  const calm = buildDefaultCalmState('Ria');
  const targets = {
    Today: 'today', Calendar: 'calendar', Plans: 'plans', Health: 'health', LifeCare: 'health',
    Money: 'money', Family: 'family', Reading: 'reading', Journal: 'journal', Docs: 'docs',
    'Home & Car': 'home', Notes: 'notes', Bible: 'reading', 'Life Care': 'health',
  };
  for (const [name, tab] of Object.entries(targets)) {
    const result = interpretScoobyCommand(`Hey Scooby! Can you please open ${name}?`, calm, emptyStore(), TODAY, NOW_HM);
    assert.equal(result.navigateTo, tab, name);
    assert.equal(result.kind, 'navigate', name);
    assert.match(result.spokenText, /Opening/);
  }
  const ml = interpretScoobyCommand('സ്കോബി ബൈബിൾ തുറക്കാമോ?', calm, emptyStore(), TODAY, NOW_HM);
  assert.equal(ml.navigateTo, 'reading');
  assert.match(ml.spokenText, /തുറക്കുന്നു/);
});

test('spoken briefings include titles and times, skipping completed and out of date items', () => {
  const calm = buildDefaultCalmState('Ria');
  const tomorrow = addDaysIso(TODAY, 1);
  calm.tasks = [
    { id: 't', title: 'Call home', category: 'Life', topThree: true, done: false, durationLabel: '10m' },
    { id: 't2', title: 'Shop', category: 'Life', topThree: false, done: false, durationLabel: '15m', dueDate: tomorrow },
  ];
  calm.events = [
    { id: 'a', title: 'Breakfast', time: '08:00', date: TODAY, category: 'Life' },
    { id: 'b', title: 'Movie', time: '16:00', date: TODAY, category: 'Life' },
    { id: 'c', title: 'Meeting', time: '17:00', date: TODAY, category: 'Work', done: true },
    { id: 'd', title: 'Concert', time: '18:00', date: tomorrow, category: 'Life' },
  ];
  const ask = (text: string) => interpretScoobyCommand(text, calm, emptyStore(), TODAY, NOW_HM);
  for (const text of ['Daily briefing', 'Brief me', 'Plan my day', 'My day', 'What’s on today?', 'ഇന്നത്തെ പ്ലാൻ']) {
    const result = ask(text);
    assert.equal(result.kind, 'answer', text);
    assert.match(result.spokenText, /4:00 PM.*Movie.*Call home/);
    assert.doesNotMatch(result.spokenText, /Breakfast|Meeting|Concert|Shop/);
  }
  assert.match(ask('Top priorities').spokenText, /Call home/);
  assert.doesNotMatch(ask('Top priorities').spokenText, /Movie/);
  assert.match(ask('Next event').spokenText, /Movie/);
  assert.match(ask('What’s on my calendar tomorrow?').spokenText, /Concert/);
  assert.match(ask('നാളെ എന്തൊക്കെ പരിപാടി ഉണ്ട്').spokenText, /Concert.*Shop/);
  assert.match(ask('What time is it?').spokenText, /2:30 PM/);
  assert.match(ask('ഇപ്പോൾ സമയം എത്ര').spokenText, /2:30 PM/);
});

test('questions, negations, notes and reminders never create accidental health entries', () => {
  const calm = buildDefaultCalmState('Ria');
  const ask = (text: string) => interpretScoobyCommand(text, calm, emptyStore(), TODAY, NOW_HM);
  for (const phrase of [
    'Did I take my medicine', 'Did I drink water', 'I haven’t taken my medicine',
    'No leakage', 'ഞാൻ ഭക്ഷണം കഴിച്ചു', 'മരുന്ന് കഴിച്ചോ', 'മരുന്ന് കഴിച്ചില്ല', 'ഇന്ന് എത്ര വെള്ളം കുടിച്ചു',
    'How much have I spent today', 'എത്ര രൂപ ഇന്ന് ചെലവായി', 'Can you show my appointments?',
  ]) {
    assert.equal(ask(phrase).lifecarePatch, undefined, phrase);
    assert.equal(ask(phrase).calmPatch, undefined, phrase);
  }
  const ml = ask('നാളെ മരുന്ന് കഴിക്കാൻ ഓർമ്മിപ്പിക്കൂ');
  assert.equal(ml.kind, 'task');
  assert.equal(ml.lifecarePatch, undefined);
  assert.equal(ml.calmPatch!(calm).tasks[0].title, 'മരുന്ന് കഴിക്കാൻ');
  assert.equal(ml.calmPatch!(calm).tasks[0].dueDate, '2026-12-21');
  const task = ask('Could you please add a task to drink water tomorrow?');
  assert.equal(task.calmPatch!(calm).tasks[0].title, 'Drink water');
  assert.equal(task.lifecarePatch, undefined);
  assert.equal(ask('Save a note about my next appointment').kind, 'note');
  assert.equal(ask('I spent 500 on medicine').kind, 'expense');
  assert.equal(ask('Log 0 ml water').kind, 'help');
  assert.equal(ask('ഞാൻ ൨ ഗ്ലാസ് വെള്ളം കുടിച്ചു').lifecarePatch!(emptyStore()).data.me.water[0].ml, 500);
  assert.equal(ask('I drank 350 millilitres of water').lifecarePatch!(emptyStore()).data.me.water[0].ml, 350);
  assert.equal(extractSpokenTime('വൈകുന്നേരം 6 മണിക്ക്'), '18:00');
  assert.equal(extractSpokenTime('at 6 p.m.'), '18:00');
});

test('spoken totals use the app date, with English fallback for Malayalam speech', () => {
  const calm = buildDefaultCalmState('Ria');
  calm.receipts = [
    { id: 'r1', date: TODAY, time: '08:00', amount: 125, category: 'Food', title: 'Breakfast' },
    { id: 'r2', date: addDaysIso(TODAY, -1), time: '10:00', amount: 900, category: 'Home', title: 'Tools' },
  ];
  const ask = (text: string, pref: 'auto' | 'en' = 'auto') => interpretScoobyCommand(text, calm, emptyStore(), TODAY, NOW_HM, pref);
  assert.match(ask('How much did I spend today?').spokenText, /125\.00/);
  assert.match(ask('ഇന്ന് എത്ര രൂപ ചെലവായി?').spokenText, /125\.00/);
  assert.match(ask('ഇന്ന് എത്ര വെള്ളം കുടിച്ചു?').spokenText, /വെള്ളം/);
  assert.match(ask('ഇന്ന് എത്ര വെള്ളം കുടിച്ചു?', 'en').spokenText, /glasses of water/);
});

test('medicine questions use dated LifeCare entries and ambiguous commands cannot mark the wrong dose', () => {
  const calm = buildDefaultCalmState('Ria');
  const lc = emptyStore();
  const result = interpretScoobyCommand('I took my medicine', calm, lc, TODAY, NOW_HM);
  const logged = result.lifecarePatch!(lc);
  assert.match(interpretScoobyCommand('മരുന്ന് കഴിച്ചോ', calm, logged, TODAY, NOW_HM).spokenText, /2:30 PM/);
  assert.match(interpretScoobyCommand('Did I take my medicine?', calm, logged, addDaysIso(TODAY, 1), NOW_HM).spokenText, /don't see a dose/);
  calm.medications = calm.medications!.map(m => ({ ...m, status: 'pending' }));
  const ambiguous = interpretScoobyCommand('I took my medicine', calm, lc, TODAY, NOW_HM);
  assert.equal(ambiguous.kind, 'help');
  assert.equal(ambiguous.lifecarePatch, undefined);
  assert.equal(ambiguous.calmPatch, undefined);
});
