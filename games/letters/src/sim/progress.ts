/**
 * Saved progress: daily results, streak, records, the word collection and settings. Pure functions on a plain
 * object; the game stores it with SaveStore.
 */
import { daysBetween, nextDay } from './calendar.ts';
import type { CategoryId } from './dictionary.ts';
import type { GhostVariant } from './ghost.ts';

/** One day of the ghost test: how often ranked play was opened from the menu and how many rounds were played. */
export interface GhostDay {
  variant: GhostVariant;
  opens: number;
  rounds: number;
  /** Rounds won against the ghost (variants B and C). */
  wins: number;
}

export interface DayResult {
  letter: string;
  categories: CategoryId[];
  score: number;
  max: number;
  /** Stamped answers per column ('' = empty), for the share card and the archive. */
  answers: string[];
  /** Stamp level per column (-1 = empty), for the share card. */
  levels: number[];
  /** False while the round runs: an app closed mid-round keeps this attempt (one try per day). */
  done: boolean;
  /** Wall-clock start (ms), so an interrupted round resumes with the time that really passed. */
  startedAt?: number;
  /** What was typed in each column at the last save (resume after the app was closed). */
  typed?: string[];
  /** Round length in seconds. */
  seconds?: number;
  /** Day ladder (2026-12-01): the list cards 2 and 3, each one attempt, in order. */
  lists?: ListCard[];
  /** Par of the day for the grade, fixed when card 2 starts (a later dictionary update does not regrade). */
  par?: number;
  /** Grade 1..6, set when card 3 is done. */
  grade?: number;
}

/** A list card of the day ladder: one column, one minute, saved after every stamp (an app closed mid-card resumes). */
export interface ListCard {
  category: CategoryId;
  words: string[];
  score: number;
  done: boolean;
  /** Wall-clock start (ms): the clock runs on while the app is closed. */
  startedAt: number;
  seconds: number;
  /** Play seconds used at the last save: a resume never gets more time than that left (clock set back, code-12). */
  used?: number;
}

export interface Progress {
  /** 2: scores on the x10 scale (stamps 50..100), weekly used words, streak rest day. */
  version: 2;
  days: Record<string, DayResult>;
  /** freeDay: the last missed day the streak forgave (one per 7 days). */
  streak: { last: string; count: number; best: number; freeDay: string };
  bestScore: number;
  rounds: number;
  /** Ranked play: best round of the current week (weekKey) and the words stamped in it (usedKey). */
  weekly: { week: string; best: number; rounds: number; used: string[] };
  /** Distinct words stamped per category (the collection). */
  words: Partial<Record<CategoryId, string[]>>;
  tutorialDone: boolean;
  /** List sheet prototype: most words on one sheet. */
  listBest: number;
  /** Ghost test (2026-12-01): per day, the variant and how much ranked play it got. */
  ghostTest: Record<string, GhostDay>;
  /** reportWords: send words the game did not know (anonymously) for the dictionary review. */
  settings: { sound: boolean; haptics: boolean; keyHaptics: boolean; reportWords: boolean };
}

export const freshProgress = (): Progress => ({
  version: 2,
  days: {},
  streak: { last: '', count: 0, best: 0, freeDay: '' },
  bestScore: 0,
  rounds: 0,
  weekly: { week: '', best: 0, rounds: 0, used: [] },
  words: {},
  tutorialDone: false,
  listBest: 0,
  ghostTest: {},
  settings: { sound: true, haptics: true, keyHaptics: true, reportWords: true },
});

/** Fills fields missing in an older save (code-11: every shape change needs a migration). */
export function migrate(raw: Partial<Progress> | null | undefined): Progress {
  const base = freshProgress();
  if (!raw || typeof raw !== 'object') return base;
  // Version 1 scored stamps 5..10; version 2 scores them 50..100, exactly ten times more.
  const scale = (raw.version ?? 1) < 2 ? 10 : 1;
  return {
    ...base,
    ...raw,
    version: 2,
    bestScore: (raw.bestScore ?? 0) * scale,
    streak: { ...base.streak, ...raw.streak },
    // Old weekly records used ISO weeks; the new key never matches them, so they simply start over.
    weekly: { ...base.weekly, ...raw.weekly, best: (raw.weekly?.best ?? 0) * scale, used: raw.weekly?.used ?? [] },
    settings: { ...base.settings, ...raw.settings },
    // Days saved before the "done" flag existed were finished rounds.
    days: Object.fromEntries(
      Object.entries(raw.days ?? {}).map(([k, d]) => [k, { ...d, done: d.done ?? true, score: d.score * scale, max: d.max * scale }]),
    ),
    words: raw.words ?? {},
  };
}

export const playedToday = (p: Progress, today: string): boolean => !!p.days[today];

/** One missed day is forgiven once in 7 days, so a forgotten Sunday does not wipe a month (concept: "Powroty"). */
function restDayFree(p: Progress, missed: string): boolean {
  if (!p.streak.freeDay) return true;
  const since = daysBetween(p.streak.freeDay, missed);
  // A rest day "in the future" comes from a clock set forward and back (code-12): it must not block the next one.
  return since >= 7 || since < 0;
}

/**
 * Streak shown today: alive if the last daily was today or yesterday (or the clock went back: code-12), or the day
 * before yesterday when the rest day is free.
 */
export function currentStreak(p: Progress, today: string): number {
  if (!p.streak.last) return 0;
  const gap = daysBetween(p.streak.last, today);
  if (gap <= 1) return p.streak.count;
  return gap === 2 && restDayFree(p, nextDay(p.streak.last)) ? p.streak.count : 0;
}

/** Starts the letter of the day: the attempt counts from now (one per day), even if the app is closed. */
export function startDaily(
  p: Progress,
  today: string,
  setup: { letter: string; categories: CategoryId[]; max: number; startedAt?: number; seconds?: number },
): boolean {
  if (p.days[today]) return false;
  p.days[today] = { ...setup, score: 0, answers: [], levels: [], done: false };
  return true;
}

/** Saves the state of a running letter of the day (after every stamp), so closing the app loses nothing. */
export function snapshotDaily(p: Progress, today: string, snap: { typed: string[]; answers: string[]; levels: number[]; score: number }): void {
  const day = p.days[today];
  if (day && !day.done) Object.assign(day, snap);
}

/** Seconds left of an interrupted letter of the day (the clock ran on while the app was closed). */
export function dailyTimeLeft(day: DayResult, now: number): number {
  if (day.done || !day.startedAt) return 0;
  const seconds = day.seconds ?? 60;
  return Math.max(0, seconds - Math.max(0, now - day.startedAt) / 1000);
}

/** An interrupted letter of the day whose time is over counts with the stamps it had (and grows the streak). */
export function finalizeExpiredDaily(p: Progress, today: string, now: number): boolean {
  const day = p.days[today];
  if (!day || day.done || dailyTimeLeft(day, now) > 1) return false;
  return finishDaily(p, today, { letter: day.letter, categories: day.categories, score: day.score, max: day.max, answers: day.answers, levels: day.levels });
}

/**
 * Saves the result of a started letter of the day (once). The streak grows only with at least one stamp
 * (owner, 2026-12-01). A clock set back keeps the streak and moves its day to today, so a wrong future date
 * cannot lock it (code-12).
 */
export function finishDaily(p: Progress, today: string, result: Omit<DayResult, 'done'>): boolean {
  const day = p.days[today];
  if (!day || day.done) return false;
  p.days[today] = { ...result, done: true };
  if (result.levels.some((l) => l >= 0)) {
    const gap = p.streak.last ? daysBetween(p.streak.last, today) : Infinity;
    const rest = gap === 2 && restDayFree(p, nextDay(p.streak.last));
    if (rest) p.streak.freeDay = nextDay(p.streak.last);
    p.streak.count = gap === 1 || rest ? p.streak.count + 1 : gap <= 0 ? Math.max(1, p.streak.count) : 1;
    p.streak.last = today;
    p.streak.best = Math.max(p.streak.best, p.streak.count);
  }
  return true;
}

/** Start and finish in one step (tests, tools). */
export function recordDaily(p: Progress, today: string, result: Omit<DayResult, 'done'>): boolean {
  if (!startDaily(p, today, result)) return false;
  return finishDaily(p, today, result);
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
  const results = Object.values(p.days).filter((d) => d.done);
  if (!results.length) return 0;
  return Math.round(results.reduce((s, r) => s + r.score, 0) / results.length);
}

/** Best ranked score this week (0 when the saved record is from another week). */
export const weeklyBest = (p: Progress, week: string): number => (p.weekly.week === week ? p.weekly.best : 0);

/** Words stamped in ranked play this week (usedKey), for the freshness rule; empty in a new week. */
export const usedThisWeek = (p: Progress, week: string): ReadonlySet<string> => new Set(p.weekly.week === week ? p.weekly.used : []);

/** Records a ranked round and its stamped words (usedKey); true when it is a new record of the week. */
export function recordRanked(p: Progress, week: string, score: number, used: readonly string[] = []): boolean {
  // A clock set back to an earlier week (code-12) must not wipe this week's record and words: keys sort by date.
  if (week < p.weekly.week) return false;
  if (p.weekly.week !== week) p.weekly = { week, best: 0, rounds: 0, used: [] };
  p.weekly.rounds++;
  for (const key of used) if (!p.weekly.used.includes(key)) p.weekly.used.push(key);
  if (score <= p.weekly.best) return false;
  p.weekly.best = score;
  return true;
}

/** Where the day ladder stands: card 1, a list card (index 0 = card 2, 1 = card 3; maybe interrupted) or done. */
export type LadderStage = { kind: 'card1' } | { kind: 'list'; index: 0 | 1; resume: boolean } | { kind: 'done' };

export function ladderStage(day: DayResult | undefined): LadderStage {
  if (!day || !day.done) return { kind: 'card1' };
  for (const index of [0, 1] as const) {
    const card = day.lists?.[index];
    if (!card) return { kind: 'list', index, resume: false };
    if (!card.done) return { kind: 'list', index, resume: true };
  }
  return { kind: 'done' };
}

/** Card 1 plus the list cards. */
export const dayTotal = (day: DayResult): number => day.score + (day.lists ?? []).reduce((sum, c) => sum + c.score, 0);

/** Starts list card `index` (one attempt, in order, after card 1). Card 2 also fixes the par of the day. */
export function startList(
  p: Progress,
  today: string,
  index: 0 | 1,
  setup: { category: CategoryId; startedAt: number; seconds: number; par?: number },
): boolean {
  const day = p.days[today];
  const stage = ladderStage(day);
  if (!day || stage.kind !== 'list' || stage.index !== index || stage.resume) return false;
  day.lists = [...(day.lists ?? []), { category: setup.category, words: [], score: 0, done: false, startedAt: setup.startedAt, seconds: setup.seconds }];
  if (index === 0 && setup.par) day.par = setup.par;
  return true;
}

/** Saves a running list card (after every stamp). */
export function snapshotList(p: Progress, today: string, index: 0 | 1, words: string[], score: number, used?: number): void {
  const card = p.days[today]?.lists?.[index];
  if (card && !card.done) Object.assign(card, { words, score }, used !== undefined ? { used: Math.max(card.used ?? 0, used) } : {});
}

/** Seconds left of a list card (the clock ran on while the app was closed). */
export function listTimeLeft(card: ListCard, now: number): number {
  if (card.done) return 0;
  return Math.max(0, card.seconds - Math.max(0, now - card.startedAt) / 1000);
}

/** Ends list card `index` with its words; the last card sets the grade of the day. */
export function finishList(p: Progress, today: string, index: 0 | 1, words: string[], score: number, grade?: (total: number, par: number) => number): boolean {
  const day = p.days[today];
  const card = day?.lists?.[index];
  if (!day || !card || card.done) return false;
  Object.assign(card, { words, score, done: true });
  if (index === 1 && grade && day.par) day.grade = grade(dayTotal(day), day.par);
  return true;
}

/**
 * Interrupted list cards whose minute is over count with the words they had, on any day (a card left open last
 * night closes too).
 */
export function finalizeExpiredLists(p: Progress, now: number, grade?: (total: number, par: number) => number): boolean {
  let changed = false;
  for (const [key, day] of Object.entries(p.days)) {
    day.lists?.forEach((card, i) => {
      if (!card.done && listTimeLeft(card, now) <= 1) changed = finishList(p, key, i as 0 | 1, card.words, card.score, grade) || changed;
    });
  }
  return changed;
}

/** The day's entry of the test; null when it exists with another variant (never mix variants). */
function ghostDay(p: Progress, day: string, variant: GhostVariant): GhostDay | null {
  p.ghostTest ??= {};
  const d = (p.ghostTest[day] ??= { variant, opens: 0, rounds: 0, wins: 0 });
  return d.variant === variant ? d : null;
}

/** Ranked play opened from the menu (a "session" of the test). */
export function noteGhostOpen(p: Progress, day: string, variant: GhostVariant): void {
  const d = ghostDay(p, day, variant);
  if (d) d.opens++;
}

/** A finished ranked round in the test. */
export function noteGhostRound(p: Progress, day: string, variant: GhostVariant, won: boolean): void {
  const d = ghostDay(p, day, variant);
  if (!d) return;
  d.rounds++;
  if (won) d.wins++;
}

/** Test result per variant: days played, rounds and sessions per day. */
export function ghostTestSummary(p: Progress): Record<GhostVariant, { days: number; rounds: number; opens: number; wins: number }> {
  const out = { a: { days: 0, rounds: 0, opens: 0, wins: 0 }, b: { days: 0, rounds: 0, opens: 0, wins: 0 }, c: { days: 0, rounds: 0, opens: 0, wins: 0 } };
  for (const d of Object.values(p.ghostTest ?? {})) {
    if (d.rounds === 0 && d.opens === 0) continue;
    const v = out[d.variant];
    v.days++;
    v.rounds += d.rounds;
    v.opens += d.opens;
    v.wins += d.wins;
  }
  return out;
}
