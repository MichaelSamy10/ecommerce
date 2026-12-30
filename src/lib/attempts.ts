/** Sign-in pauses for 15 minutes after 5 failures in 15 minutes (FR-018). */
export const MAX_TRIES = 5;
export const PAUSE_MINUTES = 15;
const WINDOW = PAUSE_MINUTES * 60_000;

export type Attempts = { tries: Date[]; pausedUntil: Date | null };

/**
 * Counts a try before its password is checked: the fifth one starts the pause, and a right password
 * clears it all. Counting first means many tries sent at the same moment can't slip past the limit.
 */
export function countTry(state: Attempts, now: Date): { allowed: true; next: Attempts } | { allowed: false; minutes: number } {
  if (state.pausedUntil && state.pausedUntil > now) {
    return { allowed: false, minutes: Math.ceil((state.pausedUntil.getTime() - now.getTime()) / 60_000) };
  }
  const tries = [...state.tries.filter((t) => now.getTime() - t.getTime() < WINDOW), now];
  return { allowed: true, next: { tries, pausedUntil: tries.length >= MAX_TRIES ? new Date(now.getTime() + WINDOW) : null } };
}
