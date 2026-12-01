/**
 * The ghost (2026-12-01, docs/na-litere-model.md): a rival round played next to yours in the School. For now it is
 * a bot, always labelled as a bot: per column it either knows an answer (mostly a popular one) or not, and stamps it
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
  /** How strongly the pick leans to popular answers (u^lean of the list; 1 = even, higher = more popular). */
  lean?: number;
}

/** A decent everyday player: mostly popular answers, now and then a blank, done in about 30-45 s. */
export const GHOST_PROFILE: GhostProfile = { knows: 0.85, breadth: 15, think: [3, 8], speed: 3 };

export function makeGhost(indexes: readonly LetterIndex[], rng: Rng, profile: GhostProfile = GHOST_PROFILE, seconds = 60): Ghost {
  let clock = 0;
  const columns = indexes.map((index): GhostColumn => {
    const known = index.answers.length > 0 && rng.next() < profile.knows;
    clock += profile.think[0] + rng.next() * (profile.think[1] - profile.think[0]);
    if (!known) return { answer: null, at: Infinity };
    // Popular answers are likelier: a power of a uniform number leans to the top of the list.
    const pool = Math.min(profile.breadth, index.answers.length);
    const answer = index.answers[Math.min(pool - 1, Math.floor(rng.next() ** (profile.lean ?? 2) * pool))]!;
    clock += Math.max(1, answer.name.length - 1) / profile.speed;
    return clock <= seconds ? { answer, at: clock } : { answer: null, at: Infinity };
  });
  const filled = columns.every((c) => c.answer);
  return { columns, filledAt: filled ? Math.max(...columns.map((c) => c.at)) : Infinity };
}

/**
 * The ghost's score with the same stamp points as the player (base + rarity), counting only what it stamped before
 * the round ended (`endAt`, seconds from the start), plus the speed bonus when its full sheet ended the round.
 */
export function ghostScore(
  ghost: Ghost,
  pointsFor: (answer: Answer, column: number) => number,
  seconds: number,
  speedBonus: boolean,
  endAt = seconds,
): number {
  const stamps = ghost.columns.reduce((sum, c, i) => sum + (c.answer && c.at <= endAt ? pointsFor(c.answer, i) : 0), 0);
  const filled = Number.isFinite(ghost.filledAt) && ghost.filledAt <= endAt;
  return stamps + (speedBonus && filled ? Math.max(0, Math.floor(seconds - ghost.filledAt)) : 0);
}

/** One stamp of the opponent on the open sheet. */
export interface SheetGhostStamp {
  column: number;
  answer: Answer;
  /** Seconds after the start. */
  at: number;
}

/**
 * The opponent on the open sheet: first one word per column in order (or a blank when it does not know one), then
 * extra words column by column until the minute is up. Extra words take longer to think of the more a column
 * already holds, and come from the same pool of popular answers, never twice.
 */
export function makeSheetGhost(indexes: readonly LetterIndex[], rng: Rng, profile: GhostProfile = GHOST_PROFILE, seconds = 60): SheetGhostStamp[] {
  const stamps: SheetGhostStamp[] = [];
  const used = indexes.map(() => new Set<Answer>());
  let clock = 0;
  const attempt = (column: number): boolean => {
    const index = indexes[column]!;
    const count = used[column]!.size;
    // Thinking of one more word in a column gets slower as it fills up.
    clock += (profile.think[0] + rng.next() * (profile.think[1] - profile.think[0])) * (1 + 0.25 * count);
    const pool = index.answers.slice(0, Math.min(profile.breadth, index.answers.length)).filter((a) => !used[column]!.has(a));
    if (!pool.length || rng.next() >= profile.knows) return false;
    const answer = pool[Math.min(pool.length - 1, Math.floor(rng.next() ** (profile.lean ?? 2) * pool.length))]!;
    clock += Math.max(1, answer.name.length - 1) / profile.speed;
    if (clock > seconds) return false;
    used[column]!.add(answer);
    stamps.push({ column, answer, at: clock });
    return true;
  };
  for (let c = 0; c < indexes.length && clock < seconds; c++) attempt(c);
  // Then round and round: empty columns first, otherwise the column with the fewest words.
  // A column whose pool of known answers is used up is left alone.
  const open = (c: number) => used[c]!.size < Math.min(profile.breadth, indexes[c]!.answers.length);
  for (let guard = 0; clock < seconds && guard < 400; guard++) {
    const order = indexes.map((_, c) => c).filter(open).sort((a, b) => used[a]!.size - used[b]!.size || a - b);
    if (!order.length) break;
    attempt(order[0]!);
  }
  return stamps;
}

/** The opponent's words per column by `at` seconds from the start (what its score counts then). */
export function ghostSheetAt(stamps: readonly SheetGhostStamp[], columns: number, at: number): Answer[][] {
  const words = Array.from({ length: columns }, () => [] as Answer[]);
  for (const s of stamps) if (s.at <= at + 0.01) words[s.column]!.push(s.answer);
  return words;
}
