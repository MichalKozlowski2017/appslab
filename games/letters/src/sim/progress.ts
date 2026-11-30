/**
 * Saved progress: daily results, streak, records, the word collection and settings. Pure functions on a plain
 * object; the game stores it with SaveStore.
 */
import { daysBetween } from './calendar.ts';
import type { CategoryId } from './dictionary.ts';

export interface DayResult {
  letter: string;
  categories: CategoryId[];
  score: number;
  max: number;
  /** Stamped answers per column ('' = empty), for the share card and the archive. */
  answers: string[];
  /** Stamp level per column (-1 = empty), for the share card. */
  levels: number[];
}

export interface Progress {
  version: 1;
  days: Record<string, DayResult>;
  streak: { last: string; count: number; best: number };
  bestScore: number;
  rounds: number;
  /** Distinct words stamped per category (the collection). */
  words: Partial<Record<CategoryId, string[]>>;
  tutorialDone: boolean;
  settings: { sound: boolean; haptics: boolean; keyHaptics: boolean };
}

export const freshProgress = (): Progress => ({
  version: 1,
  days: {},
  streak: { last: '', count: 0, best: 0 },
  bestScore: 0,
  rounds: 0,
  words: {},
  tutorialDone: false,
  settings: { sound: true, haptics: true, keyHaptics: true },
});

/** Fills fields missing in an older save (code-11: every shape change needs a migration). */
export function migrate(raw: Partial<Progress> | null | undefined): Progress {
  const base = freshProgress();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    version: 1,
    streak: { ...base.streak, ...raw.streak },
    settings: { ...base.settings, ...raw.settings },
    days: raw.days ?? {},
    words: raw.words ?? {},
  };
}

export const playedToday = (p: Progress, today: string): boolean => !!p.days[today];

/** Streak shown today: alive if the last daily was today or yesterday. */
export function currentStreak(p: Progress, today: string): number {
  if (!p.streak.last) return 0;
  const gap = daysBetween(p.streak.last, today);
  return gap === 0 || gap === 1 ? p.streak.count : 0;
}

/**
 * Records the letter of the day. One attempt per day; a clock set back (today before the last daily) never
 * grows or breaks the streak (code-12).
 */
export function recordDaily(p: Progress, today: string, result: DayResult): boolean {
  if (p.days[today]) return false;
  p.days[today] = result;
  const gap = p.streak.last ? daysBetween(p.streak.last, today) : Infinity;
  if (gap < 0) return true;
  p.streak.count = gap === 1 ? p.streak.count + 1 : gap === 0 ? p.streak.count : 1;
  p.streak.last = today;
  p.streak.best = Math.max(p.streak.best, p.streak.count);
  return true;
}

/** Any finished round (daily or training): totals, record and the word collection. */
export function recordRound(p: Progress, score: number, stamped: { category: CategoryId; word: string }[]): void {
  p.rounds++;
  p.bestScore = Math.max(p.bestScore, score);
  for (const { category, word } of stamped) {
    const list = (p.words[category] ??= []);
    if (!list.includes(word)) list.push(word);
  }
}

/** Average daily score (rounded), 0 without dailies. */
export function averageDaily(p: Progress): number {
  const results = Object.values(p.days);
  if (!results.length) return 0;
  return Math.round(results.reduce((s, r) => s + r.score, 0) / results.length);
}
