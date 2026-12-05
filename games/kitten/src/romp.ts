import { haptics } from '@appslab/core';
import type { Vector3 } from 'three';
import { tx } from './locales/index.ts';
import type { Messes } from './messes.ts';
import type { RoomId } from './sim/home.ts';
import { frolic, FROLICS, hush, type Mess, playful } from './sim/life.ts';
import type { World } from './tools/tool.ts';

/** Quiet seconds of a visit before the kitten gets up to something in front of the player. */
const AFTER = 35;
/** It has to get there in this time, or it thinks better of it. */
const PATIENCE = 6;
/** Seconds of running in circles before it happens: time enough to stop it. */
const WHIRL = 2.6;

/** Mischief the player can watch, and stop with a touch. At most once a visit: see `playful`. */
export class Romp {
  private readonly world: World;
  private readonly messes: Messes;
  /** It has made the mess. */
  private readonly made: (mess: Mess) => void;
  private quiet = 0;
  private plan: { mess: Mess; room: RoomId; at: Vector3; time: number; whirl: number | null } | null = null;

  constructor(world: World, messes: Messes, made: (mess: Mess) => void) {
    this.world = world;
    this.messes = messes;
    this.made = made;
  }

  get on(): boolean {
    return this.plan !== null;
  }

  /** `free`: nothing else goes on. `touched`: the player's finger is on the kitten. */
  update(dt: number, free: boolean, touched: boolean, room: RoomId): void {
    if (this.plan) return this.go(dt, this.plan, free && room === this.plan.room, touched);
    if (!free || touched) return;
    this.quiet += dt;
    const { life, mind, name, hud, voice } = this.world;
    if (this.quiet < AFTER || mind.busy || mind.asleep || !playful(life) || (mind.mood !== 'happy' && mind.mood !== 'content') || !hud.quiet) return;
    // Another one than last time.
    const first = (life.deeds.tidy ?? 0) % FROLICS.length;
    const mess = [...FROLICS.slice(first), ...FROLICS.slice(0, first)].find((m) => this.messes.room(m) === room);
    if (!mess) return;
    this.quiet = 0;
    const at = this.messes.place(mess);
    this.plan = { mess, room, at, time: 0, whirl: null };
    mind.call(at);
    hud.say(tx.romps.title(name), tx.romps.text, 4);
    voice.trill();
    haptics.tap();
  }

  private go(dt: number, plan: NonNullable<Romp['plan']>, free: boolean, touched: boolean): void {
    const { life, mind, kitten, hud, hearts, voice } = this.world;
    plan.time += dt;
    if (touched) {
      this.plan = null;
      hush(life);
      kitten.boop();
      hearts.spawn(kitten.headPoint());
      voice.meow();
      hud.say(...tx.romps.stopped, 3);
      return haptics.hit();
    }
    // The player has something better to do.
    if (!free || plan.time > PATIENCE) {
      this.plan = null;
      return;
    }
    if (plan.whirl === null) {
      if (mind.activity === 'walk') return;
      mind.revel();
      plan.whirl = 0;
      return;
    }
    plan.whirl += dt;
    if (plan.whirl < WHIRL) return;
    this.plan = null;
    frolic(life, plan.mess);
    kitten.bounce(1.4);
    haptics.heavy();
    this.world.puffs.spawn(plan.at, { color: '#fff1dd', count: 18, size: 0.034, up: 0.7, speed: 1, spread: 0.18, lasts: 0.9 });
    // Off to the side, where it can admire its work.
    mind.call({ x: plan.at.x + (plan.at.x > mind.base ? -0.55 : 0.55), z: -0.35 });
    this.made(plan.mess);
  }
}
