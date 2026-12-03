/**
 * Tasks of the day: three small goals, the same for everyone on a day (drawn from the date), met by ordinary play.
 * The first one is always the letter of the day, so it is met on the way; at most one needs the School, none needs a
 * win. They give no points and touch no leaderboard (owner-14): only the ticks in the menu. Met tasks vanish at
 * midnight without a word (owner-17).
 */
import { Rng } from '@appslab/core';
import { seedOf } from './calendar.ts';
import { stampLevel } from './dictionary.ts';
import type { Progress } from './progress.ts';

/** One finished round, as the tasks see it. */
export interface TaskRound {
  mode: 'daily' | 'training' | 'school' | 'list';
  /** Stamped words: the shown name, its rarity and the column (0..). */
  words: { name: string; rarity: number; column: number }[];
  /** Every column has a word (the School's full sheet, a classic sheet with all four). */
  full: boolean;
}

export type TaskId =
  | 'daily'
  | 'gold'
  | 'shiny3'
  | 'longword'
  | 'polish'
  | 'training'
  | 'list10'
  | 'schoolFull'
  | 'school12'
  | 'column4'
  | 'fullRound'
  | 'short4'
  | 'twoParts'
  | 'double'
  | 'gold2'
  | 'schoolGold';

interface TaskRule {
  /** Needs a School duel (at most one such task a day). */
  school?: boolean;
  met: (r: TaskRound) => boolean;
}

/** Polish letters with a diacritic: a, c, e, l, n, o, s, z, z with their marks. */
const POLISH = /[\u0105\u0107\u0119\u0142\u0144\u00f3\u015b\u017a\u017c]/;
const letters = (name: string) => name.replace(/[\s\-.'’]/g, '').length;

export const TASKS: Record<TaskId, TaskRule> = {
  daily: { met: (r) => r.mode === 'daily' },
  gold: { met: (r) => r.words.some((w) => stampLevel(w.rarity) === 2) },
  shiny3: { met: (r) => r.words.filter((w) => stampLevel(w.rarity) >= 1).length >= 3 },
  longword: { met: (r) => r.words.some((w) => letters(w.name) >= 10) },
  polish: { met: (r) => r.words.some((w) => POLISH.test(w.name.toLocaleLowerCase('pl'))) },
  training: { met: (r) => r.mode === 'training' && r.words.length > 0 },
  list10: { met: (r) => r.mode === 'list' && r.words.length >= 10 },
  schoolFull: { school: true, met: (r) => r.mode === 'school' && r.full },
  school12: { school: true, met: (r) => r.mode === 'school' && r.words.length >= 12 },
  column4: { school: true, met: (r) => r.mode === 'school' && countMax(r) >= 4 },
  // Added 2026-12-03 (owner: more tasks). Checked on the dictionaries: every letter of the day has popular words
  // for them (a doubled letter is the rarest, 1-2 popular words on K and P).
  fullRound: { met: (r) => (r.mode === 'daily' || r.mode === 'training') && r.full },
  short4: { met: (r) => r.words.some((w) => letters(w.name) <= 4) },
  twoParts: { met: (r) => r.words.some((w) => /[\s-]/.test(w.name.trim())) },
  double: { met: (r) => r.words.some((w) => /(\p{L})\1/u.test(w.name.toLocaleLowerCase('pl'))) },
  gold2: { met: (r) => r.words.filter((w) => stampLevel(w.rarity) === 2).length >= 2 },
  schoolGold: { school: true, met: (r) => r.mode === 'school' && r.words.some((w) => stampLevel(w.rarity) === 2) },
};

function countMax(r: TaskRound): number {
  const per = new Map<number, number>();
  for (const w of r.words) per.set(w.column, (per.get(w.column) ?? 0) + 1);
  return Math.max(0, ...per.values());
}

/**
 * The pool in a fixed order: the tasks of a date are drawn from it, so changing this list changes every future day
 * (do it only with the golden test in tasks.test.ts). New tasks go at the end.
 */
const POOL: readonly TaskId[] = ['gold', 'shiny3', 'longword', 'polish', 'training', 'list10', 'schoolFull', 'school12', 'column4'];

/**
 * From this day on the pool is longer (owner, 2026-12-02: more tasks). Earlier days keep the old pool, so the tasks
 * of today and of the past stay what players saw (code-21).
 */
export const POOL_V2_FROM = '2026-12-03';
const POOL_V2: readonly TaskId[] = [...POOL, 'fullRound', 'short4', 'twoParts', 'double', 'gold2', 'schoolGold'];

/** The three tasks of a day: the letter of the day, then two from the pool (at most one in the School). */
export function dailyTasks(day: string): TaskId[] {
  const rng = new Rng(seedOf(`letters-tasks-${day}`));
  const out: TaskId[] = ['daily'];
  const pool = [...(day >= POOL_V2_FROM ? POOL_V2 : POOL)];
  while (out.length < 3 && pool.length) {
    const id = pool.splice(rng.int(0, pool.length - 1), 1)[0]!;
    if (TASKS[id].school && out.some((t) => TASKS[t].school)) continue;
    out.push(id);
  }
  return out;
}

/**
 * Tasks of `today` already met (an older day's ticks do not count). The letter of the day is read from the day's
 * state, not from a round event: a round settled after the app was killed, or played before this version, counts.
 */
export function tasksDone(p: Progress, today: string): TaskId[] {
  const done = p.tasks.day === today ? (p.tasks.done as TaskId[]).filter((id) => id !== 'daily') : [];
  return p.days[today] ? ['daily', ...done] : done;
}

/**
 * Records a finished round of the day `day` (taken when the round started: a round of yesterday's letter ending
 * after midnight belongs to yesterday, code-22); only a round of `today` ticks today's tasks. Returns the tasks it
 * met just now (for a tick on screen).
 */
export function recordTaskRound(p: Progress, today: string, r: TaskRound, day = today): TaskId[] {
  if (day !== today) return [];
  if (p.tasks.day !== today) p.tasks = { day: today, done: [] };
  const before = tasksDone(p, today);
  const fresh = dailyTasks(today).filter((id) => id !== 'daily' && !before.includes(id) && TASKS[id].met(r));
  // The letter of the day is counted from the day itself (see tasksDone); 'daily' in the saved list only marks that
  // its tick was shown, so it is shown once.
  const announce = r.mode === 'daily' && !!p.days[today] && !p.tasks.done.includes('daily');
  p.tasks.done = [...p.tasks.done, ...(announce ? (['daily'] as TaskId[]) : []), ...fresh];
  return announce ? ['daily', ...fresh] : fresh;
}
