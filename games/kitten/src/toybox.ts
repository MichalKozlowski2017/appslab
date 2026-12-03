import { clamp, damp, Spring } from '@appslab/core';
import { Euler, Group, type Object3D, Plane, Quaternion, type Ray, Vector3 } from 'three';
import type { Kitten } from './kitten/kitten.ts';
import { buildThing } from './models.ts';
import type { Mind } from './sim/mind.ts';
import { createThing, fall, MUG_HOME, nudge, type Place, type Thing, type ThingId } from './sim/things.ts';

/** A dragged thing moves in front of the kitten, so the finger never loses it behind the fur. */
const HAND_Z = 0.78;
const HAND_PLANE = new Plane(new Vector3(0, 0, 1), -HAND_Z);
/** Dragged towards the buttons, it glides over the floor instead of sinking into it. */
const FLOOR_PLANE = new Plane(new Vector3(0, 1, 0), -0.1);
const FINGER = 0.17;

const turned = (x: number, y: number, z: number) => new Quaternion().setFromEuler(new Euler(x, y, z));

/** How each thing sits in the mouth. */
const GRIP: Record<ThingId, { x: number; y: number; z: number; turn: Quaternion }> = {
  sock: { x: -0.05, y: -0.045, z: 0.02, turn: turned(0, 0, -Math.PI / 2 - 0.12) },
  duck: { x: 0, y: -0.045, z: 0.05, turn: turned(0, Math.PI / 2, 0) },
  hat: { x: 0, y: -0.1, z: 0.05, turn: turned(0.2, 0, 0.12) },
  bell: { x: 0, y: -0.085, z: 0.045, turn: turned(0, 0.4, 0) },
  key: { x: 0.02, y: -0.012, z: 0.03, turn: turned(0, 0, 1.35) },
  yarn: { x: 0, y: -0.085, z: 0.05, turn: turned(0, 0, 0) },
  glasses: { x: 0, y: -0.02, z: 0.05, turn: turned(0.2, 0, 0.1) },
  mitten: { x: 0, y: -0.07, z: 0.03, turn: turned(0, 0, 0.1) },
  shell: { x: 0, y: -0.05, z: 0.035, turn: turned(0, 0, 0) },
  teddy: { x: 0, y: -0.09, z: 0.05, turn: turned(0, 0, 0.15) },
  pinecone: { x: 0, y: -0.06, z: 0.045, turn: turned(0, 0, 0.2) },
  spoon: { x: 0.01, y: -0.015, z: 0.03, turn: turned(0, 0, Math.PI / 2) },
  ball: { x: 0, y: -0.09, z: 0.05, turn: turned(0, 0, 0) },
  mug: { x: 0, y: -0.06, z: 0.06, turn: turned(0, 0, 0) },
};
/** Height of the middle of a thing above what it stands on, when it is worn on the head. */
const WORN: Record<ThingId, number> = { sock: 0.02, duck: 0.055, hat: 0, bell: 0.05, key: 0, yarn: 0.06, glasses: -0.02, mitten: 0.02, shell: 0.04, teddy: 0.08, pinecone: 0.05, spoon: 0, ball: 0.07, mug: 0.06 };
const LIES: Partial<Record<ThingId, Quaternion>> = {
  sock: turned(-Math.PI / 2, 0, 0.5), key: turned(-Math.PI / 2, 0, 0.9), mug: turned(Math.PI / 2, 0, 0.6),
  mitten: turned(-Math.PI / 2, 0, 0.7), shell: turned(-1.1, 0.3, 0), spoon: turned(-Math.PI / 2, 0, 1.1), pinecone: turned(0, 0, 1.4),
};
/** The hat stretches when it is put on. */
const HAT_ON = 1.4;
const UPRIGHT = new Quaternion();

interface Item { thing: Thing; model: Group; pop: Spring; squash: Spring; spin: Quaternion }

export interface Release { thing: Thing; from: Place; speed: number; onHead: boolean }

/** Things the player can drag, throw and put on the kitten's head. */
export class Toybox {
  readonly group = new Group();
  readonly things: Thing[] = [];
  held: Thing | null = null;
  /** Middle of the room the player looks at. */
  base = 0;
  /** Where the finger holds it. */
  readonly hand = new Vector3();
  onHit: (thing: Thing, strength: number) => void = () => {};
  private readonly items = new Map<Thing, Item>();
  private readonly kitten: Kitten;
  private readonly velocity = new Vector3();
  private readonly last = new Vector3();
  private from: Place = 'floor';
  private aboveHead = false;
  private atTable = false;
  private travelled = 0;
  private heldFor = 0;
  private readonly start = new Vector3();

  constructor(kitten: Kitten) {
    this.kitten = kitten;
  }

  get(id: ThingId): Thing {
    const found = this.things.find((t) => t.id === id);
    if (found) return found;
    const thing = createThing(id);
    const model = buildThing(id);
    this.things.push(thing);
    this.items.set(thing, { thing, model, pop: new Spring(0, 190, 13), squash: new Spring(0, 260, 12), spin: new Quaternion() });
    this.group.add(model);
    return thing;
  }

  /** Thing under the finger, unless the kitten is in front of it. */
  under(ray: Ray, kittenAt: number): Thing | null {
    let best: Thing | null = null;
    let nearest = FINGER;
    for (const { thing, model } of this.items.values()) {
      if (thing.place === 'basket') continue;
      const gap = ray.distanceToPoint(model.position);
      if (gap >= nearest || model.position.distanceTo(ray.origin) > kittenAt + 0.2) continue;
      nearest = gap;
      best = thing;
    }
    return best;
  }

  grab(thing: Thing, ray: Ray): void {
    this.held = thing;
    this.from = thing.place;
    this.squeeze(thing, 1);
    this.velocity.set(0, 0, 0);
    this.drag(ray, false);
    this.travelled = this.heldFor = 0;
    this.start.copy(this.hand);
    this.last.copy(this.hand);
    if (thing.place !== 'mouth') thing.place = 'hand';
  }

  drag(ray: Ray, aboveHead: boolean): void {
    this.aboveHead = aboveHead;
    this.atTable = ray.distanceToPoint(reused.copy(MUG_HOME)) < 0.3;
    const { x, y } = this.hand;
    if (!ray.intersectPlane(HAND_PLANE, this.hand)) return;
    if (this.hand.y < 0.1) ray.intersectPlane(FLOOR_PLANE, this.hand);
    this.travelled += Math.hypot(this.hand.x - x, this.hand.y - y);
    this.hand.x = clamp(this.hand.x, this.base - 1, this.base + 1);
    this.hand.y = Math.min(this.hand.y, 1.7);
  }

  /** How far the finger has pulled a thing that the kitten still holds in its mouth. */
  get pull(): number {
    if (this.held?.place !== 'mouth') return 0;
    return Math.hypot(this.hand.x - this.start.x, this.hand.y - this.start.y);
  }

  release(): Release | null {
    const { held, velocity, hand } = this;
    this.held = null;
    if (!held) return null;
    // A flick may be over before a frame has measured it.
    if (this.heldFor < 0.2) velocity.copy(hand).sub(this.start).divideScalar(Math.max(this.heldFor, 0.08));
    const result: Release = { thing: held, from: this.from, speed: velocity.length(), onHead: false };
    if (held.place === 'mouth') return result;
    // A tap tidies the mug up, so does dragging it back.
    if (held.id === 'mug' && (this.atTable || this.travelled < 0.06)) {
      Object.assign(held, { ...MUG_HOME, place: 'table' });
      return result;
    }
    if (this.aboveHead && result.speed < 1.2) {
      for (const thing of this.things) if (thing.place === 'head') this.tumble(thing);
      held.place = 'head';
      return { ...result, onHead: true };
    }
    Object.assign(held, {
      place: 'floor', x: hand.x, y: hand.y, z: HAND_Z - 0.1,
      vx: clamp(velocity.x * 0.7, -2.4, 2.4), vy: clamp(velocity.y * 0.6, -1, 2.2), vz: -0.5 - clamp(velocity.length() * 0.45, 0, 1.5),
    });
    return result;
  }

  /** Lets go of everything, wherever the finger is. */
  letGo(): void {
    const { held } = this;
    this.held = null;
    if (held?.place === 'hand') Object.assign(held, { place: 'floor', vx: 0, vy: 0, vz: -0.5 });
  }

  squeeze(thing: Thing, strength: number): void {
    this.items.get(thing)?.squash.kick(-strength * 3);
  }

  update(dt: number, mind: Mind): void {
    // The kitten let go of it while the finger was pulling.
    if (this.held?.place === 'floor') this.held.place = 'hand';
    this.heldFor += dt;
    if (this.held?.place === 'hand') {
      this.velocity.lerp(reused.copy(this.hand).sub(this.last).divideScalar(Math.max(dt, 1e-3)), 1 - Math.exp(-14 * dt));
      this.last.copy(this.hand);
    }
    for (const item of this.items.values()) this.move(dt, item, mind);
  }

  private move(dt: number, item: Item, mind: Mind): void {
    const { thing, model } = item;
    item.pop.target = thing.place === 'basket' ? 0 : 1;
    if (thing.id === 'hat' && thing.place === 'head') item.pop.target = HAT_ON;
    const size = Math.max(0, item.pop.update(dt));
    const s = item.squash.update(dt);
    model.visible = size > 0.02;
    model.scale.set(size * (1 - s * 0.5), size * (1 + s), size * (1 - s * 0.5));
    this.place(dt, item, mind);
    // Whoever lets go of it, it falls from where it is seen.
    if (thing.place === 'mouth' || thing.place === 'head' || thing.place === 'hand') {
      const { x, y, z } = model.position;
      Object.assign(thing, { x, y, z });
    }
  }

  private place(dt: number, { thing, model, spin, squash }: Item, mind: Mind): void {
    switch (thing.place) {
      case 'mouth': {
        const grip = GRIP[thing.id];
        this.follow(model, this.kitten.mouth, reused.set(grip.x, grip.y, grip.z), grip.turn);
        if (this.held === thing) model.position.lerp(this.hand, 0.3);
        break;
      }
      case 'head':
        this.follow(model, this.kitten.crown, reused.set(0, WORN[thing.id], 0), UPRIGHT);
        // Only the hat stays on while it runs.
        if (mind.activity === 'leap' || (mind.speed > 0.45 && thing.id !== 'hat')) this.tumble(thing);
        break;
      case 'hand':
        model.position.x = damp(model.position.x, this.hand.x, 24, dt);
        model.position.y = damp(model.position.y, this.hand.y + 0.06, 24, dt);
        model.position.z = damp(model.position.z, this.hand.z, 24, dt);
        model.quaternion.slerp(turn.setFromEuler(tilt.set(0, 0, clamp(this.velocity.x * -0.3, -0.7, 0.7))), 1 - Math.exp(-12 * dt));
        break;
      case 'table':
        model.position.lerp(reused.copy(thing), 1 - Math.exp(-14 * dt));
        model.quaternion.slerp(UPRIGHT, 1 - Math.exp(-14 * dt));
        break;
      case 'floor': {
        const { x, z } = thing;
        const hit = fall(thing, dt);
        if (mind.ground === 0 && mind.mouth !== thing) nudge(thing, mind.pos.x, mind.pos.z);
        if (hit > 0.5) {
          this.onHit(thing, clamp(hit / 2.5, 0.2, 1));
          squash.kick(-hit * 1.2);
        }
        const path = Math.hypot(thing.x - x, thing.z - z);
        const round = thing.id === 'bell' || thing.id === 'ball';
        if (round && path > 1e-5) {
          spin.setFromAxisAngle(axis.set((thing.z - z) / path, 0, -(thing.x - x) / path), path / 0.075);
          model.quaternion.premultiply(spin);
          this.settle(dt, model, thing, null);
        } else this.settle(dt, model, thing, round ? null : LIES[thing.id] ?? UPRIGHT);
        break;
      }
    }
  }

  private tumble(thing: Thing): void {
    Object.assign(thing, { place: 'floor', z: thing.z + 0.2, vx: 0.3, vy: 0.6, vz: 0.8 });
  }

  private settle(dt: number, model: Group, thing: Thing, pose: Quaternion | null): void {
    model.position.set(thing.x, thing.y, thing.z);
    if (pose) model.quaternion.slerp(pose, 1 - Math.exp(-10 * dt));
  }

  private follow(model: Group, anchor: Object3D, offset: Vector3, pose: Quaternion): void {
    anchor.updateWorldMatrix(true, false);
    model.position.copy(offset).applyMatrix4(anchor.matrixWorld);
    model.quaternion.setFromRotationMatrix(anchor.matrixWorld).multiply(pose);
  }
}

const reused = new Vector3();
const axis = new Vector3();
const turn = new Quaternion();
const tilt = new Euler();
