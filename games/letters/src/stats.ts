/**
 * Anonymous statistics of the game (owner, 2026-12-02: variant A as in Bystrzakowo, "as much as we can").
 * No install, session or device id. The context is coarse on purpose: exact counters (rounds 41, 42, 43...) would
 * chain the events of one player like an id, so days since install, rounds and the streak go in ranges.
 * An exact day would give the install date (event date minus day), and with few installs a day that is one player
 * (owner, 2026-12-02, after the review): only the `active` event has it, and only on the days returns are counted for.
 * Context: days since the first launch, rounds so far, the streak, the School class, whether ads were removed.
 *
 * Events (service letters-stats, /api/events):
 * - launch, visit, error, active: from the shared queue (@appslab/core Stats); active is once a day per player
 *   (with week and month flags), so the summary counts active players and returns without an id;
 * - round: every finished round of every mode, with the stamped words, their rarity and typo stamps, typing
 *   counters and the result (grade, duel outcome); also rounds settled in the menu after a killed app (killed);
 * - funnel: first steps, intro cards, menu choices, grade book, the "no ads" offer and purchase;
 * - ad, share, social, setting: ads shown, sharing, leaderboards, switches.
 * Never sent: anything typed that the game did not accept (unknown words have their own switch, word-reports.ts).
 */
import { Stats, range } from '@appslab/core';
import { daysBetween } from './sim/calendar.ts';
import type { CategoryId } from './sim/dictionary.ts';
import type { Round } from './sim/round.ts';
import type { SheetRound } from './sim/sheet.ts';
import type { ListRound } from './sim/list.ts';
import type { DayResult, ListCard } from './sim/progress.ts';
import { persist, progress, today } from './state.ts';

const ROUND_RANGES = [0, 1, 4, 9, 29, 99];
const STREAK_RANGES = [0, 1, 3, 6, 13, 29];
const DAY_RANGES = [0, 1, 3, 6, 13, 29, 89, 179];
/** Days after install the summary counts returns for: the only exact days ever sent. */
export const RETURN_DAYS = [1, 3, 7, 14, 30];

const daysSinceInstall = (): number => (progress.firstDay ? Math.max(0, daysBetween(progress.firstDay, today())) : 0);

export const STATS_URL = 'https://letters-stats.vercel.app/api/events';

const stats = new Stats({
  url: STATS_URL,
  queueKey: 'letters.statsQueue',
  build: import.meta.env.VITE_APP_VERSION ?? 'dev',
  on: () => progress.settings.stats,
  context: () => ({
    days: range(daysSinceInstall(), DAY_RANGES),
    rounds: range(progress.rounds, ROUND_RANGES),
    streak: range(progress.streak.count, STREAK_RANGES),
    lvl: progress.school.level,
    ...(progress.noAds ? { noAds: true } : {}),
  }),
  lang: () => 'pl',
  today,
  activeData: () => (RETURN_DAYS.includes(daysSinceInstall()) ? { day: daysSinceInstall() } : {}),
  dev: !!import.meta.env.DEV,
});

export type Mode = 'daily' | 'training' | 'tutorial' | 'school' | 'list' | 'ladder';

/** At startup, after loading the save. */
export function startStats(): void {
  const first = !progress.firstDay;
  if (first) {
    // Players from before the statistics: their first day is the oldest letter of the day they played.
    progress.firstDay = Object.keys(progress.days).sort()[0] ?? today();
    persist();
  }
  stats.start({ first: first && progress.rounds === 0 });
}

/** The player switched statistics on or off (off clears the waiting events). */
export function setStatsOn(on: boolean): void {
  if (!on) stats.cleared();
}

export const pendingStats = (): number => stats.pending;

/** One stamped word: [column, name, rarity 0..5 (-1: not known, settled rounds), 1 when stamped by the typo tolerance]. */
type WordRow = [number, string, number] | [number, string, number, 1];
const row = (column: number, name: string, rarity: number, typo?: boolean): WordRow => (typo ? [column, name, rarity, 1] : [column, name, rarity]);

/** A finished daily card 1, training or tutorial round (one word per column). */
export function trackRound(round: Round, mode: Mode, extra: Record<string, unknown> = {}): void {
  if (round.resumed) extra = { resumed: true, ...extra };
  const words = round.slots.flatMap((s, i) => (s.answer ? [row(i, s.answer.name, s.answer.rarity, s.typo)] : []));
  stats.track('round', {
    m: mode,
    L: round.letter,
    cats: round.slots.map((s) => s.category),
    score: round.score,
    max: round.maxScore,
    words,
    empty: round.slots.filter((s) => !s.answer).length,
    keys: round.stats.keys,
    back: round.stats.backspaces,
    unk: round.stats.unknowns,
    sec: Math.round(round.stats.elapsed),
    ...extra,
  });
}

/** A finished School duel on the open sheet. */
export function trackSheet(sheet: SheetRound, extra: { out: string; ghost: number; promoted: boolean; quit: boolean } & Record<string, unknown>): void {
  const words = sheet.columns.flatMap((col, i) => col.words.map((w) => row(i, w.answer.name, w.answer.rarity, w.typo)));
  const sum = (k: 'keys' | 'backspaces' | 'unknowns' | 'duplicates') => sheet.columns.reduce((n, c) => n + c.stats[k], 0);
  stats.track('round', {
    m: 'school',
    L: sheet.letter,
    cats: sheet.categories,
    score: sheet.score,
    words,
    empty: sheet.columns.filter((c) => c.words.length === 0).length,
    full: sheet.full,
    keys: sum('keys'),
    back: sum('backspaces'),
    unk: sum('unknowns'),
    dup: sum('duplicates'),
    sec: Math.round(sheet.elapsed),
    ...extra,
  });
}

/** A finished list: the free list from the menu, or card 2 / 3 of the day ladder (with the day's grade after card 3). */
export function trackList(list: ListRound, category: CategoryId, extra: Record<string, unknown> = {}): void {
  if (list.resumed) extra = { resumed: true, ...extra };
  stats.track('round', {
    m: 'card' in extra ? 'ladder' : 'list',
    L: list.letter,
    cats: [category],
    score: list.score,
    words: list.words.map((w) => row(0, w.answer.name, w.answer.rarity, w.typo)),
    keys: list.stats.keys,
    back: list.stats.backspaces,
    unk: list.stats.unknowns,
    dup: list.stats.duplicates,
    sec: Math.round(list.stats.elapsed),
    ...extra,
  });
}

/** A letter of the day the app was killed in, finished in the menu when its time ran out. */
export function trackSettledDaily(date: string, day: DayResult): void {
  stats.track('round', {
    m: 'daily',
    killed: true,
    date,
    L: day.letter,
    cats: day.categories,
    score: day.score,
    max: day.max,
    // The save keeps stamp levels (0..2), not rarity: they go apart, so `words` keeps one meaning.
    words: day.answers.flatMap((a, i) => (a ? [row(i, a, -1)] : [])),
    lv: day.levels,
    empty: day.answers.filter((a) => !a).length,
  });
}

/** A School duel left open by a killed app: it counts as lost. */
export function trackSettledDuel(level: number): void {
  stats.track('round', { m: 'school', killed: true, out: 'loss', lvl: level });
}

/** A list card of the day ladder finished in the menu after a killed app (card 3 also sets the day's grade). */
export function trackSettledList(date: string, index: number, card: ListCard, grade?: number): void {
  stats.track('round', {
    m: 'ladder',
    killed: true,
    date,
    card: index + 2,
    ...(progress.days[date] ? { L: progress.days[date]!.letter } : {}),
    cats: [card.category],
    score: card.score,
    words: card.words.map((w) => row(0, w, -1)),
    ...(grade ? { grade } : {}),
  });
}

/** A step on a path: first launch, intro cards, menu choices, the grade book, the purchase. */
export function funnel(step: string, data: Record<string, unknown> = {}): void {
  stats.track('funnel', { s: step, ...data });
}

/** Any other event: ad, share, social, setting. */
export function track(name: 'ad' | 'share' | 'social' | 'setting', data: Record<string, unknown>): void {
  stats.track(name, data);
}
