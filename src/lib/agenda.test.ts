import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLifeCalendarEvents,
  buildLifeNotices,
  getTaskStage,
  moveTaskToStage,
} from './agenda.ts';
import type { LifeCareStore } from './types.ts';
import type { LifeHubStore, PlannerTask } from './lifeTypes.ts';

function emptyLifeCare(): LifeCareStore {
  return {
    profile: 'me',
    settings: {
      theme: 'dark',
      pin: '',
      name: 'Test',
      waterGoal: 2000,
      routine: ['07:00', '11:00', '15:00', '19:00', '23:00'],
      targetH: 4,
      maxMl: 450,
      dosesPerDay: 2,
      quickVolumes: [200, 300],
      onboarded: true,
      basics: {
        condition: '',
        injuryDate: '',
        bloodGroup: '',
        allergies: '',
        medicines: '',
        doctors: '',
        catheterType: '',
      },
    },
    data: {
      me: {
        urine: [],
        water: [],
        leak: [],
        bowel: [],
        dose: [],
        mymeds: [],
        checkin: [],
        records: [],
        sediment: [],
        notes: [],
        bible: [],
      },
    },
  };
}

function emptyLifeHub(): LifeHubStore {
  return {
    palette: 'teal',
    finance: {
      currency: 'INR',
      accounts: [],
      transactions: [],
      budgets: [],
      bills: [],
      goals: [],
    },
    family: {
      members: [],
      vitals: [],
      vaccines: [],
      medications: [],
      records: [],
    },
    planner: {
      tasks: [],
      habits: [],
      contacts: [],
    },
  };
}

describe('agenda helpers', () => {
  it('maps task stages and preserves done/status consistency', () => {
    const t: PlannerTask = {
      id: 't1',
      title: 'Order supplies',
      category: 'Health',
      priority: 'High',
      done: false,
      created: '2026-12-01T08:00:00Z',
    };
    assert.equal(getTaskStage(t), 'todo');
    const inProg = moveTaskToStage([t], 't1', 'progress');
    assert.equal(getTaskStage(inProg[0]), 'progress');
    assert.equal(inProg[0].done, false);

    const finished = moveTaskToStage(inProg, 't1', 'done');
    assert.equal(getTaskStage(finished[0]), 'done');
    assert.equal(finished[0].done, true);

    const reopened = moveTaskToStage(finished, 't1', 'todo');
    assert.equal(getTaskStage(reopened[0]), 'todo');
    assert.equal(reopened[0].done, false);
  });

  it('builds calendar events from LifeCare, Finance bills, Vaccines, and Tasks', () => {
    const lc = emptyLifeCare();
    lc.data.me.urine.push(
      { id: 'u1', created: '2026-12-05T07:00:00Z', when: '2026-12-05T07:00', ml: 300, cls: 'routine', slot: 0 },
      { id: 'u2', created: '2026-12-05T11:00:00Z', when: '2026-12-05T11:00', ml: 250, cls: 'routine', slot: 1 },
      { id: 'utot', created: '2026-12-05T23:59:00Z', when: '2026-12-05T23:59', ml: 1500, cls: '', slot: null, total: true }
    );
    lc.data.me.leak.push({ id: 'l1', created: '2026-12-05T14:00:00Z', when: '2026-12-05T14:00', level: 'Few drops' });

    const lh = emptyLifeHub();
    lh.finance.bills.push({ id: 'b1', title: 'Internet', amount: 899, dueDay: 31, category: 'Utilities', paidMonth: '' });
    lh.family.members.push({ id: 'm1', name: 'Anu Jose', relation: 'Spouse', bloodGroup: 'O+', color: '#2dd4bf' });
    lh.family.vaccines.push({ id: 'v1', memberId: 'm1', name: 'Flu Shot', status: 'Due soon', nextDue: '2026-12-10' });
    lh.planner.tasks.push({
      id: 't1',
      title: 'Call clinic',
      category: 'Health',
      priority: 'High',
      done: false,
      dueDate: '2026-12-10',
      created: '2026-12-01T08:00:00Z',
    });

    const events = buildLifeCalendarEvents(lc, lh, '2026-12');
    const cathEvt = events.find((e) => e.id === 'cath-2026-12-05');
    assert.ok(cathEvt);
    assert.equal(cathEvt.title, '2 catheterisations'); // total row excluded

    const billEvt = events.find((e) => e.id === 'bill-b1-2026-12');
    assert.ok(billEvt);
    assert.equal(billEvt.date, '2026-12-31');

    const febEvents = buildLifeCalendarEvents(lc, lh, '2026-02');
    const febBill = febEvents.find((e) => e.id === 'bill-b1-2026-02');
    assert.equal(febBill?.date, '2026-02-28'); // clamped to month end

    assert.ok(events.some((e) => e.id === 'vac-v1' && e.title === 'Flu Shot · Anu'));
    assert.ok(events.some((e) => e.id === 'task-t1' && e.date === '2026-12-10'));
  });

  it('emits no fake care alerts on empty diary and surfaces real overdue gap / bills / vaccines / tasks', () => {
    const emptyLc = emptyLifeCare();
    const emptyLh = emptyLifeHub();
    assert.deepEqual(buildLifeNotices(emptyLc, emptyLh, '2026-12-18T12:00'), []);

    emptyLc.data.me.urine.push({
      id: 'u1',
      created: '2026-12-18T06:00:00Z',
      when: '2026-12-18T06:00',
      ml: 300,
      cls: 'routine',
      slot: 0,
    });
    emptyLh.finance.bills.push({ id: 'b1', title: 'Power', amount: 1200, dueDay: 20, category: 'Utilities', paidMonth: '' });
    emptyLh.finance.bills.push({ id: 'b2', title: 'Paid Bill', amount: 500, dueDay: 5, category: 'Utilities', paidMonth: '2026-12' });
    emptyLh.family.vaccines.push({ id: 'v1', memberId: 'm1', name: 'Tetanus', status: 'Overdue' });
    emptyLh.planner.tasks.push({
      id: 't1',
      title: 'Submit lab slip',
      category: 'Health',
      priority: 'High',
      done: false,
      created: '2026-12-18T08:00:00Z',
    });
    emptyLh.planner.tasks.push({
      id: 't2',
      title: 'Normal task',
      category: 'Personal',
      priority: 'Normal',
      done: false,
      created: '2026-12-18T08:00:00Z',
    });

    const notices = buildLifeNotices(emptyLc, emptyLh, '2026-12-18T11:30');
    assert.equal(notices.length, 4);
    assert.ok(notices.some((n) => n.id === 'cath-gap' && n.targetPillar === 'lifecare'));
    assert.ok(notices.some((n) => n.id === 'bill-b1' && n.targetPillar === 'finance'));
    assert.ok(!notices.some((n) => n.id === 'bill-b2'));
    assert.ok(notices.some((n) => n.id === 'vac-v1' && n.targetPillar === 'family'));
    assert.ok(notices.some((n) => n.id === 'task-t1' && n.targetPillar === 'planner'));
  });
});
