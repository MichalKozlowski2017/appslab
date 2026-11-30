import { Rng, type Sound, SoundBank } from '@appslab/core';

/** Recorded effects (CC0, Kenney: see CREDITS.md) in public/audio; the synthesised ones below are the fallback. */
const GROUPS = {
  key: { files: ['key-1.m4a', 'key-2.m4a', 'key-3.m4a', 'key-4.m4a'], volume: 0.8, pitch: [0.95, 1.06], gap: 0.02 },
  back: { files: ['back.m4a'], volume: 0.7, gap: 0.03 },
  stamp0: { files: ['stamp-0.m4a'], volume: 0.9 },
  stamp1: { files: ['stamp-1.m4a'], volume: 0.9 },
  stamp2: { files: ['stamp-2.m4a'], volume: 0.9 },
  drumTick: { files: ['drum-tick.m4a'], volume: 0.8, pitch: [0.97, 1.05] },
  drumLand: { files: ['drum-land.m4a'], volume: 0.9 },
  warn: { files: ['warn.m4a'], volume: 0.55 },
  timeUp: { files: ['time-up.m4a'], volume: 0.9 },
  complete: { files: ['complete.m4a'], volume: 0.9 },
  unknown: { files: ['unknown.m4a'], volume: 0.6 },
  ui: { files: ['ui-tap.m4a'], volume: 0.7, gap: 0.05 },
  share: { files: ['share.m4a'], volume: 0.8 },
} as const;
type Name = keyof typeof GROUPS;

let bank: SoundBank<Name> | null = null;
/** Recordings decoded: from now on a skipped play (gap, mute) stays silent instead of falling back. */
let ready = false;

/** Registers the recordings once; they decode after the first touch. */
export function initSounds(sound: Sound): void {
  if (bank) return;
  // Sounds draw from their own RNG, so playing them never shifts the game's seeded letters (?seed=).
  bank = new SoundBank<Name>(sound, new Rng(0x5eed), `${import.meta.env.BASE_URL}audio`, GROUPS);
  void bank.load().then(() => (ready = true));
}

/** Plays a recording when it is loaded, otherwise the synthesised fallback. */
function rec(name: Name, fallback: () => void, volume = 1, pitch = 1): void {
  if (!bank?.play(name, { volume, pitch }) && !ready) fallback();
}

/** Synthesised sounds: the fallback when recordings are not registered (tests, first frames). */
function synth(sound: Sound) {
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

/** Game sound effects: recordings with a synthesised fallback. */
export function sfx(sound: Sound) {
  const fb = synth(sound);
  return {
    key: (pitch = 1) => rec('key', () => fb.key(pitch), 1, pitch),
    back: () => rec('back', fb.back),
    stamp: (level: number) => rec(level >= 2 ? 'stamp2' : level === 1 ? 'stamp1' : 'stamp0', () => fb.stamp(level)),
    unknown: () => rec('unknown', fb.unknown),
    drumTick: (pitch = 1) => rec('drumTick', () => fb.drumTick(pitch), 1, pitch),
    drumLand: () => rec('drumLand', fb.drumLand),
    warn: () => rec('warn', fb.warn),
    end: () => rec('timeUp', fb.end),
    fanfare: () => rec('complete', fb.fanfare),
    ui: () => rec('ui', () => fb.key(0.7)),
    share: () => rec('share', fb.fanfare),
  };
}

export type Sfx = ReturnType<typeof sfx>;
