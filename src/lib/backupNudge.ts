const LAST_BACKUP_KEY = 'lifeos_last_backup_at';
const DISMISSED_UNTIL_KEY = 'lifeos_backup_dismissed_at';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function getLastBackupAt(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

export function markBackupCompleted(iso = new Date().toISOString()): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(LAST_BACKUP_KEY, iso);
    localStorage.removeItem(DISMISSED_UNTIL_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function dismissBackupNudgeForWeek(nowMs = Date.now()): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(DISMISSED_UNTIL_KEY, new Date(nowMs + SEVEN_DAYS_MS).toISOString());
  } catch {
    // Ignore storage errors
  }
}

export function shouldShowBackupNudge(
  isSignedIn: boolean,
  totalRecords: number,
  nowMs = Date.now()
): boolean {
  if (isSignedIn || totalRecords < 5) return false;
  try {
    if (typeof localStorage === 'undefined') return false;
    const dismissedUntil = localStorage.getItem(DISMISSED_UNTIL_KEY);
    if (dismissedUntil) {
      const untilMs = Date.parse(dismissedUntil);
      if (Number.isFinite(untilMs) && untilMs > nowMs) return false;
    }
    const lastBackup = localStorage.getItem(LAST_BACKUP_KEY);
    if (!lastBackup) return true;
    const lastMs = Date.parse(lastBackup);
    if (!Number.isFinite(lastMs)) return true;
    return nowMs - lastMs >= SEVEN_DAYS_MS;
  } catch {
    return false;
  }
}

export function daysSinceLastBackup(nowMs = Date.now()): number | null {
  const last = getLastBackupAt();
  if (!last) return null;
  const ms = Date.parse(last);
  if (!Number.isFinite(ms)) return null;
  return Math.max(0, Math.floor((nowMs - ms) / (24 * 60 * 60 * 1000)));
}
