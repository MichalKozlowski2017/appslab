import { clamp, type Rng, Sound } from '@appslab/core';
import type { ThingId } from './sim/things.ts';

export type Track = 'day' | 'evening';

/** Seconds of the recording that repeat without a seam. */
const LOOPS: Record<Track, readonly [number, number]> = { day: [0.005, 54.862], evening: [0.005, 42.358] };
const MUSIC_LEVEL = 0.3;
const FADE = 2.5;

/** Every sound of the kitten is computed here; only the music is recorded. */
export class Voice {
  private readonly sound = new Sound();
  private readonly rng: Rng;
  private purrGain: GainNode | null = null;
  private calls: AudioBuffer[] = [];
  private music: { track: Track | null; gain: GainNode | null; source: AudioBufferSourceNode | null } = { track: null, gain: null, source: null };
  private heard: BaseAudioContext | null = null;
  private loud = true;

  constructor(rng: Rng) {
    this.rng = rng;
    for (const track of ['day', 'evening'] as const) this.sound.add(track, `sound/music-${track}.m4a`);
    // After a night in the background iOS leaves the old audio context mute.
    this.sound.recoverAfterBackground = true;
  }

  /** 0 = silence, 1 = the happiest purr. Call every frame. */
  purr(level: number): void {
    const ctx = this.sound.audio;
    const output = this.sound.output;
    if (!ctx || !output || ctx.state !== 'running') return;
    if (this.purrGain?.context !== ctx) {
      this.purrGain = null;
      if (level <= 0) return;
      const source = ctx.createBufferSource();
      source.buffer = this.purrBuffer(ctx);
      source.loop = true;
      this.purrGain = ctx.createGain();
      this.purrGain.gain.value = 0;
      source.connect(this.purrGain).connect(output);
      source.start();
    }
    this.purrGain.gain.setTargetAtTime(level * 0.85, ctx.currentTime, 0.25);
  }

  /** Background music, null for none. Call every frame: after a night in the background the audio starts anew. */
  play(wanted: Track | null, sounds: boolean): void {
    const ctx = this.sound.audio;
    if (!ctx || ctx.state !== 'running') return;
    if (this.heard !== ctx || this.loud !== sounds) {
      if (this.heard !== ctx) this.music = { track: null, gain: null, source: null };
      this.heard = ctx;
      this.loud = sounds;
      this.sound.setVolume(sounds ? 1 : 0);
    }
    const track = sounds ? wanted : null;
    const old = this.music;
    if (track === old.track) return;
    this.music = { track, gain: null, source: null };
    if (old.gain) {
      old.gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 4);
      old.source!.stop(ctx.currentTime + FADE);
    }
    if (old.track) this.sound.unload([old.track]);
    if (track) void this.start(track);
  }

  private async start(track: Track): Promise<void> {
    const music = this.music;
    const buffer = await this.sound.buffer(track);
    const ctx = this.sound.audio;
    const output = this.sound.output;
    if (!buffer || !ctx || !output || this.music !== music) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    [source.loopStart, source.loopEnd] = LOOPS[track];
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(MUSIC_LEVEL, ctx.currentTime, FADE / 2);
    source.connect(gain).connect(output);
    source.start(0, source.loopStart);
    Object.assign(music, { gain, source });
  }

  meow(volume = 1): void {
    const ctx = this.sound.audio;
    const output = this.sound.output;
    if (!ctx || !output || ctx.state !== 'running') return;
    if (!this.calls.length) this.calls = [0.42, 0.55, 0.34].map((seconds, i) => this.callBuffer(ctx, seconds, 560 + i * 60));
    const source = ctx.createBufferSource();
    source.buffer = this.calls[this.rng.int(0, this.calls.length - 1)]!;
    source.playbackRate.value = this.rng.range(0.94, 1.08);
    const gain = ctx.createGain();
    gain.gain.value = 0.28 * volume;
    source.connect(gain).connect(output);
    source.start();
  }

  munch(): void {
    const pitch = this.rng.range(0.85, 1.2);
    this.sound.synth([
      { wave: 'noise', freq: 1, duration: 0.07, volume: 0.32, filter: 'bandpass', filterFreq: 2100, filterFreqEnd: 900 },
      { wave: 'noise', freq: 1, duration: 0.05, delay: 0.06, volume: 0.2, filter: 'bandpass', filterFreq: 3200, filterFreqEnd: 1600 },
    ], { pitch });
  }

  pour(): void {
    this.sound.synth(Array.from({ length: 16 }, (_, i) => ({
      wave: 'noise' as const, freq: 1, duration: 0.045, delay: 0.25 + i * 0.05 + this.rng.range(0, 0.03), volume: 0.2, filter: 'bandpass' as const,
      filterFreq: this.rng.range(1800, 4200),
    })));
  }

  /** Water in a pot, higher the fuller it is. */
  trickle(full: number): void {
    const freq = 330 + full * 520 + this.rng.range(-40, 40);
    this.sound.synth([
      { wave: 'sine', freq, freqEnd: freq * 1.5, duration: 0.06, volume: 0.09 },
      { wave: 'noise', freq: 1, duration: 0.07, volume: 0.06, filter: 'bandpass', filterFreq: 1400 + full * 1800 },
    ]);
  }

  /** The bird at the window. */
  tweet(): void {
    const pitch = this.rng.range(0.9, 1.15);
    this.sound.synth([0, 0.11, 0.2, 0.42, 0.5].map((delay, i) => ({
      wave: 'sine' as const, freq: 3100 + (i % 2) * 700, freqEnd: 3900 - (i % 2) * 500, duration: 0.08, delay, volume: 0.05,
    })), { pitch });
  }

  cough(): void {
    this.sound.synth([0, 0.22].flatMap((delay) => [
      { wave: 'noise' as const, freq: 1, duration: 0.11, delay, volume: 0.16 },
      { wave: 'triangle' as const, freq: 420, freqEnd: 210, duration: 0.1, delay, volume: 0.12 },
    ]));
  }

  pop(): void {
    this.sound.synth([{ wave: 'sine', freq: 420, freqEnd: 760, duration: 0.1, volume: 0.22 }]);
  }

  /** Buttons roll out of the purse and the new thing rings. */
  buy(): void {
    this.sound.synth([
      ...Array.from({ length: 5 }, (_, i) => ({ wave: 'triangle' as const, freq: 1250 + i * 130, freqEnd: 1000 + i * 130, duration: 0.05, delay: i * 0.06, volume: 0.12 })),
      ...[1319, 1760, 2637].map((freq, i) => ({ wave: 'sine' as const, freq, duration: 0.4, delay: 0.45 + i * 0.07, volume: 0.1 })),
    ]);
  }

  jingle(): void {
    this.sound.synth([2637, 3520, 4186].map((freq, i) => ({ wave: 'sine' as const, freq, duration: 0.35, delay: i * 0.03, volume: 0.07 })));
  }

  /** Piano, white keys of a scale without wrong notes. */
  note(key: number): void {
    const freq = 523.25 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][key]! / 12);
    this.sound.synth([
      { wave: 'triangle', freq, duration: 0.7, volume: 0.16 },
      { wave: 'sine', freq: freq * 2, duration: 0.35, volume: 0.05 },
    ]);
  }

  swish(): void {
    this.sound.synth([{ wave: 'noise', freq: 1, duration: 0.24, volume: 0.16, attack: 0.07, filter: 'bandpass', filterFreq: 700, filterFreqEnd: 2200 }]);
  }

  /** Click-clack of a camera. */
  shutter(): void {
    this.sound.synth([0, 0.09].map((delay) => ({ wave: 'noise' as const, freq: 1, duration: 0.045, delay, volume: 0.34, filter: 'highpass' as const, filterFreq: 1800 })));
  }

  /** The clippers. */
  snip(): void {
    this.sound.synth([
      { wave: 'noise', freq: 1, duration: 0.03, volume: 0.3, filter: 'highpass', filterFreq: 3200 },
      { wave: 'triangle', freq: 1900, freqEnd: 1200, duration: 0.05, delay: 0.025, volume: 0.12 },
    ]);
  }

  thud(): void {
    this.sound.synth([{ wave: 'sine', freq: 170, freqEnd: 70, duration: 0.13, volume: 0.4 }]);
  }

  /** Rubber on something hard. */
  bounce(strength: number): void {
    this.sound.synth([
      { wave: 'sine', freq: 210 + strength * 60, freqEnd: 120, duration: 0.11, volume: 0.16 + 0.3 * strength },
      { wave: 'noise', freq: 1, duration: 0.03, volume: 0.1 * strength, filter: 'bandpass', filterFreq: 1300 },
    ], { pitch: this.rng.range(0.94, 1.06) });
  }

  /** Springs of the sofa. */
  boing(): void {
    this.sound.synth([
      { wave: 'triangle', freq: 130, freqEnd: 330, duration: 0.2, volume: 0.34 },
      { wave: 'sine', freq: 260, freqEnd: 640, duration: 0.24, delay: 0.05, volume: 0.14 },
      { wave: 'sine', freq: 90, freqEnd: 60, duration: 0.12, volume: 0.3 },
    ]);
  }

  /** Sneaky little "prrt" before running off with something. */
  trill(): void {
    this.sound.synth(Array.from({ length: 6 }, (_, i) => ({ wave: 'triangle' as const, freq: 620 + i * 45, freqEnd: 700 + i * 45, duration: 0.05, delay: i * 0.045, volume: 0.13 })));
  }

  /** A thing is squeezed or hits the floor. */
  thing(id: ThingId, strength: number): void {
    const pitch = this.rng.range(0.94, 1.06);
    const v = strength;
    switch (id) {
      case 'duck':
        return this.sound.synth([
          { wave: 'square', freq: 780, freqEnd: 1250, duration: 0.09, volume: 0.07 * v, filter: 'lowpass', filterFreq: 2600 },
          { wave: 'square', freq: 1150, freqEnd: 820, duration: 0.11, delay: 0.1, volume: 0.06 * v, filter: 'lowpass', filterFreq: 2400 },
        ], { pitch });
      case 'bell':
        return this.sound.synth([3136, 4186, 5274].map((freq, i) => ({ wave: 'sine' as const, freq, duration: 0.3, delay: i * 0.035, volume: 0.07 * v })), { pitch });
      case 'spoon':
      case 'key':
        return this.sound.synth([4300, 5900, 3700].map((freq, i) => ({ wave: 'triangle' as const, freq, duration: 0.09, delay: i * 0.05, volume: 0.06 * v })), { pitch });
      case 'mug':
        return this.sound.synth([
          { wave: 'sine', freq: 1250, freqEnd: 1180, duration: 0.16, volume: 0.2 * v },
          { wave: 'noise', freq: 1, duration: 0.04, volume: 0.22 * v, filter: 'bandpass', filterFreq: 2400 },
        ], { pitch });
      case 'globe':
        // Glass, and the snow shaken inside.
        return this.sound.synth([
          { wave: 'sine', freq: 2100, freqEnd: 2050, duration: 0.22, volume: 0.1 * v },
          ...[3520, 4700, 3950, 5270].map((freq, i) => ({ wave: 'sine' as const, freq, duration: 0.18, delay: 0.06 + i * 0.07, volume: 0.035 * v })),
        ], { pitch });
      case 'shell':
      case 'glasses':
      case 'pinecone':
        return this.sound.synth([{ wave: 'triangle', freq: 1500, freqEnd: 1100, duration: 0.05, volume: 0.14 * v }, { wave: 'triangle', freq: 1250, freqEnd: 900, duration: 0.05, delay: 0.07, volume: 0.1 * v }], { pitch });
      default:
        return this.sound.synth([{ wave: 'noise', freq: 1, duration: 0.12, volume: 0.14 * v, attack: 0.02, filter: 'bandpass', filterFreq: 900, filterFreqEnd: 400 }], { pitch });
    }
  }

  /** Soft pulses, 25 a second while breathing in and 22 while breathing out. */
  private purrBuffer(ctx: AudioContext): AudioBuffer {
    const seconds = 2.6;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let phase = 0;
    let low = 0;
    let lower = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      const inhale = t < seconds * 0.48;
      const part = inhale ? t / (seconds * 0.48) : (t - seconds * 0.48) / (seconds * 0.52);
      phase += (inhale ? 25 : 22) / ctx.sampleRate;
      const pulse = Math.exp(-(phase % 1) * 5.5);
      const breath = Math.sin(clamp(part, 0, 1) * Math.PI) ** 0.6 * (inhale ? 0.8 : 1);
      low += (this.rng.range(-1, 1) - low) * 0.085;
      lower += (low - lower) * 0.12;
      const body = Math.sin(t * Math.PI * 2 * 108) * 0.1 + Math.sin(t * Math.PI * 2 * 215) * 0.06;
      data[i] = (lower * 4.2 + body) * pulse * breath;
    }
    return buffer;
  }

  /** "Mrreow": harmonics shaped by two moving formants, with a short trill at the start. */
  private callBuffer(ctx: AudioContext, seconds: number, pitch: number): AudioBuffer {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const u = i / data.length;
      const arch = Math.sin(u * Math.PI);
      const f0 = pitch * (0.86 + 0.42 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.85));
      phase += (f0 * Math.PI * 2) / ctx.sampleRate;
      const first = 480 + 620 * arch;
      const second = 2500 - 1250 * u;
      let v = 0;
      for (let h = 1; h <= 9; h++) {
        const f = f0 * h;
        const level = Math.exp(-(((f - first) / 420) ** 2)) + 0.5 * Math.exp(-(((f - second) / 520) ** 2)) + 0.05 / h;
        v += Math.sin(phase * h) * level;
      }
      const trill = u < 0.28 ? 0.6 + 0.4 * Math.sin((i / ctx.sampleRate) * Math.PI * 2 * 30) : 1;
      data[i] = v * trill * Math.min(1, u * 14) * Math.min(1, (1 - u) * 4) * 0.5;
    }
    return buffer;
  }
}
