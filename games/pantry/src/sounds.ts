import { SoundBank } from '@funfactory/core';
import type { Game } from '@funfactory/kit2d';
import type { MaterialId } from './sim/materials.ts';

/**
 * Recorded sounds (CC0, Kenney: see CREDITS.md), softened and levelled in public/audio. The synthesised
 * effects in sfx.ts stay for what has no recording yet.
 */
const GROUPS = {
  pop: { files: ['pop-1.m4a', 'pop-2.m4a', 'pop-3.m4a'], volume: 0.35, pitch: [0.95, 1.1], gap: 0.04 },
  rustle: { files: ['rustle-1.m4a', 'rustle-2.m4a', 'rustle-3.m4a', 'rustle-4.m4a'], volume: 0.5, pitch: [0.9, 1.1], gap: 0.15 },
  thudSoft: { files: ['thud-soft-1.m4a', 'thud-soft-2.m4a', 'thud-soft-3.m4a', 'thud-soft-4.m4a', 'thud-soft-5.m4a'], volume: 0.3, gap: 0.05 },
  thudWood: { files: ['thud-wood-1.m4a', 'thud-wood-2.m4a', 'thud-wood-3.m4a', 'thud-wood-4.m4a', 'thud-wood-5.m4a'], volume: 0.45, gap: 0.05 },
  clink: { files: ['clink-1.m4a', 'clink-2.m4a', 'clink-3.m4a', 'clink-4.m4a', 'clink-5.m4a'], volume: 0.22, pitch: [1, 1.12], gap: 0.06 },
  page: { files: ['page-1.m4a', 'page-2.m4a', 'page-3.m4a'], volume: 0.7, gap: 0.1 },
} as const;

export type SoundName = keyof typeof GROUPS;

let bank: SoundBank<SoundName> | null = null;

/** Registers the recordings; they decode after the first touch. */
export function initSounds(game: Game): void {
  bank = new SoundBank<SoundName>(game.sound, game.rng, `${import.meta.env.BASE_URL}audio`, GROUPS);
  void bank.load();
}

export function play(name: SoundName, volume = 1, pitch = 1): void {
  bank?.play(name, { volume, pitch });
}

/** The sound of a product being squeezed (some materials are silent). */
export function pressSound(m: MaterialId): void {
  if (m === 'soft') play('rustle', 0.7);
  else if (m === 'sack') play('rustle', 1, 0.75);
}

/** The sound of a product put down, louder for a faster landing. */
export function landSound(m: MaterialId, speed = 1): void {
  const v = Math.min(1, 0.5 + speed * 0.5);
  switch (m) {
    case 'soft':
      play('thudSoft', v, 1.1);
      break;
    case 'sack':
      play('thudSoft', v, 0.8);
      play('rustle', v * 0.6, 0.8);
      break;
    case 'springy':
      play('thudSoft', v, 1.25);
      break;
    case 'hard':
      play('thudWood', v);
      break;
    case 'liquid':
      play('thudWood', v, 0.85);
      break;
    case 'fragile':
      play('clink', v);
      break;
  }
}
