import type { CalmLifeState } from './calmLifeTypes';

export const CALM_STORAGE_KEY = 'lifeos_calm_state_v1';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

export function buildDefaultCalmState(profileName = 'Shibin'): CalmLifeState {
  const today = todayIso();
  const seededPixels: number[] = [];
  for (let i = 0; i < 336; i++) {
    const v = ((i * 37 + 13) % 11);
    if (v === 0) seededPixels.push(1);
    else if (v === 1 || v === 2) seededPixels.push(2);
    else if (v === 3 || v === 4) seededPixels.push(3);
    else if (v === 5 || v === 6 || v === 7) seededPixels.push(4);
    else seededPixels.push(5);
  }

  return {
    profileName: profileName || 'Shibin',
    dayBlocks: [
      { id: 'b1', title: 'Write chapter 3', startHour: 15.5, durationHours: 1.5, category: 'Work', color: '#2563eb', colorEnd: '#38bdf8', location: 'Desk' },
      { id: 'b2', title: 'Inbox + admin', startHour: 17.0, durationHours: 0.75, category: 'Life', color: '#f59e0b', colorEnd: '#fbbf24', location: 'Home' },
      { id: 'b3', title: 'Evening walk', startHour: 18.25, durationHours: 1.0, category: 'Health', color: '#ec4899', colorEnd: '#fb7185', location: 'Park' },
      { id: 'b4', title: 'Read + wind down', startHour: 20.5, durationHours: 1.0, category: 'Reading', color: '#1e293b', colorEnd: '#475569', location: 'Bedroom' },
    ],
    tasks: [
      { id: 't1', title: 'Finish the pitch-deck story', category: 'Work', durationLabel: '45m', topThree: true, done: false, dueDate: today },
      { id: 't2', title: 'Send invoice to Northwind', category: 'Money', durationLabel: '10m', topThree: true, done: true, dueDate: today },
      { id: 't3', title: 'Book dental check-up', category: 'Health', durationLabel: '15m', topThree: true, done: false, dueDate: today },
      { id: 't4', title: 'Reply to family about weekend trip', category: 'Life', durationLabel: '10m', topThree: false, done: false, dueDate: today },
      { id: 't5', title: 'Order printer ink & supplies', category: 'Home', durationLabel: '5m', topThree: false, done: false, dueDate: today },
      { id: 't6', title: 'Outline next week priorities', category: 'Work', durationLabel: '30m', topThree: false, done: false, dueDate: today },
      { id: 't7', title: 'Water balcony plants', category: 'Home', durationLabel: '5m', topThree: false, done: true, dueDate: today },
    ],
    habits: [
      { id: 'h1', name: 'Water', subtitle: '8 glasses', color: '#38bdf8', icon: 'water', streak: 6, weekDone: [true, true, true, true, true, true, false] },
      { id: 'h2', name: 'Read', subtitle: '20 pages', color: '#8b5cf6', icon: 'read', streak: 5, weekDone: [true, false, true, true, true, true, false] },
      { id: 'h3', name: 'Move', subtitle: '30 minutes', color: '#10b981', icon: 'move', streak: 4, weekDone: [true, true, false, true, true, false, false] },
      { id: 'h4', name: 'Breathe', subtitle: '5 min calm', color: '#f59e0b', icon: 'breathe', streak: 7, weekDone: [true, true, true, true, true, true, false] },
      { id: 'h5', name: 'Journal', subtitle: '3 good things', color: '#ec4899', icon: 'journal', streak: 2, weekDone: [false, true, false, true, true, false, false] },
      { id: 'h6', name: 'Sleep by 11', subtitle: 'Lights out', color: '#6366f1', icon: 'sleep', streak: 3, weekDone: [true, true, false, false, true, true, false] },
    ],
    focusSessionsToday: 2,
    focusGoalToday: 6,
    focusMinutesToday: 50,
    weekFocusCounts: [2, 3, 2, 4, 2, 5, 2],
    todayMood: 4,
    weekMoods: [4, 4, 5, 4, 4, 3, 4],

    events: [
      { id: 'e1', title: 'Morning walk', date: today, time: '07:00', location: 'Riverside loop', category: 'Health', source: "Today's plan" },
      { id: 'e2', title: 'Deep work: priorities', date: today, time: '09:00', location: 'Home desk', category: 'Work', source: "Today's plan" },
      { id: 'e3', title: 'Physio / review', date: today, time: '12:15', location: 'Clinic', category: 'Health', source: 'Health' },
      { id: 'e4', title: 'Lunch with family', date: today, time: '13:30', location: 'Home', category: 'Family', source: 'Family' },
      { id: 'e5', title: 'Write chapter 3', date: today, time: '15:30', location: 'Desk', category: 'Work', source: "Today's plan" },
      { id: 'e6', title: 'Phone bill due', date: addDaysIso(2), time: '09:00', location: 'Auto-pay check', category: 'Money', source: 'Money' },
      { id: 'e7', title: 'Family dinner', date: addDaysIso(4), time: '19:30', location: 'Dining room', category: 'Family', source: 'Family' },
      { id: 'e8', title: 'Specialist check-up', date: addDaysIso(6), time: '10:30', location: 'Hospital', category: 'Health', source: 'Health' },
      { id: 'e9', title: 'Weekend trip packing', date: addDaysIso(12), time: '18:00', location: 'Home', category: 'Trips', source: 'Plans' },
    ],

    goals: [
      {
        id: 'g1',
        title: 'Build steady health routine',
        label: 'Health routine',
        category: 'Health',
        color: '#10b981',
        milestones: [
          { id: 'm1', title: 'Hit hydration goal 5 days/week', done: true },
          { id: 'm2', title: 'Complete daily cath routine on schedule', done: true },
          { id: 'm3', title: 'Log symptoms & check-ins for 30 days', done: true },
          { id: 'm4', title: 'Bring clean PDF report to doctor', done: true },
          { id: 'm5', title: 'Review monthly trends', done: false },
        ],
      },
      {
        id: 'g2',
        title: 'Write the first draft',
        label: 'First draft',
        category: 'Creative',
        color: '#6366f1',
        milestones: [
          { id: 'm6', title: 'Outline all 10 chapters', done: true },
          { id: 'm7', title: 'Finish chapters 1–3', done: true },
          { id: 'm8', title: 'Reach 25,000 words', done: false },
          { id: 'm9', title: 'First full edit pass', done: false },
          { id: 'm10', title: 'Share with beta reader', done: false },
        ],
      },
      {
        id: 'g3',
        title: 'Emergency & travel fund',
        label: 'Travel fund',
        category: 'Money',
        color: '#0ea5e9',
        milestones: [
          { id: 'm11', title: 'Automate monthly transfer', done: true },
          { id: 'm12', title: 'Reach 25% of target', done: true },
          { id: 'm13', title: 'Reach 50% of target', done: false },
          { id: 'm14', title: 'Book tickets early', done: false },
        ],
      },
      {
        id: 'g4',
        title: 'Learn Spanish basics',
        label: 'Spanish',
        category: 'Learning',
        color: '#ec4899',
        milestones: [
          { id: 'm15', title: 'Core greetings & travel phrases', done: true },
          { id: 'm16', title: '100 everyday vocabulary cards', done: false },
          { id: 'm17', title: 'Hold a 5-min conversation', done: false },
        ],
      },
    ],
    trips: [
      {
        id: 'tr1',
        title: 'Coastal weekend getaway',
        date: addDaysIso(22),
        location: 'Goa',
        note: 'Pack medical kit, backup supplies, chargers and sunscreen.',
        checklist: [
          { id: 'tc1', label: 'Pack extra catheters & wipes', done: true },
          { id: 'tc2', label: 'Carry prescriptions & Emergency Card', done: false },
          { id: 'tc3', label: 'Confirm hotel accessibility', done: true },
        ],
      },
    ],
    monthlyMilestones: [1, 2, 1, 3, 2, 2, 1, 3, 2, 2, 1, 4],

    waterGlasses: 3,
    waterGoalGlasses: 8,
    lastWaterTime: '08:50',
    stepsToday: 4280,
    stepsGoal: 8000,
    weekSteps: [5400, 6100, 4800, 7200, 5900, 6800, 4280],
    sleepStartHour: 23.25,
    sleepEndHour: 6.75,
    weekSleepHours: [7.2, 6.8, 7.6, 8.0, 6.9, 7.4, 7.5],
    gymTitle: 'Upper body + core',
    gymExercises: [
      { id: 'ex1', name: 'Push-ups', detail: '3 × 12 reps · Chest, Arms', muscles: ['chest', 'arms'], sets: [true, true, true] },
      { id: 'ex2', name: 'Dumbbell press', detail: '3 × 10 × 8 kg · Shoulders, Arms', muscles: ['shoulders', 'arms'], sets: [true, false, false] },
      { id: 'ex3', name: 'Bent-over row', detail: '3 × 12 × 10 kg · Upper back, Arms', muscles: ['back', 'arms'], sets: [false, false, false] },
      { id: 'ex4', name: 'Plank', detail: '3 × 45 sec · Core', muscles: ['core'], sets: [false, false, false] },
      { id: 'ex5', name: 'Seated leg raises', detail: '2 × 12 reps · Core, Legs', muscles: ['core', 'legs'], sets: [false, false] },
    ],
    plate: { vegetables: 1, proteins: 1, grains: 1, fruit: 0 },
    meals: [
      { day: 'MON', meal: 'Lentil soup' },
      { day: 'TUE', meal: 'Chickpea curry' },
      { day: 'WED', meal: 'Pasta primavera' },
      { day: 'THU', meal: 'Salmon + greens' },
      { day: 'FRI', meal: 'Veggie tacos' },
      { day: 'SAT', meal: 'Shakshuka' },
      { day: 'SUN', meal: 'Roast + veg' },
    ],
    groceries: [
      { id: 'gr1', name: 'Avocados', checked: false },
      { id: 'gr2', name: 'Broccoli', checked: false },
      { id: 'gr3', name: 'Chickpeas', checked: false },
      { id: 'gr4', name: 'Courgette', checked: false },
      { id: 'gr5', name: 'Onions', checked: true },
      { id: 'gr6', name: 'Pasta', checked: false },
      { id: 'gr7', name: 'Black beans', checked: false },
      { id: 'gr8', name: 'Carrots', checked: true },
      { id: 'gr9', name: 'Coconut milk', checked: false },
      { id: 'gr10', name: 'Lemons', checked: false },
      { id: 'gr11', name: 'Parmesan', checked: false },
      { id: 'gr12', name: 'Tomatoes', checked: true },
    ],

    monthlyBudget: 2400,
    dailyBudget: 60,
    categorySpend: [
      { category: 'Home', amount: 840, color: '#3b82f6' },
      { category: 'Food', amount: 425, color: '#f59e0b' },
      { category: 'Fun', amount: 210, color: '#ec4899' },
      { category: 'Shopping', amount: 185, color: '#8b5cf6' },
      { category: 'Transport', amount: 120, color: '#10b981' },
      { category: 'Health', amount: 90, color: '#0ea5e9' },
    ],
    receipts: [
      { id: 'r1', title: 'Morning coffee', amount: 4.5, category: 'Food', date: today, time: '08:40' },
      { id: 'r2', title: 'Metro card top-up', amount: 10.0, category: 'Transport', date: today, time: '09:15' },
      { id: 'r3', title: 'Pharmacy refill', amount: 13.5, category: 'Health', date: today, time: '11:20' },
    ],
    bills: [
      { id: 'bi1', title: 'Phone', amount: 28, dueDay: 21, category: 'Utility', paid: false, color: '#3b82f6' },
      { id: 'bi2', title: 'Electricity', amount: 64, dueDay: 23, category: 'Utility', paid: false, color: '#f59e0b' },
      { id: 'bi3', title: 'Gym', amount: 35, dueDay: 26, category: 'Health', paid: false, color: '#10b981' },
      { id: 'bi4', title: 'Internet', amount: 42, dueDay: 28, category: 'Utility', paid: false, color: '#6366f1' },
      { id: 'bi5', title: 'Spotify', amount: 11, dueDay: 19, category: 'Media', paid: true, color: '#22c55e' },
      { id: 'bi6', title: 'Cloud storage', amount: 3, dueDay: 30, category: 'Tech', paid: false, color: '#0ea5e9' },
    ],
    jars: [
      { id: 'j1', title: 'Goa trip', saved: 2010, target: 3000, monthlyAdd: 300, targetDate: 'May 2027', color: '#38bdf8', accent: '#0284c7' },
      { id: 'j2', title: 'New laptop', saved: 840, target: 1800, monthlyAdd: 200, targetDate: 'Jun 2027', color: '#a78bfa', accent: '#7c3aed' },
      { id: 'j3', title: 'Rainy-day fund', saved: 3960, target: 6000, monthlyAdd: 400, targetDate: 'Oct 2027', color: '#34d399', accent: '#059669' },
    ],
    sixMonthSpend: [
      { month: 'Jul', spent: 2050, budget: 2400 },
      { month: 'Aug', spent: 2210, budget: 2400 },
      { month: 'Sep', spent: 1940, budget: 2400 },
      { month: 'Oct', spent: 2180, budget: 2400 },
      { month: 'Nov', spent: 2310, budget: 2400 },
      { month: 'Dec', spent: 1870, budget: 2400 },
    ],

    familyMembers: [
      { id: 'fm1', name: profileName || 'Shibin', avatarBg: '#fce7f3', color: '#ec4899', initial: (profileName || 'S')[0].toUpperCase(), helpedCount: 7 },
      { id: 'fm2', name: 'Arjun', avatarBg: '#dbeafe', color: '#3b82f6', initial: 'A', helpedCount: 5 },
      { id: 'fm3', name: 'Kiki', avatarBg: '#ede9fe', color: '#8b5cf6', initial: 'K', helpedCount: 4 },
      { id: 'fm4', name: 'Rosa', avatarBg: '#fef3c7', color: '#f59e0b', initial: 'R', helpedCount: 6 },
    ],
    turns: [
      { id: 'tn1', title: 'Pharmacy run', lastBy: 'Shibin', nextBy: 'Arjun', dueDate: 'Tomorrow', color: '#3b82f6' },
      { id: 'tn2', title: 'Dinner prep', lastBy: 'Rosa', nextBy: 'Shibin', dueDate: 'Today', color: '#f59e0b' },
      { id: 'tn3', title: 'Dishes', lastBy: 'Arjun', nextBy: 'Kiki', dueDate: 'Tonight', color: '#10b981' },
      { id: 'tn4', title: 'Bins out', lastBy: 'Kiki', nextBy: 'Rosa', dueDate: 'Wed', color: '#8b5cf6' },
    ],
    birthdays: [
      {
        id: 'bd1',
        name: 'Ana',
        dateLabel: '28 Dec',
        daysAway: 9,
        turning: 34,
        gifts: [
          { id: 'gf1', text: 'Ceramics class voucher', done: false },
          { id: 'gf2', text: 'Book a table for dinner', done: false },
          { id: 'gf3', text: 'Handwritten card', done: true },
        ],
      },
      { id: 'bd2', name: 'Kiki', dateLabel: '14 Jan', daysAway: 26, turning: 9, gifts: [] },
      { id: 'bd3', name: 'Rosa', dateLabel: '2 Mar', daysAway: 73, turning: 71, gifts: [] },
    ],
    sharedList: [
      { id: 'sl1', text: 'Fix the wobbly chair', assignee: 'Arjun', listType: 'chores', done: false },
      { id: 'sl2', text: 'Book the boiler service', assignee: 'Shibin', listType: 'chores', done: false },
      { id: 'sl3', text: 'Fold the laundry', assignee: 'Rosa', listType: 'chores', done: false },
      { id: 'sl4', text: 'Tidy living room', assignee: 'Kiki', listType: 'chores', done: true },
      { id: 'sl5', text: 'Oat milk & berries', assignee: 'Shibin', listType: 'groceries', done: false },
    ],
    contacts: [
      { id: 'ct1', name: 'Mum', daysSince: 3, color: '#ec4899', note: 'Call about Sunday lunch' },
      { id: 'ct2', name: 'Leo', daysSince: 7, color: '#3b82f6', note: 'Check on new job' },
      { id: 'ct3', name: 'Sam', daysSince: 14, color: '#f59e0b', note: 'Share trip photos' },
      { id: 'ct4', name: 'Priya', daysSince: 5, color: '#10b981', note: 'Send recipe link' },
    ],
    plants: [
      { id: 'pl1', name: 'Minty', kind: 'fern', daysUntilWater: 0, intervalDays: 3, color: '#10b981' },
      { id: 'pl2', name: 'Spike', kind: 'cactus', daysUntilWater: 4, intervalDays: 10, color: '#22c55e' },
      { id: 'pl3', name: 'Fernanda', kind: 'monstera', daysUntilWater: 0, intervalDays: 4, color: '#059669' },
      { id: 'pl4', name: 'Ivy', kind: 'ivy', daysUntilWater: 2, intervalDays: 5, color: '#16a34a' },
    ],
    wheelOptions: ['Dishes', 'Laundry', 'Vacuum', 'Groceries', 'Bins out', 'Cook dinner'],

    books: [
      { id: 'bk1', title: 'The Lantern Keeper', author: 'E. Vance', pages: 320, currentPage: 142, status: 'reading', color: '#3b82f6', accent: '#60a5fa', chapter: 'Chapter 11 · 178 pages left' },
      { id: 'bk2', title: 'Atomic Habits', author: 'J. Clear', pages: 306, currentPage: 306, status: 'read', color: '#f59e0b', accent: '#fbbf24' },
      { id: 'bk3', title: 'Deep Work', author: 'C. Newport', pages: 296, currentPage: 296, status: 'read', color: '#10b981', accent: '#34d399' },
      { id: 'bk4', title: 'Paper Moons', author: 'M. Osei', pages: 280, currentPage: 0, status: 'want', color: '#8b5cf6', accent: '#a78bfa' },
      { id: 'bk5', title: 'Small Rooms', author: 'L. Park', pages: 240, currentPage: 0, status: 'want', color: '#ec4899', accent: '#f472b6' },
      { id: 'bk6', title: 'Atlas of Care', author: 'D. Rao', pages: 350, currentPage: 350, status: 'read', color: '#0ea5e9', accent: '#38bdf8' },
      { id: 'bk7', title: 'Quiet Focus', author: 'N. Lin', pages: 220, currentPage: 220, status: 'read', color: '#6366f1', accent: '#818cf8' },
      { id: 'bk8', title: 'Salt & Stone', author: 'H. Kim', pages: 310, currentPage: 0, status: 'want', color: '#ef4444', accent: '#f87171' },
    ],
    readingGoal: 24,
    pagesLast14: [18, 22, 0, 30, 15, 25, 40, 12, 28, 34, 16, 20, 35, 24],
    flashcards: [
      { id: 'fc1', language: 'Spanish', prompt: 'The library is open until nine.', answer: 'La biblioteca está abierta hasta las nueve.', example: 'Vamos antes de las nueve.', lesson: 'Lesson 24 · Everyday places' },
      { id: 'fc2', language: 'Spanish', prompt: 'I need a glass of water, please.', answer: 'Necesito un vaso de agua, por favor.', example: 'Hace mucho calor hoy.', lesson: 'Lesson 24 · Everyday places' },
      { id: 'fc3', language: 'Spanish', prompt: 'See you tomorrow morning.', answer: 'Nos vemos mañana por la mañana.', example: '¡Descansa bien!', lesson: 'Lesson 25 · Greetings' },
    ],
    flashcardWeek: [true, true, true, false, true, true, false],
    flashcardStreak: 14,

    threeGoodThings: ['', '', ''],
    journalEntries: [
      { id: 'je1', title: 'The deck finally has a spine', date: today, mood: 4, body: 'Moved the quiet morning routine to the top and everything clicked into place. Felt calm all day.', tags: ['#work', '#win'] },
      { id: 'je2', title: 'Slow evening', date: addDaysIso(-2), mood: 5, body: 'Kept my routine on time, drank plenty of water, and took a short walk in the breeze. Early night.', tags: ['#health', '#weekend'] },
      { id: 'je3', title: 'Market with family', date: addDaysIso(-5), mood: 4, body: 'Picked up fresh oranges and cooked a simple meal together. Really grateful for quiet laughter.', tags: ['#friends', '#win'] },
      { id: 'je4', title: 'Saying no kindly', date: addDaysIso(-8), mood: 4, body: 'Protected my afternoon rest window instead of rushing. Felt much steadier for the rest of the evening.', tags: ['#boundaries', '#writing'] },
    ],
    moodLast30: [3, 4, 4, 3, 5, 4, 4, 2, 3, 4, 5, 5, 4, 3, 4, 4, 5, 4, 3, 4, 5, 4, 4, 3, 4, 5, 4, 4, 3, 4],
    pixelYearMoods: seededPixels,
    gardenFlowers: [
      { day: 0, color: '#ec4899', height: 58 },
      { day: 1, color: '#8b5cf6', height: 68 },
      { day: 2, color: '#f59e0b', height: 52 },
      { day: 3, color: '#3b82f6', height: 74 },
      { day: 4, color: '#ef4444', height: 60 },
      { day: 5, color: '#ec4899', height: 78 },
      { day: 6, color: '#a855f7', height: 64 },
    ],

    scratchpad: '• Questions for next doctor review\n• Order extra backup supplies\n• Weekend family dinner ideas',

    dashboardSections: {
      schedule: true,
      tasks: true,
      healthReminders: true,
      medReminders: true,
      cathReminders: true,
      bowelReminders: true,
      waterStatus: true,
      upcomingBills: true,
      appointments: true,
      familyEvents: true,
      learningGoals: true,
      quickNotes: true,
      emergencyContacts: true,
      completionPct: true,
    },
    routineItems: [
      { id: 'rt1', title: 'Wake-up & morning stretch', kind: 'wakeup', time: '06:30', status: 'completed', repeat: 'daily' },
      { id: 'rt2', title: 'Toilet routine', kind: 'toilet', time: '06:45', status: 'completed', repeat: 'daily' },
      { id: 'rt3', title: 'Morning physiotherapy', kind: 'morning_therapy', time: '07:15', status: 'completed', repeat: 'daily' },
      { id: 'rt4', title: 'Breakfast & medicines', kind: 'breakfast', time: '08:00', status: 'completed', repeat: 'daily' },
      { id: 'rt5', title: 'Catheterisation reminder', kind: 'cath', time: '10:00', status: 'pending', repeat: 'daily' },
      { id: 'rt6', title: 'Water break (+250 ml)', kind: 'water', time: '11:00', status: 'pending', repeat: 'daily' },
      { id: 'rt7', title: 'Focused work / personal block', kind: 'work', time: '11:30', status: 'pending', repeat: 'daily' },
      { id: 'rt8', title: 'Bathing & skin inspection', kind: 'bathing', time: '16:30', status: 'pending', repeat: 'daily' },
      { id: 'rt9', title: 'Evening therapy & posture reset', kind: 'evening_therapy', time: '17:30', status: 'pending', repeat: 'daily' },
      { id: 'rt10', title: 'Prayer time', kind: 'prayer', time: '19:00', status: 'pending', repeat: 'daily' },
      { id: 'rt11', title: 'Dinner', kind: 'dinner', time: '20:00', status: 'pending', repeat: 'daily' },
      { id: 'rt12', title: 'Sleep preparation', kind: 'sleep_prep', time: '22:15', status: 'pending', repeat: 'daily' },
      { id: 'rt13', title: 'Bedtime', kind: 'bedtime', time: '23:00', status: 'pending', repeat: 'daily' },
    ],
    medications: [
      { id: 'med1', name: 'Vitamin D3', dosage: '1000 IU', frequency: 'Once daily', reminderTime: '08:30', foodTiming: 'after', startDate: addDaysIso(-30), endDate: addDaysIso(60), status: 'taken', refillDate: addDaysIso(14), notes: 'Morning with breakfast' },
      { id: 'med2', name: 'Baclofen (sample)', dosage: '10 mg', frequency: 'Twice daily', reminderTime: '20:30', foodTiming: 'after', startDate: addDaysIso(-20), endDate: addDaysIso(40), status: 'pending', refillDate: addDaysIso(8), notes: 'Replace with your prescribed dose' },
    ],
    therapyReminders: [
      { id: 'th1', kind: 'physiotherapy', title: 'Morning physiotherapy', time: '07:15', frequency: 'Daily', doneToday: true },
      { id: 'th2', kind: 'stretching', title: 'Gentle leg & hip stretching', time: '12:00', frequency: 'Daily', doneToday: false },
      { id: 'th3', kind: 'pressure', title: 'Pressure-sore relief shift', time: '14:00', frequency: 'Every 2h', doneToday: false },
      { id: 'th4', kind: 'skin', title: 'Daily skin inspection', time: '16:45', frequency: 'Daily', doneToday: false },
      { id: 'th5', kind: 'posture', title: 'Sitting-position check', time: '18:00', frequency: 'Daily', doneToday: false },
      { id: 'th6', kind: 'rest', title: 'Afternoon rest window', time: '15:00', frequency: 'Daily', doneToday: false },
    ],
    medicalVitals: [
      { id: 'vt1', date: today, time: '08:15', bpSystolic: 118, bpDiastolic: 76, temperatureC: 36.6, sleepQuality: 4, energyLevel: 4, painLevel: 1, acidityBurning: false, headache: false, constipation: false, note: 'Steady morning' },
    ],
    medicalDirectory: [
      { id: 'md1', kind: 'doctor', title: 'Dr. Nair (Urology)', subtitle: 'Primary specialist', phone: '+91 98000 00001', notes: 'Follow-up review every 3 months' },
      { id: 'md2', kind: 'hospital', title: 'City Care Hospital', subtitle: 'Main clinic & emergency', phone: '+91 484 000 0000', notes: 'Emergency wing open 24/7' },
    ],
    emergencyProfile: {
      fullName: profileName || 'Shibin',
      bloodGroup: 'O+',
      allergies: 'Update any known allergies',
      conditions: 'Personal health tracking profile (edit anytime)',
      doctorName: 'Dr. Nair',
      doctorPhone: '+91 98000 00001',
      hospitalName: 'City Care Hospital',
      notes: 'Carry current prescriptions & cath supplies when travelling.',
    },
    monthlyIncome: 3800,
    creditCards: [
      { id: 'cc1', name: 'Everyday Rewards Card', creditLimit: 5000, outstanding: 820, minimumDue: 45, statementDate: 5, dueDate: 25, paymentStatus: 'due', annualFeeDate: '2027-06-01', rewards: '2% cashback on groceries & pharmacy' },
    ],
    loans: [
      { id: 'ln1', name: 'Laptop EMI', principal: 1200, annualRatePct: 10.5, tenureMonths: 12, paidMonths: 5 },
    ],
    subscriptions: [
      { id: 'sb1', name: 'Cloud Storage', amount: 3, cycle: 'monthly', nextDueDate: addDaysIso(11) },
      { id: 'sb2', name: 'Music Plan', amount: 11, cycle: 'monthly', nextDueDate: addDaysIso(19) },
    ],
    documents: [
      { id: 'dc1', title: 'Health Insurance Policy', category: 'Insurance documents', folder: 'Insurance', expiryDate: addDaysIso(140), renewalReminder: addDaysIso(110), notes: 'Policy number stored offline in safe', locked: true, createdAt: today },
      { id: 'dc2', title: 'Latest Urology Summary', category: 'Medical documents', folder: 'Medical', notes: 'Bring to next review', locked: true, createdAt: today },
      { id: 'dc3', title: 'Laptop Purchase Invoice', category: 'Laptop and phone invoices', folder: 'Warranties', expiryDate: addDaysIso(280), notes: '2-year warranty', locked: false, createdAt: today },
    ],
    familyProfiles: [
      { id: 'fp1', name: 'Mum', relation: 'Parent', phone: '+91 98000 11111', birthday: '1965-05-12', isEmergency: true, notes: 'Primary emergency contact' },
      { id: 'fp2', name: 'Dad', relation: 'Parent', phone: '+91 98000 22222', birthday: '1962-09-03', isEmergency: true },
      { id: 'fp3', name: 'Ana', relation: 'Sibling', phone: '+91 98000 33333', birthday: '1992-12-28', giftReminder: 'Ceramics class voucher' },
    ],
    homeAppliances: [
      { id: 'ha1', name: 'Inverter AC (Bedroom)', purchaseDate: '2025-04-10', warrantyExpiry: '2027-04-10', maintenanceReminder: addDaysIso(45), serviceContact: 'Service Desk · 1800-000-111', electricityNote: 'Clean filter every 2 months' },
      { id: 'ha2', name: 'Water Purifier', purchaseDate: '2024-11-05', warrantyExpiry: '2026-11-05', maintenanceReminder: addDaysIso(15), repairHistory: 'Membrane changed 2026-01' },
    ],
    homeIdeas: [
      { id: 'hi1', title: 'Install grab bar near shower', kind: 'idea', estimatedCost: 60, done: false, note: 'Extra bathroom safety' },
    ],
    vehicles: [
      {
        id: 'vh1',
        name: 'Family Car',
        registration: 'KL-07-XX-0000',
        insuranceExpiry: addDaysIso(95),
        pollutionExpiry: addDaysIso(38),
        serviceReminder: addDaysIso(60),
        tyreReminder: addDaysIso(180),
        accessories: 'Dashcam, tyre inflator, first-aid kit',
        serviceHistory: 'Oil & filter changed at 32,000 km',
        expenses: [
          { id: 've1', date: addDaysIso(-4), kind: 'fuel', amount: 48, note: 'Full tank' },
        ],
      },
    ],
    notesVault: [
      { id: 'nv1', type: 'Health observation', title: 'Morning hydration feels better', body: 'Drinking two steady glasses before 10:00 helped keep urine pale yellow.', tags: ['#health', '#water'], pinned: true, locked: false, createdAt: today },
      { id: 'nv2', type: 'Gratitude note', title: 'Quiet family dinner', body: 'Grateful for an unhurried evening and helpful family support.', tags: ['#family', '#gratitude'], pinned: false, locked: false, createdAt: addDaysIso(-2) },
    ],
    watchlist: [
      { id: 'wl1', title: 'The Secret Life of Walter Mitty', kind: 'Movie', watched: false },
      { id: 'wl2', title: 'Chef', kind: 'Movie', watched: false },
      { id: 'wl3', title: 'Our Planet', kind: 'Series', watched: true },
    ],
  };
}

export function loadCalmState(profileName = 'Shibin'): CalmLifeState {
  if (typeof window === 'undefined') return buildDefaultCalmState(profileName);
  try {
    const raw = window.localStorage.getItem(CALM_STORAGE_KEY);
    if (!raw) return buildDefaultCalmState(profileName);
    const parsed = JSON.parse(raw) as Partial<CalmLifeState>;
    const defaults = buildDefaultCalmState(profileName);
    return {
      ...defaults,
      ...parsed,
      dashboardSections: { ...defaults.dashboardSections!, ...(parsed.dashboardSections || {}) },
      emergencyProfile: { ...defaults.emergencyProfile!, ...(parsed.emergencyProfile || {}) },
    };
  } catch {
    return buildDefaultCalmState(profileName);
  }
}

export function saveCalmState(state: CalmLifeState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CALM_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}
