import type { SynthLayer } from '@funfactory/core';
import type { Game } from '@funfactory/kit2d';

/** Sound effects synthesised in code: soft, paper-and-glass sounds that fit a cozy shop. */
export const SFX = {
  pick: [
    { wave: 'noise', freq: 2000, filter: 'bandpass', filterFreq: 2400, filterFreqEnd: 3600, duration: 0.08, volume: 0.12 },
    { wave: 'sine', freq: 520, freqEnd: 760, duration: 0.07, volume: 0.1 },
  ],
  rotate: [{ wave: 'triangle', freq: 700, freqEnd: 940, duration: 0.06, volume: 0.12 }],
  /** Something lands in the bag (pitch set by weight). */
  thud: [
    { wave: 'noise', freq: 600, filter: 'lowpass', filterFreq: 900, filterFreqEnd: 250, duration: 0.12, volume: 0.35 },
    { wave: 'sine', freq: 150, freqEnd: 70, duration: 0.12, volume: 0.32 },
    { wave: 'noise', freq: 3000, filter: 'bandpass', filterFreq: 3200, duration: 0.05, volume: 0.06, delay: 0.02 },
  ],
  crunch: [
    { wave: 'noise', freq: 1800, filter: 'bandpass', filterFreq: 1600, duration: 0.05, volume: 0.3 },
    { wave: 'noise', freq: 1800, filter: 'bandpass', filterFreq: 2400, duration: 0.05, volume: 0.25, delay: 0.06 },
    { wave: 'noise', freq: 1800, filter: 'bandpass', filterFreq: 1200, duration: 0.08, volume: 0.25, delay: 0.12 },
    { wave: 'sawtooth', freq: 220, freqEnd: 90, duration: 0.25, volume: 0.06, filter: 'lowpass', filterFreq: 900 },
  ],
  nope: [
    { wave: 'triangle', freq: 330, freqEnd: 260, duration: 0.09, volume: 0.15 },
    { wave: 'triangle', freq: 260, freqEnd: 200, duration: 0.11, volume: 0.13, delay: 0.09 },
  ],
  done: [523, 659, 784, 1047].map((freq, i) => ({ wave: 'triangle' as const, freq, duration: 0.22, volume: 0.14, delay: i * 0.09 })),
  /** Promo grabbed: a register ding. */
  ding: [
    { wave: 'sine', freq: 1568, duration: 0.35, volume: 0.16 },
    { wave: 'sine', freq: 2093, duration: 0.3, volume: 0.08, delay: 0.04 },
    { wave: 'noise', freq: 5000, filter: 'highpass', filterFreq: 5000, duration: 0.04, volume: 0.06 },
  ],
  /** A promo lights up. */
  blip: [{ wave: 'sine', freq: 880, freqEnd: 1180, duration: 0.07, volume: 0.07 }],
  /** Another shopper took it. */
  swish: [
    { wave: 'noise', freq: 900, filter: 'bandpass', filterFreq: 700, filterFreqEnd: 2600, duration: 0.25, volume: 0.18, attack: 0.04 },
  ],
  offer: [
    { wave: 'triangle', freq: 660, duration: 0.1, volume: 0.14 },
    { wave: 'triangle', freq: 990, duration: 0.14, volume: 0.14, delay: 0.1 },
  ],
  tempoUp: [440, 554, 659, 880].map((freq, i) => ({ wave: 'square' as const, freq, duration: 0.1, volume: 0.06, delay: i * 0.05, filter: 'lowpass' as const, filterFreq: 2600 })),
  tempoDown: [659, 554, 440].map((freq, i) => ({ wave: 'triangle' as const, freq, duration: 0.12, volume: 0.1, delay: i * 0.07 })),
  register: [
    { wave: 'noise', freq: 1500, filter: 'bandpass', filterFreq: 1800, duration: 0.3, volume: 0.12 },
    { wave: 'sine', freq: 1319, duration: 0.5, volume: 0.15, delay: 0.3 },
    { wave: 'sine', freq: 1760, duration: 0.6, volume: 0.12, delay: 0.38 },
  ],
  /** Beat of the promo hour (gets faster with the tempo). */
  kick: [{ wave: 'sine', freq: 120, freqEnd: 50, duration: 0.12, volume: 0.22 }],
  hat: [{ wave: 'noise', freq: 8000, filter: 'highpass', filterFreq: 7000, duration: 0.03, volume: 0.05 }],
  tick: [{ wave: 'triangle', freq: 1200, duration: 0.03, volume: 0.05 }],
} satisfies Record<string, SynthLayer[]>;

export type SfxName = keyof typeof SFX;

export function sfx(game: Game, name: SfxName, pitch = 1, volume = 1): void {
  game.sound.synth(SFX[name], { pitch: pitch * game.rng.range(0.97, 1.03), volume });
}
