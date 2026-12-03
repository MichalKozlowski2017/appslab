import { haptics, SaveStore, type Sound } from '@appslab/core';
import { params } from './data.ts';
import { dayKey } from './sim/calendar.ts';
import { noteTrainingRound } from './ads.ts';
import { recordTaskRound, type TaskId } from './sim/tasks.ts';
import { reportSheetWords, reportWords } from './word-reports.ts';
import { stampLevel } from './sim/dictionary.ts';
import { finishDaily, freshProgress, migrate, type Progress, recordRanked, recordRound, weeklyBest } from './sim/progress.ts';
import { weekKey } from './sim/calendar.ts';
import { gameServices } from '@appslab/core';
import type { Round } from './sim/round.ts';
import type { SheetRound } from './sim/sheet.ts';
import type { RoundMode } from './scenes/round.ts';
import { trackRound } from './stats.ts';

const store = new SaveStore<Partial<Progress>>('letters.progress', {});

/** The player's progress (loaded at start; `persist()` after changes). */
export let progress: Progress = freshProgress();

export async function loadProgress(): Promise<void> {
  // ?fresh starts from an empty save (playtests of the first launch).
  progress = params.has('fresh') ? freshProgress() : migrate(await store.load());
}

export function persist(): void {
  void store.save(progress);
}

/** Today's day key; ?day=YYYY-MM-DD previews another day. */
export function today(): string {
  const asked = params.get('day');
  return asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : dayKey(new Date());
}

/** Sound and vibration switches from the settings. */
export function applySettings(sound: Sound): void {
  sound.muted = !progress.settings.sound;
  haptics.enabled = progress.settings.haptics;
}

/** Replaces the whole progress (settings reset). */
export function setProgress(next: Progress): void {
  progress = next;
}

/**
 * Saves a finished round at once (not in the summary, so closing the app during the end banner loses nothing).
 * Returns true for a new best score.
 */
export interface SaveResult {
  newBest: boolean;
  /** The School: a new record of the week. */
  newWeekly: boolean;
  /** Tasks of the day this round met just now (sim/tasks.ts). */
  tasks: TaskId[];
}

export function saveRound(round: Round, mode: RoundMode): SaveResult {
  const newBest = round.score > progress.bestScore && progress.rounds > 0;
  recordRound(
    progress,
    round.score,
    round.slots.filter((s) => s.answer).map((s) => ({ category: s.category, word: s.answer!.name })),
  );
  if (mode.kind === 'daily') {
    finishDaily(progress, mode.day, {
      letter: round.letter,
      categories: round.slots.map((s) => s.category),
      score: round.score,
      max: round.maxScore,
      answers: round.slots.map((s) => s.answer?.name ?? ''),
      levels: round.slots.map((s) => (s.answer ? stampLevel(s.answer.rarity) : -1)),
    });
  }
  if (mode.kind === 'tutorial') progress.tutorialDone = true;
  if (mode.kind === 'training') noteTrainingRound();
  const stamped = round.slots.map((s, column) => (s.answer ? { name: s.answer.name, rarity: s.answer.rarity, column } : null)).filter((w) => w !== null);
  const tasks =
    mode.kind === 'daily' || mode.kind === 'training'
      ? recordTaskRound(progress, today(), { mode: mode.kind, words: stamped, full: stamped.length === round.slots.length }, mode.kind === 'daily' ? mode.day : today())
      : [];
  reportWords(round);
  trackRound(round, mode.kind, { ...(mode.kind === 'daily' ? { date: mode.day } : {}), ...(tasks.length ? { tasks } : {}) });
  persist();
  return { newBest, newWeekly: false, tasks };
}

/**
 * Saves a finished School duel on the open sheet (sim/sheet.ts): the weekly record and its leaderboard, the words
 * for the collection. The training best score stays as it was: the open sheet scores on another scale.
 */
export function saveSheet(sheet: SheetRound): SaveResult {
  const newWeekly = recordRanked(progress, weekKey(new Date()), sheet.score);
  void gameServices.submit('weekly', sheet.score);
  progress.rounds++;
  sheet.columns.forEach((col, i) => {
    const list = (progress.words[sheet.categories[i]!] ??= []);
    for (const w of col.words) if (!list.includes(w.answer.name)) list.push(w.answer.name);
  });
  noteTrainingRound();
  const words = sheet.columns.flatMap((col, column) => col.words.map((w) => ({ name: w.answer.name, rarity: w.answer.rarity, column })));
  const tasks = recordTaskRound(progress, today(), { mode: 'school', words, full: sheet.full });
  reportSheetWords(sheet);
  persist();
  return { newBest: false, newWeekly, tasks };
}

/** The record of this week once more after signing in: a duel played signed out never reached the board. */
export function resubmitWeekly(): void {
  const best = weeklyBest(progress, weekKey(new Date()));
  if (best > 0) void gameServices.submit('weekly', best);
}

/** A finished list (training or a card of the day): the tasks it met just now. Saved by the caller. */
export function listTasks(words: { name: string; rarity: number }[], day = today()): TaskId[] {
  return recordTaskRound(progress, today(), { mode: 'list', words: words.map((w) => ({ ...w, column: 0 })), full: words.length > 0 }, day);
}
