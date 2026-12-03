import { clamp, type Rng, Sound } from '@appslab/core';
import type { ThingId } from './sim/things.ts';

/** Every sound of the kitten is computed here, so the prototype needs no recordings. */
export class Voice {
  private readonly sound = new Sound();
  private readonly rng: Rng;
  private purrGain: GainNode | null = null;
  private calls: AudioBuffer[] = [];

  constructor(rng: Rng) {
    this.rng = rng;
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

  pop(): void {
    this.sound.synth([{ wave: 'sine', freq: 420, freqEnd: 760, duration: 0.1, volume: 0.22 }]);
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

  thud(): void {
    this.sound.synth([{ wave: 'sine', freq: 170, freqEnd: 70, duration: 0.13, volume: 0.4 }]);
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
      case 'key':
        return this.sound.synth([4300, 5900, 3700].map((freq, i) => ({ wave: 'triangle' as const, freq, duration: 0.09, delay: i * 0.05, volume: 0.06 * v })), { pitch });
      case 'mug':
        return this.sound.synth([
          { wave: 'sine', freq: 1250, freqEnd: 1180, duration: 0.16, volume: 0.2 * v },
          { wave: 'noise', freq: 1, duration: 0.04, volume: 0.22 * v, filter: 'bandpass', filterFreq: 2400 },
        ], { pitch });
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
