/**
 * The ghost (test of 2026-12-01, docs/na-litere-model.md): a rival round played next to yours. For the test it is a
 * bot, always labelled as a bot: per column it either knows an answer (mostly a popular one) or not, and stamps it
 * after a think time plus typing time. Later the same shape can come from recorded rounds of real players.
 */
import type { Rng } from '@appslab/core';
import type { Answer, LetterIndex } from './dictionary.ts';

export interface GhostColumn {
  answer: Answer | null;
  /** Seconds after the start when the ghost stamps this column (Infinity when it does not). */
  at: number;
}

export interface Ghost {
  columns: GhostColumn[];
  /** Seconds when every column was stamped (Infinity when the ghost does not fill the sheet). */
  filledAt: number;
}

export interface GhostProfile {
  /** Chance to know an answer for a column. */
  knows: number;
  /** Answers are picked among this many most popular ones. */
  breadth: number;
  /** Think time per column in seconds (min, max). */
  think: [number, number];
  /** Typing speed in letters per second. */
  speed: number;
}

/** A decent everyday player: mostly popular answers, now and then a blank, done in about 30-45 s. */
export const GHOST_PROFILE: GhostProfile = { knows: 0.85, breadth: 15, think: [3, 8], speed: 3 };

export function makeGhost(indexes: readonly LetterIndex[], rng: Rng, profile: GhostProfile = GHOST_PROFILE, seconds = 60): Ghost {
  let clock = 0;
  const columns = indexes.map((index): GhostColumn => {
    const known = index.answers.length > 0 && rng.next() < profile.knows;
    clock += profile.think[0] + rng.next() * (profile.think[1] - profile.think[0]);
    if (!known) return { answer: null, at: Infinity };
    // Popular answers are likelier: the square of a uniform number leans to the top of the list.
    const pool = Math.min(profile.breadth, index.answers.length);
    const answer = index.answers[Math.floor(rng.next() ** 2 * pool)]!;
    clock += Math.max(1, answer.name.length - 1) / profile.speed;
    return clock <= seconds ? { answer, at: clock } : { answer: null, at: Infinity };
  });
  const filled = columns.every((c) => c.answer);
  return { columns, filledAt: filled ? Math.max(...columns.map((c) => c.at)) : Infinity };
}

/** The ghost's score with the same stamp points as the player (base + rarity), plus the speed bonus of a full sheet. */
export function ghostScore(ghost: Ghost, pointsFor: (answer: Answer, column: number) => number, seconds: number, speedBonus: boolean): number {
  const stamps = ghost.columns.reduce((sum, c, i) => sum + (c.answer ? pointsFor(c.answer, i) : 0), 0);
  return stamps + (speedBonus && Number.isFinite(ghost.filledAt) ? Math.max(0, Math.floor(seconds - ghost.filledAt)) : 0);
}

/** Test variant of a day: A solo (as before), B the ghost's result only at the end, C the ghost visible during the round. */
export type GhostVariant = 'a' | 'b' | 'c';

export function ghostVariantOf(day: string): GhostVariant {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const n = Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
  return (['a', 'b', 'c'] as const)[((n % 3) + 3) % 3]!;
}
