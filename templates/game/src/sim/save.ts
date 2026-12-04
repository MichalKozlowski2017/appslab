/** What the game remembers. Moments are milliseconds, days are "2026-12-04": clock.test.ts finds both by itself. */
export interface Save {
  /** The first start of the game. */
  started: number;
  /** The last time the game was open. */
  seen: number;
}

export const newSave = (now: number): Save => ({ started: now, seen: now });

/**
 * Call it with the save read from the phone and whenever the game comes back to the front. A phone clock that was ahead
 * leaves dates in the future, and they block rewards and limits until that day comes: bring every such date back.
 */
export function visit(save: Save, now: number): void {
  save.started = Math.min(save.started, now);
  save.seen = now;
}
