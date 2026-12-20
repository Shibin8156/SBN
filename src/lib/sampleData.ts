import type { LifeCareStore } from './types';
import { defaultSettings } from './store';
import { addDays, nowInKolkata } from './calculations';

export function buildSampleMonthStore(): LifeCareStore {
  const today = nowInKolkata().date;
  const settings = defaultSettings();
  const urine: LifeCareStore['data']['me']['urine'] = [];
  const water: LifeCareStore['data']['me']['water'] = [];
  const leak: LifeCareStore['data']['me']['leak'] = [];
  const bowel: LifeCareStore['data']['me']['bowel'] = [];
  const dose: LifeCareStore['data']['me']['dose'] = [];
  const checkin: LifeCareStore['data']['me']['checkin'] = [];

  const mymeds = [
    {
      id: 'med-soli',
      created: '2026-10-01T07:00:00Z',
      _u: 1760000000000,
      name: 'Solifenacin 5 mg',
      dose: '1 tablet',
      times: ['08:00'],
      stock: 22,
      from: 'Urology clinic',
      note: 'Morning tablet',
      taken: [addDays(today, -2), addDays(today, -1), today],
    },
    {
      id: 'med-nitro',
      created: '2026-10-01T07:00:00Z',
      _u: 1760000000000,
      name: 'Nitrofurantoin 100 mg',
      dose: '1 capsule',
      times: ['20:00'],
      stock: 10,
      from: 'Doctor prescription',
      note: 'After dinner',
      taken: [addDays(today, -1)],
    },
  ];

  // Seed 28 days back with realistic gaps (days -18, -11, -5 intentionally have no entries)
  for (let offset = 27; offset >= 0; offset -= 1) {
    if (offset === 18 || offset === 11 || offset === 5) continue; // Unknown days!
    const d = addDays(today, -offset);
    const created = `${d}T07:00:00Z`;
    const slotTimes = ['07:10', '11:05', '15:20', '19:15', '23:25'];
    const mls = [340, 220, 310, 280, 360];

    slotTimes.forEach((hm, idx) => {
      // Simulate an over-target delay on offset 3 afternoon
      const actualHm = offset === 3 && idx === 2 ? '16:15' : hm;
      const mlVal = offset % 4 === 1 && idx === 1 ? 160 : mls[idx] + ((offset * 17 + idx * 23) % 70) - 25;
      urine.push({
        id: `u-${d}-${idx}`,
        created,
        _u: 1760000000000 + offset,
        when: `${d}T${actualHm}`,
        ml: mlVal,
        cls: 'routine',
        slot: idx,
        slotHM: settings.routine[idx],
        delay: offset === 3 && idx === 2 ? 'Out on travel' : '',
        color: offset === 4 ? 'Dark amber' : 'Pale yellow',
        clarity: offset === 4 ? 'Slightly cloudy' : 'Clear',
        urg: offset === 3 && idx === 2 ? 'Moderate' : 'None',
        note: '',
      });
    });

    // Extra catheterisation on some days
    if (offset === 2 || offset === 9) {
      urine.push({
        id: `u-${d}-ex`,
        created,
        _u: 1760000000001 + offset,
        when: `${d}T13:15`,
        ml: 190,
        cls: 'extra',
        slot: null,
        color: 'Pale yellow',
        clarity: 'Clear',
        urg: 'Strong',
        note: 'Felt full early',
      });
    }

    // Water entries
    const drinks: Array<[string, number, string]> = [
      ['07:30', 300, 'Water'],
      ['09:00', 200, 'Tea'],
      ['11:30', 350, 'Water'],
      ['14:00', 300, 'Water'],
      ['16:30', 200, 'Coffee'],
      ['18:45', 300, 'Water'],
      ['21:00', 200, 'Water'],
    ];
    drinks.forEach(([hm, ml, kind], j) => {
      if (offset === 0 && hm > nowInKolkata().hm) return;
      water.push({
        id: `w-${d}-${j}`,
        created,
        _u: 1760000000000 + offset,
        when: `${d}T${hm}`,
        ml,
        kind,
      });
    });

    // Leaks on a few days
    if (offset === 1 || offset === 3 || offset === 7 || offset === 14) {
      leak.push({
        id: `l-${d}-1`,
        created,
        _u: 1760000000000 + offset,
        when: `${d}T12:45`,
        level: offset === 3 ? 'Moderate' : 'Few drops',
        urg: 'Mild',
        felt: 'Dampness noticed',
        act: 'Sitting in wheelchair',
        trigger: offset === 3 ? 'Transfer' : 'Spasm',
        note: 'Midday leak after small 11 AM output',
      });
    }

    // Bowel every 2 days
    if (offset % 2 === 0 && offset > 0) {
      bowel.push({
        id: `b-${d}`,
        created,
        _u: 1760000000000 + offset,
        when: `${d}T08:15`,
        type: 'Type 4 (Smooth)',
        amt: 'Moderate',
        how: 'Suppository',
        wth: 'Usual routine',
      });
    }

    // Medicine doses
    if (offset > 0 || nowInKolkata().hm >= '08:00') {
      dose.push({
        id: `d-${d}-1`,
        created,
        _u: 1760000000000 + offset,
        when: `${d}T08:05`,
        medId: 'med-soli',
        name: 'Solifenacin 5 mg',
        dose: '1 tablet',
      });
    }
    if (offset > 0 && offset <= 5) {
      dose.push({
        id: `d-${d}-2`,
        created,
        _u: 1760000000000 + offset,
        when: `${d}T20:15`,
        medId: 'med-nitro',
        name: 'Nitrofurantoin 100 mg',
        dose: '1 capsule',
      });
    }

    // Fever check-in on offset 4, normal check-in on offset 1
    if (offset === 4) {
      checkin.push({
        id: `c-${d}`,
        created,
        _u: 1760000000000 + offset,
        date: d,
        temp: '38.4',
        tags: ['fever_hot', 'chills_blanket', 'body_pain', 'fever_down_sleep'],
        spasm: 'More than usual',
        note: 'Felt hot around noon, rested after sleep.',
      });
    } else if (offset === 1) {
      checkin.push({
        id: `c-${d}`,
        created,
        _u: 1760000000000 + offset,
        date: d,
        temp: '36.8',
        tags: ['urine_leakage'],
        spasm: 'Usual',
        note: 'Feeling steady.',
      });
    }
  }

  return {
    settings,
    data: {
      me: {
        urine,
        water,
        leak,
        bowel,
        dose,
        mymeds,
        checkin,
        records: [],
        sediment: [
          {
            id: 'sed-1',
            created: `${addDays(today, -4)}T11:30:00Z`,
            _u: 1760000000000,
            when: `${addDays(today, -4)}T11:30`,
            amount: 'Small',
            color: 'White flakes',
            look: 'Cloudy',
            odor: 'Mild',
            note: 'Seen on fever day',
          },
        ],
        notes: [
          {
            id: 'note-1',
            created: `${addDays(today, -2)}T18:00:00Z`,
            _u: 1760000000000,
            date: addDays(today, -2),
            title: 'Questions for urology visit',
            text: 'Ask about 11 AM small volumes and midday leaks.',
          },
        ],
        bible: [
          {
            id: 'bib-1',
            created: `${addDays(today, -1)}T06:30:00Z`,
            _u: 1760000000000,
            date: addDays(today, -1),
            passage: 'Psalm 23:1–3',
            note: 'Quiet morning reading.',
          },
        ],
      },
    },
    profile: 'me',
  };
}
