/** Admin (or owner) may restore deleted items within 30 days. */
export const RECYCLE_RESTORE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

export function isWithinRestoreWindow(deletedAt?: number, now = Date.now()): boolean {
  if (!deletedAt) return false;
  return now - deletedAt <= RECYCLE_RESTORE_WINDOW_MS;
}

export function getRestoreDeadline(deletedAt: number): Date {
  return new Date(deletedAt + RECYCLE_RESTORE_WINDOW_MS);
}

export function getRestoreDaysRemaining(deletedAt: number, now = Date.now()): number {
  const remainingMs = deletedAt + RECYCLE_RESTORE_WINDOW_MS - now;
  return Math.max(0, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
}

export function formatRestoreDeadlineLabel(deletedAt: number): string {
  if (!isWithinRestoreWindow(deletedAt)) {
    return "Restore period ended (30 days)";
  }
  const days = getRestoreDaysRemaining(deletedAt);
  if (days === 0) return "Restore today — last day";
  if (days === 1) return "1 day left to restore";
  return `${days} days left to restore`;
}
