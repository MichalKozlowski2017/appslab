import { SaveStore } from '@funfactory/core';
import type { Stock } from './sim/pantry.ts';
import { features, isNew, markSeen, type Features, type Intro } from './sim/progress.ts';

export interface Save {
  /** Next bag to pack (0-based). */
  packLevel: number;
  /** Best stars per finished bag. */
  packStars: number[];
  /** Best savings (grosze) per starting tempo id. */
  bestSaved: Record<string, number>;
  lastTempo: number;
  autoRamp: boolean;
  /** Days played (0-based): picks today's neighbour. */
  day: number;
  /** Savings from all trips (grosze). */
  piggy: number;
  /** Dishes cooked for each neighbour. */
  neighborDishes: Record<string, number>;
  /** What is at home. */
  pantry: Stock[];
  /** Last day the morning spoil check ran. */
  spoilDay: number;
  /** What went off on the last check (shown once on the day screen). */
  lastSpoiled: Stock[];
  /** Money thrown away with spoiled food, all time (grosze). */
  wasted: number;
  /** Home upgrades owned (sim/upgrades.ts). */
  upgrades: string[];
  /** Art style under test (src/art.ts). */
  artStyle: string;
  /** One-time introductions already shown (sim/progress.ts). */
  seen: string[];
}

const defaults = (): Save => ({
  packLevel: 0,
  packStars: [],
  bestSaved: {},
  lastTempo: 1,
  autoRamp: false,
  day: 0,
  piggy: 0,
  neighborDishes: {},
  // Filled when cooking for yourself unlocks (scenes/day.ts).
  pantry: [],
  spoilDay: 0,
  lastSpoiled: [],
  wasted: 0,
  upgrades: [],
  artStyle: 'cartoon3d',
  seen: [],
});
const store = new SaveStore<Save>('pantry.save.v1', defaults());

export let save: Save = defaults();

export async function loadSave(): Promise<void> {
  save = await store.load();
}

export function persist(): void {
  void store.save(save);
}

/** What is unlocked right now. */
export const unlocked = (): Features => features(save);

export function seen(intro: Intro): boolean {
  return !isNew(save.seen, intro);
}

export function markIntro(intro: Intro): void {
  save.seen = markSeen(save.seen, intro);
  persist();
}

/** Start over from day one (the art style stays). */
export function resetSave(): void {
  save = { ...defaults(), artStyle: save.artStyle };
  persist();
}
