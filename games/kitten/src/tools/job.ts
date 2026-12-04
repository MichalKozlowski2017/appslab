import { haptics } from '@appslab/core';
import { Group, type Object3D, Plane, type Ray, Vector3 } from 'three';
import { discard } from '../discard.ts';
import type { MessItem } from '../messes.ts';
import { PURR_EVERY, type World } from './tool.ts';

export type Kind = 'down' | 'move' | 'up';

const FLOOR = new Plane(new Vector3(0, 1, 0), -0.02);

/** One thing the hands do. Positions are in the space of the mess. */
export abstract class Job {
  abstract readonly hint: string;
  done = false;
  protected readonly world: World;
  protected readonly item: MessItem;
  /** Things that came along for the work. */
  protected readonly kit = new Group();
  /** Where the finger is on the floor, and whether it is down. */
  protected readonly at = new Vector3();
  protected held = false;
  private buzzIn = 0;

  constructor(world: World, item: MessItem) {
    this.world = world;
    this.item = item;
    item.model.add(this.kit);
  }

  /** The job begins: only now its tools come out. */
  start(): void {}

  point(kind: Kind, ray: Ray): void {
    this.held = kind !== 'up';
    if (kind === 'up') return this.release();
    if (!ray.intersectPlane(FLOOR, spot)) return;
    this.at.copy(spot).sub(this.item.model.position);
    this.touch(kind, ray);
  }

  protected touch(_kind: Kind, _ray: Ray): void {}
  protected release(): void {}

  update(dt: number): void {
    this.buzzIn -= dt;
  }

  /** Where it looks meanwhile. */
  get focus(): Vector3 {
    return this.at;
  }

  stop(): void {
    if (!this.done) this.settle();
    discard(this.kit);
  }

  /** Nothing stays in the air when the player goes away. */
  protected settle(): void {}

  protected puff(at: Vector3, color: string, count = 4, size = 0.016): void {
    this.world.puffs.spawn(spot.copy(at).add(this.item.model.position), { color, count, size, up: 0.6, speed: 0.4, spread: 0.04 });
  }

  /** A piece is gone. They share what they are made of, so only the last one takes it along. */
  protected take(bit: Object3D): void {
    const { bits } = this.item;
    bits.splice(bits.indexOf(bit), 1);
    if (bits.length) bit.removeFromParent();
    else discard(bit);
  }

  /** Many small successes feel like one long purr. */
  protected tick(): void {
    if (this.buzzIn > 0) return;
    this.buzzIn = PURR_EVERY;
    haptics.tap();
  }

  protected finish(): void {
    this.done = true;
    this.world.voice.pop();
    haptics.success();
  }
}

export type Work = new (world: World, item: MessItem) => Job;

const spot = new Vector3();
