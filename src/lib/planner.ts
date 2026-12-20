import { addDays } from './calculations';

export function computeHabitStreak(completedDates: string[], asOfDate: string): number {
  const set = new Set(completedDates);
  let cursor = set.has(asOfDate) ? asOfDate : addDays(asOfDate, -1);
  if (!set.has(cursor)) return 0;
  let streak = 0;
  while (set.has(cursor) && streak < 365) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
