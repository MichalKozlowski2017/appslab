import type { Sound } from '@appslab/core';

/** Synthesised sounds (no audio files in the prototype). */
export function sfx(sound: Sound) {
  return {
    key(pitch = 1): void {
      sound.synth([{ wave: 'noise', freq: 1, duration: 0.03, volume: 0.12, filter: 'bandpass', filterFreq: 3200 * pitch }]);
    },
    back(): void {
      sound.synth([{ wave: 'noise', freq: 1, duration: 0.04, volume: 0.1, filter: 'bandpass', filterFreq: 1800 }]);
    },
    stamp(level: number): void {
      sound.synth([
        { wave: 'sine', freq: 140, freqEnd: 55, duration: 0.18, volume: 0.55 },
        { wave: 'noise', freq: 1, duration: 0.08, volume: 0.35, filter: 'lowpass', filterFreq: 1400 },
        { wave: 'triangle', freq: 660 + level * 220, duration: 0.25, volume: 0.12, delay: 0.05 },
        ...(level === 2 ? [{ wave: 'triangle' as const, freq: 1320, duration: 0.3, volume: 0.1, delay: 0.12 }] : []),
      ]);
    },
    unknown(): void {
      sound.synth([{ wave: 'square', freq: 180, freqEnd: 140, duration: 0.12, volume: 0.08 }]);
    },
    drumTick(pitch = 1): void {
      sound.synth([{ wave: 'triangle', freq: 900 * pitch, duration: 0.03, volume: 0.12 }]);
    },
    drumLand(): void {
      sound.synth([
        { wave: 'sine', freq: 110, freqEnd: 40, duration: 0.3, volume: 0.7 },
        { wave: 'noise', freq: 1, duration: 0.12, volume: 0.4, filter: 'lowpass', filterFreq: 900 },
      ]);
    },
    warn(): void {
      sound.synth([{ wave: 'sine', freq: 1050, duration: 0.06, volume: 0.15 }]);
    },
    end(): void {
      sound.synth([
        { wave: 'triangle', freq: 523, duration: 0.2, volume: 0.2 },
        { wave: 'triangle', freq: 392, duration: 0.35, volume: 0.2, delay: 0.15 },
      ]);
    },
    fanfare(): void {
      sound.synth([
        { wave: 'triangle', freq: 523, duration: 0.15, volume: 0.2 },
        { wave: 'triangle', freq: 659, duration: 0.15, volume: 0.2, delay: 0.1 },
        { wave: 'triangle', freq: 784, duration: 0.3, volume: 0.22, delay: 0.2 },
      ]);
    },
  };
}

export type Sfx = ReturnType<typeof sfx>;
