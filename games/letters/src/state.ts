import { haptics, SaveStore, type Sound } from '@appslab/core';
import { params } from './data.ts';
import { dayKey } from './sim/calendar.ts';
import { freshProgress, migrate, type Progress } from './sim/progress.ts';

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
