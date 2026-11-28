import { SaveStore } from '@funfactory/core';

export interface Save {
  /** Next bag to pack (0-based). */
  packLevel: number;
  /** Best stars per finished bag. */
  packStars: number[];
  /** Best savings (grosze) per starting tempo id. */
  bestSaved: Record<string, number>;
  lastTempo: number;
  autoRamp: boolean;
}

const store = new SaveStore<Save>('pantry.save.v1', { packLevel: 0, packStars: [], bestSaved: {}, lastTempo: 1, autoRamp: false });

export let save: Save = { packLevel: 0, packStars: [], bestSaved: {}, lastTempo: 1, autoRamp: false };

export async function loadSave(): Promise<void> {
  save = await store.load();
}

export function persist(): void {
  void store.save(save);
}
