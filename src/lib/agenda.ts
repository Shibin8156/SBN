import type { LifeCareStore } from './types';
import type { LifeHubStore, PlannerTask } from './lifeTypes';
import {
  formatDurationMin,
  formatTime12,
  getSortedCatheterisations,
  parseWhenToMinutes,
} from './calculations';

export type TaskStage = 'todo' | 'progress' | 'done';

export function getTaskStage(t: PlannerTask): TaskStage {
  if (t.done) return 'done';
  return t.status === 'progress' ? 'progress' : 'todo';
}

export function moveTaskToStage(
  tasks: PlannerTask[],
  taskId: string,
  target: TaskStage
): PlannerTask[] {
  return tasks.map((t) => {
    if (t.id !== taskId) return t;
    return {
      ...t,
      status: target,
      done: target === 'done',
    };
  });
}

export interface LifeCalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  time?: string; // HH:MM
  kind: 'care' | 'bill' | 'vaccine' | 'task';
  detail?: string;
}

export function buildLifeCalendarEvents(
  lifecare: LifeCareStore,
  lifehub: LifeHubStore,
  monthKey: string // YYYY-MM
): LifeCalendarEvent[] {
  const events: LifeCalendarEvent[] = [];
  const [yr, mo] = monthKey.split('-').map(Number);
  const daysInMonth = yr && mo ? new Date(yr, mo, 0).getDate() : 30;

  // 1. LifeCare catheterisation events (summary count per day or individual leaks)
  const cathCounts = new Map<string, number>();
  for (const u of lifecare.data.me.urine) {
    if (u.total || !u.when?.startsWith(monthKey)) continue;
    const d = u.when.slice(0, 10);
    cathCounts.set(d, (cathCounts.get(d) || 0) + 1);
  }
  for (const [d, count] of cathCounts.entries()) {
    events.push({
      id: `cath-${d}`,
      date: d,
      title: `${count} catheterisation${count === 1 ? '' : 's'}`,
      kind: 'care',
      detail: 'LifeCare diary',
    });
  }

  for (const lk of lifecare.data.me.leak) {
    if (!lk.when?.startsWith(monthKey)) continue;
    events.push({
      id: `leak-${lk.id}`,
      date: lk.when.slice(0, 10),
      time: lk.when.slice(11, 16),
      title: `Leak: ${lk.level || 'Recorded'}`,
      kind: 'care',
      detail: formatTime12(lk.when),
    });
  }

  // 2. Monthly Finance Bills (dueDay clamped to month length)
  for (const bill of lifehub.finance.bills) {
    const day = Math.min(Math.max(1, bill.dueDay || 1), daysInMonth);
    const date = `${monthKey}-${String(day).padStart(2, '0')}`;
    const paid = bill.paidMonth === monthKey;
    events.push({
      id: `bill-${bill.id}-${monthKey}`,
      date,
      title: `${bill.title}${paid ? ' (Paid)' : ''}`,
      kind: 'bill',
      detail: `${lifehub.finance.currency} ${bill.amount}`,
    });
  }

  // 3. Family Vaccines due in this month
  for (const v of lifehub.family.vaccines) {
    if (!v.nextDue?.startsWith(monthKey)) continue;
    const member = lifehub.family.members.find((m) => m.id === v.memberId);
    events.push({
      id: `vac-${v.id}`,
      date: v.nextDue,
      title: `${v.name}${member ? ` · ${member.name.split(' ')[0]}` : ''}`,
      kind: 'vaccine',
      detail: v.status,
    });
  }

  // 4. Planner Tasks with dueDate in this month
  for (const t of lifehub.planner.tasks) {
    if (!t.dueDate?.startsWith(monthKey)) continue;
    events.push({
      id: `task-${t.id}`,
      date: t.dueDate,
      title: t.title,
      kind: 'task',
      detail: `${t.category} · ${t.done ? 'Done' : t.priority}`,
    });
  }

  return events.sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
}

export interface LifeNotice {
  id: string;
  title: string;
  detail: string;
  kind: 'care' | 'bill' | 'vaccine' | 'task';
  targetPillar: 'lifecare' | 'finance' | 'family' | 'planner';
}

export function buildLifeNotices(
  lifecare: LifeCareStore,
  lifehub: LifeHubStore,
  nowWhen: string // YYYY-MM-DDTHH:MM
): LifeNotice[] {
  const notices: LifeNotice[] = [];
  const today = nowWhen.slice(0, 10);
  const ym = today.slice(0, 7);

  // 1. Over-target catheterisation gap (only from real logged past entry)
  const pastCaths = getSortedCatheterisations(lifecare).filter((c) => c.when <= nowWhen);
  const lastCath = pastCaths.length > 0 ? pastCaths[pastCaths.length - 1] : null;
  if (lastCath) {
    const m1 = parseWhenToMinutes(lastCath.when);
    const m2 = parseWhenToMinutes(nowWhen);
    const targetMin = (lifecare.settings.targetH || 4) * 60;
    if (m1 !== null && m2 !== null && m2 - m1 > targetMin) {
      notices.push({
        id: 'cath-gap',
        title: `Gap over ${lifecare.settings.targetH || 4}h target`,
        detail: `Last recorded at ${formatTime12(lastCath.when)} (${formatDurationMin(m2 - m1)} ago)`,
        kind: 'care',
        targetPillar: 'lifecare',
      });
    }
  }

  // 2. Unpaid bills for current month
  const unpaidBills = lifehub.finance.bills.filter((b) => b.paidMonth !== ym);
  for (const bill of unpaidBills.slice(0, 3)) {
    notices.push({
      id: `bill-${bill.id}`,
      title: `Bill due: ${bill.title}`,
      detail: `Due day ${bill.dueDay} · ${lifehub.finance.currency} ${bill.amount}`,
      kind: 'bill',
      targetPillar: 'finance',
    });
  }

  // 3. Family vaccines overdue or due soon
  const dueVacs = lifehub.family.vaccines.filter(
    (v) => v.status === 'Overdue' || v.status === 'Due soon'
  );
  for (const v of dueVacs.slice(0, 3)) {
    const member = lifehub.family.members.find((m) => m.id === v.memberId);
    notices.push({
      id: `vac-${v.id}`,
      title: `${v.status}: ${v.name}`,
      detail: member ? `For ${member.name}` : 'Family health record',
      kind: 'vaccine',
      targetPillar: 'family',
    });
  }

  // 4. Open high-priority tasks
  const highTasks = lifehub.planner.tasks.filter((t) => !t.done && t.priority === 'High');
  for (const t of highTasks.slice(0, 2)) {
    notices.push({
      id: `task-${t.id}`,
      title: t.title,
      detail: `High priority · ${t.category}`,
      kind: 'task',
      targetPillar: 'planner',
    });
  }

  return notices;
}
