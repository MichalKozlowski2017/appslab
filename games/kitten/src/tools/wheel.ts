import { clamp, damp, haptics } from '@appslab/core';
import { Plane, Vector3 } from 'three';
import { discard } from '../discard.ts';
import { tx } from '../locales/index.ts';
import { prop } from '../messes.ts';
import { roomX } from '../sim/home.ts';
import { ROUND, run } from '../sim/life.ts';
import type { Pointer } from '../stage.ts';
import type { Tool, World } from './tool.ts';

/** The middle of the drum, and how far from it the paws are. */
const HUB = 0.86;
const RADIUS = 0.745;
const Z = -0.1;
const FACE = new Plane(new Vector3(0, 0, 1), -0.35);
/** Metres per second: faster than this the kitten no longer keeps up. */
const FASTEST = 4.2;
const TUMBLE = 1.15;

/** The running wheel: the finger spins it, the kitten runs, and a round belly gets smaller. */
export class Wheel implements Tool {
  readonly guide = 'wheel';
  done = false;
  /** Runs a whole round. */
  finished = false;
  progress = 0;
  readonly seat = { x: 0, z: Z };
  readonly shot = { x: roomX('balcony'), y: 0.74, z: 0, width: 2.05, tilt: 0.14 };
  private readonly world: World;
  private readonly wheel = prop('wheel');
  private readonly last = new Vector3();
  private metres = 0;
  private counted = 0;
  private speed = 0;
  private angle = 0;
  private inside = 0;
  private grown = 0;
  private over = 0;
  /** Seconds left of going round with the drum. */
  private tumbling = 0;
  private rest = 0;
  private squeak = 0;
  private held = false;

  constructor(world: World) {
    this.world = world;
    this.wheel.position.set(roomX('balcony'), 0.01, Z);
    this.wheel.scale.setScalar(0.001);
    world.stage.scene.add(this.wheel);
  }

  get hint(): string {
    if (this.finished) return tx.wheel.cheer;
    if (this.tumbling > 0 || this.rest > 0) return tx.wheel.tooFast;
    return this.metres < 2 ? tx.hints.wheel : tx.wheel.left(Math.ceil(ROUND - this.metres));
  }

  point(kind: 'down' | 'move' | 'up', { ndc }: Pointer): void {
    const { raycaster, camera } = this.world.stage;
    raycaster.setFromCamera(ndc, camera);
    this.held = kind !== 'up';
    if (!this.held || !raycaster.ray.intersectPlane(FACE, spot)) return;
    // Whichever way it is pushed, it turns the way the kitten runs.
    if (kind === 'move' && this.inside > 0.9 && this.tumbling <= 0 && this.rest <= 0 && !this.finished) this.speed += Math.min(0.4, spot.distanceTo(this.last)) * 0.85;
    this.last.copy(spot);
  }

  update(dt: number): null {
    const { mind, kitten, voice, life, puffs } = this.world;
    const x = this.wheel.position.x;
    this.grown = Math.min(1, this.grown + dt * 2);
    this.wheel.scale.setScalar(Math.max(0.001, 1 - Math.exp(-this.grown * 6) * Math.cos(this.grown * 9)));
    const here = Math.hypot(mind.pos.x - x, mind.pos.z - Z) < 0.12 && mind.ground === 0;
    this.inside = damp(this.inside, here ? 1 : 0, 9, dt);
    this.speed *= Math.exp(-dt * (this.rest > 0 || this.finished ? 2.6 : 0.75));
    if (this.speed < 0.05 && !this.held) this.speed = 0;
    this.angle += (this.speed / RADIUS) * dt;
    const drum = this.wheel.getObjectByName('drum');
    if (drum) drum.rotation.z = -this.angle;

    let round = 0;
    if (this.tumbling > 0) {
      this.tumbling -= dt;
      // Once around with the drum, and down on its bottom.
      round = clamp(1 - this.tumbling / TUMBLE, 0, 1) * Math.PI * 2;
      if (this.tumbling <= 0) {
        round = 0;
        this.rest = 1.3;
        kitten.boop();
        kitten.meow();
        voice.thud();
        voice.meow();
        haptics.heavy();
        puffs.spawn(kitten.headPoint(), { color: '#ffd76a', count: 12, size: 0.022, up: 0.8, speed: 0.7, lasts: 1 });
      }
    } else if (this.speed > FASTEST) {
      this.tumbling = TUMBLE;
      this.speed = 3.4;
      voice.trill();
    }
    this.rest -= dt;
    // Along the inside of the drum, clockwise, the way it turns.
    mind.attend = { x: x - Math.sin(round) * RADIUS * 0.62, z: Z };
    // On its way here it may still be climbing down from somewhere.
    if (this.inside > 0.01) mind.pos.y = this.inside * 0.115 + (1 - Math.cos(round)) * RADIUS * 0.62;
    mind.roll = -round;
    mind.jog = !here && round === 0 && this.inside < 0.5 ? null : this.rest > 0 || this.finished ? 0 : Math.min(2.4, this.speed * 0.8);

    if (this.finished) {
      this.over += dt;
      this.done = this.over > 1.1;
      return null;
    }
    if (this.tumbling > 0 || this.inside < 0.9) return null;
    this.metres += this.speed * dt;
    this.progress = Math.min(1, this.metres / ROUND);
    if ((this.squeak -= this.speed * dt) < 0 && this.speed > 0.3) {
      this.squeak = 2.6;
      voice.swish();
      haptics.tap();
      if (this.speed > 2) puffs.spawn(spot.set(x - 0.5, 0.2, Z + 0.2), { color: '#fff1dd', count: 3, size: 0.022, up: 0.25, speed: 0.4 });
    }
    // Every metre counts, also when the player stops early.
    while (this.counted + 1 <= Math.min(this.metres, ROUND)) {
      this.counted++;
      run(life, 1);
    }
    if (this.metres < ROUND) return null;
    this.finished = true;
    voice.jingle();
    haptics.success();
    for (const color of ['#ff8fa0', '#ffd76a', '#7fc8bd']) puffs.spawn(kitten.headPoint(), { color, count: 14, size: 0.022, up: 1.5, speed: 0.9, lasts: 1.3 });
    return null;
  }

  stop(): void {
    const { mind, kitten } = this.world;
    mind.jog = null;
    // Still in the drum: it hops down to the floor, it is not put there in one frame (lesson code-51).
    if (this.inside > 0.01) mind.reveal(clamp(mind.pos.x, mind.base - 0.6, mind.base + 0.6), mind.pos.z);
    mind.roll = 0;
    discard(this.wheel);
  }
}

const spot = new Vector3();
