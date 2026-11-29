import type { Sound } from './audio.ts';
import type { Rng } from './random.ts';

/**
 * Recorded sound effects in named groups: each group has a few variants, a pitch range and a minimum gap,
 * so fast repeated touches never sound like a machine gun and never pile up into noise. Groups belong to
 * a bus (effects, ambience, music) with its own volume, which the player can set separately.
 */

export type Bus = 'sfx' | 'ambient' | 'music';

export interface BankGroup {
  /** File names (without the base path) of the variants. */
  files: readonly string[];
  volume?: number;
  /** Playback rate range, e.g. [0.95, 1.05]. */
  pitch?: readonly [number, number];
  /** Seconds before the group may sound again (closer requests are dropped). */
  gap?: number;
  bus?: Bus;
}

export interface BankPlay {
  volume?: number;
  /** Extra rate multiplier (e.g. heavier things sound lower). */
  pitch?: number;
}

export class SoundBank<Name extends string> {
  private readonly sound: Sound;
  private readonly rng: Rng;
  private readonly groups: Record<Name, BankGroup>;
  private readonly base: string;
  private readonly lastAt = new Map<Name, number>();
  private readonly lastVariant = new Map<Name, number>();
  private readonly volumes: Record<Bus, number> = { sfx: 1, ambient: 1, music: 1 };

  constructor(sound: Sound, rng: Rng, base: string, groups: Record<Name, BankGroup>) {
    this.sound = sound;
    this.rng = rng;
    this.base = base.endsWith('/') ? base : `${base}/`;
    this.groups = groups;
    for (const g of Object.values<BankGroup>(groups)) for (const f of g.files) sound.add(this.key(f), this.base + f);
  }

  /** Fetches and decodes every variant (decoding waits for the first touch on iOS). */
  load(): Promise<void> {
    const names = Object.values<BankGroup>(this.groups).flatMap((g) => g.files.map((f) => this.key(f)));
    return this.sound.load(names);
  }

  setVolume(bus: Bus, volume: number): void {
    this.volumes[bus] = Math.max(0, Math.min(1, volume));
  }

  volume(bus: Bus): number {
    return this.volumes[bus];
  }

  /** Plays one variant of the group. False when it was skipped (too soon, muted, not loaded yet). */
  play(name: Name, opts: BankPlay = {}): boolean {
    const g = this.groups[name];
    const now = this.sound.audio?.currentTime ?? 0;
    const last = this.lastAt.get(name);
    if (last !== undefined && now - last < (g.gap ?? 0.05)) return false;
    const volume = (g.volume ?? 1) * (opts.volume ?? 1) * this.volumes[g.bus ?? 'sfx'];
    if (volume <= 0) return false;
    const index = this.pick(name, g.files.length);
    const [lo, hi] = g.pitch ?? [0.96, 1.04];
    const ok = this.sound.sample(this.key(g.files[index]!), { volume, rate: this.rng.range(lo, hi) * (opts.pitch ?? 1) });
    if (ok) {
      this.lastAt.set(name, now);
      this.lastVariant.set(name, index);
    }
    return ok;
  }

  /** A random variant, never the same one twice in a row. */
  private pick(name: Name, count: number): number {
    if (count <= 1) return 0;
    const prev = this.lastVariant.get(name);
    let i = this.rng.int(0, count - 1);
    if (i === prev) i = (i + 1) % count;
    return i;
  }

  private key(file: string): string {
    return `bank:${this.base}${file}`;
  }
}
