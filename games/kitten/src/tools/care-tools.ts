import { clamp, haptics } from '@appslab/core';
import { pl } from '../locales/pl.ts';
import { roomX } from '../sim/home.ts';
import { count } from '../sim/stickers.ts';
import { type CoatId, COATS } from '../kitten/coats.ts';
import { brush, dry, scoop, wash } from '../sim/life.ts';
import type { Litter } from '../litter.ts';
import type { Pointer } from '../stage.ts';
import type { Stroke, Tool, World } from './tool.ts';

/** Rubbing faster than this does not help any more. */
const FULL_SPEED = 0.5;
const FRONT = { x: 0, z: 0.1 };
const effort = (speed: number) => clamp(speed / FULL_SPEED, 0, 1);

/** Picking the clumps out of the litter box, one by one. */
export class Scooping implements Tool {
  hint = pl.hints.scoop;
  icon = 'scoop';
  done = false;
  seat = { x: -0.7, z: 0.2 };
  shot = { x: roomX('bath') + 1.06, y: 0.16, z: -0.78, width: 1.12, tilt: 0.86 };
  private readonly world: World;
  private readonly litter: Litter;
  private finished = 0;

  constructor(world: World, litter: Litter) {
    this.world = world;
    this.litter = litter;
  }

  point(kind: 'down' | 'move' | 'up', { ndc }: Pointer): void {
    if (kind === 'up') return;
    const { raycaster, camera } = this.world.stage;
    raycaster.setFromCamera(ndc, camera);
    const at = this.litter.pick(raycaster.ray);
    if (!at) return;
    const { life, puffs, voice } = this.world;
    scoop(life);
    count(life, 'scoop');
    puffs.spawn(at, { color: '#efe2c8', count: 8, size: 0.013, up: 0.7 });
    voice.swish();
    haptics.hit();
    if (life.litter === 0) {
      puffs.spawn(at, { color: '#ffd76a', count: 16, size: 0.016, up: 1.1, speed: 0.6, lasts: 1 });
      voice.pop();
      haptics.success();
      this.hint = pl.clean;
    }
  }

  update(dt: number): null {
    if (this.world.life.litter === 0 && (this.finished += dt) > 1.3) this.done = true;
    return null;
  }

  stop(): void {}
}

/** Soap, water, towel. A kitten that stays wet catches a cold. */
export class Bathing implements Tool {
  hint = pl.hints.wait;
  icon: string | undefined;
  progress = 0;
  done = false;
  shot: Tool['shot'] = { x: roomX('bath') - 0.6, y: 0.6, z: -1.1, width: 1.62, tilt: 0.26 };
  private phase: 'wait' | 'soap' | 'rinse' | 'towel' = 'wait';
  private readonly world: World;
  private drip = 0;

  constructor(world: World) {
    this.world = world;
    world.mind.food = 0;
  }

  rub(dt: number, { point, speed }: Stroke): void {
    const { life, puffs, voice, mind } = this.world;
    const work = effort(speed) * dt;
    this.drip += work;
    const splash = this.drip > 0.12;
    if (splash) this.drip = 0;
    switch (this.phase) {
      case 'soap':
        this.world.foam = Math.min(1, this.world.foam + work * 0.55);
        wash(life, work * 0.52);
        this.progress = this.world.foam;
        if (splash) puffs.spawn(point, { color: '#ffffff', count: 3, size: 0.035, up: 0.15, gravity: -0.1, speed: 0.12, lasts: 1.3 });
        if (this.world.foam >= 1) this.enter('rinse');
        return;
      case 'rinse':
        this.world.foam = Math.max(0, this.world.foam - work * 0.65);
        this.progress = 1 - this.world.foam;
        if (splash) {
          puffs.spawn(point, { color: '#9fdcff', count: 6, size: 0.018, up: 0.4, gravity: 3, speed: 0.5 });
          voice.pour();
        }
        if (this.world.foam > 0) return;
        life.dirt = 0;
        mind.leave();
        this.enter('towel');
        return;
      case 'towel':
        if (mind.ground > 0) return;
        dry(life, work * 0.52);
        this.progress = 1 - life.wet;
        if (splash) puffs.spawn(point, { color: '#bfe8ff', count: 2, size: 0.012 });
        if (life.wet === 0) this.enter('wait');
    }
  }

  private enter(phase: Bathing['phase']): void {
    const { voice, mind, hearts, kitten } = this.world;
    const over = this.phase === 'towel';
    this.phase = phase;
    this.progress = 0;
    voice.pop();
    haptics.success();
    if (phase === 'wait') {
      this.done = over;
      for (let i = 0; i < 3; i++) hearts.spawn(kitten.headPoint());
      return;
    }
    this.hint = pl.hints[phase];
    this.icon = phase === 'soap' ? 'shampoo' : phase === 'rinse' ? 'shower' : 'towel';
    if (phase !== 'towel') return;
    mind.attend = { x: mind.base - 0.3, z: 0.05 };
    this.shot = { x: mind.base - 0.3, y: 0.55, z: 0, width: 1.5, tilt: 0.24 };
  }

  update(): null {
    if (this.phase !== 'wait' || this.done) return null;
    // Asked again, in case something else came between.
    this.world.mind.goUse('tub', Infinity);
    if (this.world.mind.station === 'tub') {
      this.world.kitten.meow();
      this.world.voice.meow();
      this.enter('soap');
    }
    return null;
  }

  stop(): void {
    if (this.phase !== 'towel') this.world.mind.leave();
    this.world.foam = 0;
  }
}

const GINGER = ['#ffe9cf', '', '#f0a052'] as const;

export class Brushing implements Tool {
  seat = FRONT;
  hint = pl.hints.brush;
  icon = 'brush';
  done = false;
  private readonly world: World;
  private hair = 0;
  private combed = 0;

  constructor(world: World) {
    this.world = world;
  }

  get progress(): number {
    return this.world.life.coat;
  }

  rub(dt: number, { point, speed }: Stroke): void {
    const { life, puffs, voice } = this.world;
    const work = effort(speed) * dt;
    const shaggy = life.coat < 1;
    brush(life, work * 0.11);
    if ((this.hair += work) > 0.2 && shaggy) {
      this.hair = 0;
      const [light, , dark] = COATS[(life.decor.fur as CoatId | undefined) ?? 'ginger'] ?? GINGER;
      for (const color of [light, dark]) puffs.spawn(point, { color, count: 5, size: 0.0085, long: 5, up: 0.35, gravity: 0.35, speed: 0.25, lasts: 1.4 });
      voice.swish();
      haptics.tap();
    }
    if (life.coat < 1 || this.combed > 0) return;
    this.hint = pl.combed;
    this.combed = 1.2;
    this.world.hearts.spawn(point);
    haptics.success();
  }

  update(dt: number): null {
    if (this.combed > 0 && (this.combed -= dt) <= 0) this.done = true;
    return null;
  }

  stop(): void {}
}

/** Holds an instrument or a medicine to the fur until the ring is full. */
export class Treating implements Tool {
  seat = FRONT;
  hint: string;
  icon: string;
  progress = 0;
  done = false;
  private readonly seconds: number;
  private readonly finish: () => void;

  constructor(hint: string, icon: string, seconds: number, finish: () => void) {
    this.hint = hint;
    this.icon = icon;
    this.seconds = seconds;
    this.finish = finish;
  }

  rub(dt: number): void {
    if (this.done) return;
    this.progress = Math.min(1, this.progress + dt / this.seconds);
    if (this.progress < 1) return;
    this.done = true;
    this.finish();
  }

  update(): null {
    return null;
  }

  stop(): void {}
}

