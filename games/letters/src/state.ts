import { haptics, SaveStore, type Sound } from '@appslab/core';
import { params } from './data.ts';
import { dayKey } from './sim/calendar.ts';
import { noteTrainingRound } from './ads.ts';
import { reportWords } from './word-reports.ts';
import { stampLevel } from './sim/dictionary.ts';
import { finishDaily, freshProgress, migrate, type Progress, recordRound } from './sim/progress.ts';
import type { Round } from './sim/round.ts';
import type { RoundMode } from './scenes/round.ts';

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
export function saveRound(round: Round, mode: RoundMode): boolean {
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
  reportWords(round);
  persist();
  return newBest;
}
