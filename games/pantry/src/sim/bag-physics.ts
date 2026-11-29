/**
 * Physical bag packing (planck.js, a Box2D port): groceries are rigid bodies made of their grid cells, they
 * fall, tip and lean on each other. One unit = one cell; y points down (like the screen).
 *
 * A held item hangs on a spring (mouse joint) and stays upright, so placing it is easy; once let go it does
 * whatever physics says. Fragile items feel the weight resting on them: under too much load the pressure
 * builds up for a moment (they creak and shake) and then they crack, so there is time to lift the weight off.
 */
import { Body, BoxShape, MouseJoint, World, type Contact } from 'planck';
import { product } from './catalog.ts';
import { CRUSH_LOAD } from './packing.ts';
import { bounds, rotated, type Shape } from './shape.ts';

export const GRAVITY = 30;
/** Seconds of too much load before a fragile item cracks. */
export const CRUSH_SECONDS = 0.45;
const DENSITY = [0, 1, 1.8, 3];
const WALL = 0.5;

export interface BagItem {
  uid: number;
  id: string;
  turns: number;
  shape: Shape;
  body: Body;
  /** 0..1, cracks at 1. */
  pressure: number;
  crushed: boolean;
}

export type BagEvent = { type: 'impact'; uid: number; strength: number } | { type: 'crush'; uid: number } | { type: 'creak'; uid: number };

export class PhysicsBag {
  readonly w: number;
  readonly h: number;
  readonly world: World;
  readonly items = new Map<number, BagItem>();
  private readonly ground: Body;
  private joint: MouseJoint | null = null;
  private held: BagItem | null = null;
  private heldAngle = 0;
  private readonly events: BagEvent[] = [];
  private readonly lastImpact = new Map<number, number>();
  private time = 0;

  /** `w` x `h` cells inside; the rim is at y = 0, the floor at y = h. */
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.world = new World({ gravity: { x: 0, y: GRAVITY } });
    this.ground = this.world.createBody();
    const tall = h + 4;
    const opts = { friction: 0.8 };
    this.ground.createFixture(new BoxShape(w / 2 + WALL, WALL / 2, { x: w / 2, y: h + WALL / 2 }), opts);
    this.ground.createFixture(new BoxShape(WALL / 2, tall / 2, { x: -WALL / 2, y: h - tall / 2 }), opts);
    this.ground.createFixture(new BoxShape(WALL / 2, tall / 2, { x: w + WALL / 2, y: h - tall / 2 }), opts);
    this.world.on('post-solve', (contact: Contact, impulse) => this.onImpulse(contact, impulse.normalImpulses));
  }

  /** Adds an item with its centre at (x, y). */
  add(uid: number, id: string, turns: number, x: number, y: number): BagItem {
    const shape = rotated(product(id).shape, turns);
    const { w, h } = bounds(shape);
    const body = this.world.createDynamicBody({ position: { x, y }, angularDamping: 1.5, linearDamping: 0.1 });
    const density = DENSITY[product(id).weight] ?? 1;
    for (const [cx, cy] of shape) {
      body.createFixture(new BoxShape(0.5, 0.5, { x: cx + 0.5 - w / 2, y: cy + 0.5 - h / 2 }), { density, friction: 0.7, restitution: 0.02 });
    }
    const item: BagItem = { uid, id, turns, shape, body, pressure: 0, crushed: false };
    body.setUserData(uid);
    this.items.set(uid, item);
    return item;
  }

  remove(uid: number): void {
    const item = this.items.get(uid);
    if (!item) return;
    if (this.held === item) this.release();
    this.world.destroyBody(item.body);
    this.items.delete(uid);
  }

  /** The item under a point (cells), or null. */
  pick(x: number, y: number): number | null {
    for (const item of this.items.values()) {
      for (let f = item.body.getFixtureList(); f; f = f.getNext()) if (f.testPoint({ x, y })) return item.uid;
    }
    return null;
  }

  /** Holds an item by the point (x, y): it follows `moveTo` on a stiff spring and stays upright. */
  grab(uid: number, x: number, y: number): void {
    const item = this.items.get(uid);
    if (!item) return;
    this.release();
    item.body.setAwake(true);
    this.held = item;
    // Upright = the nearest quarter turn of where it is now.
    this.heldAngle = Math.round(item.body.getAngle() / (Math.PI / 2)) * (Math.PI / 2);
    this.joint = this.world.createJoint(
      new MouseJoint({ maxForce: 400 * item.body.getMass(), frequencyHz: 6, dampingRatio: 0.9 }, this.ground, item.body, { x, y }),
    );
  }

  moveTo(x: number, y: number): void {
    this.joint?.setTarget({ x, y });
  }

  release(): void {
    if (this.joint) this.world.destroyJoint(this.joint);
    this.joint = null;
    this.held = null;
  }

  get holding(): number | null {
    return this.held?.uid ?? null;
  }

  step(dt: number): void {
    this.time += dt;
    if (this.held) {
      const b = this.held.body;
      b.setAngularVelocity((this.heldAngle - b.getAngle()) * 14);
    }
    this.world.step(dt, 8, 3);
    this.updatePressure(dt);
  }

  drain(): BagEvent[] {
    return this.events.splice(0);
  }

  /** Weight points resting on each item (directly or through others). */
  loads(): Map<number, number> {
    const above = new Map<number, Set<number>>();
    for (let c = this.world.getContactList(); c; c = c.getNext()) {
      if (!c.isTouching()) continue;
      const a = c.getFixtureA().getBody().getUserData() as number | null;
      const b = c.getFixtureB().getBody().getUserData() as number | null;
      if (a == null || b == null || a === b) continue;
      const n = c.getWorldManifold(null)?.normal;
      if (!n || Math.abs(n.y) < 0.5) continue;
      // The normal points from A to B; with y down, n.y > 0 means B is under A.
      const [top, bottom] = n.y > 0 ? [a, b] : [b, a];
      if (!above.has(bottom)) above.set(bottom, new Set());
      above.get(bottom)!.add(top);
    }
    const out = new Map<number, number>();
    for (const uid of this.items.keys()) {
      const seen = new Set<number>();
      const visit = (u: number) => {
        for (const t of above.get(u) ?? []) {
          if (seen.has(t) || t === uid) continue;
          seen.add(t);
          visit(t);
        }
      };
      visit(uid);
      let sum = 0;
      for (const t of seen) if (this.items.get(t) !== this.held) sum += product(this.items.get(t)!.id).weight;
      out.set(uid, sum);
    }
    return out;
  }

  private updatePressure(dt: number): void {
    const loads = this.loads();
    for (const item of this.items.values()) {
      if (!product(item.id).fragile || item.crushed) continue;
      const over = (loads.get(item.uid) ?? 0) >= CRUSH_LOAD;
      const before = item.pressure;
      item.pressure = over ? Math.min(1, item.pressure + dt / CRUSH_SECONDS) : Math.max(0, item.pressure - dt * 2);
      if (over && before === 0) this.events.push({ type: 'creak', uid: item.uid });
      if (item.pressure >= 1) {
        item.crushed = true;
        this.events.push({ type: 'crush', uid: item.uid });
      }
    }
  }

  private onImpulse(contact: Contact, impulses: number[]): void {
    const strength = Math.max(0, ...impulses);
    for (const f of [contact.getFixtureA(), contact.getFixtureB()]) {
      const uid = f.getBody().getUserData() as number | null;
      if (uid == null) continue;
      const item = this.items.get(uid);
      if (!item) continue;
      const k = strength / item.body.getMass();
      if (k < 1.5 || this.time - (this.lastImpact.get(uid) ?? -1) < 0.15) continue;
      this.lastImpact.set(uid, this.time);
      this.events.push({ type: 'impact', uid, strength: Math.min(1, k / 8) });
    }
  }

  /** Whole item inside the bag, under the rim (small tolerance). */
  inside(uid: number): boolean {
    const item = this.items.get(uid);
    if (!item) return false;
    for (let f = item.body.getFixtureList(); f; f = f.getNext()) {
      const box = f.getAABB(0);
      if (box.lowerBound.y < -0.08 || box.lowerBound.x < -0.08 || box.upperBound.x > this.w + 0.08) return false;
    }
    return true;
  }

  /** Below the bag: fell out past the walls. */
  lost(uid: number): boolean {
    const item = this.items.get(uid);
    return !!item && item.body.getPosition().y > this.h + 4;
  }

  /** Nothing moves any more (the held item does not count). */
  settled(): boolean {
    for (const item of this.items.values()) {
      if (item === this.held) continue;
      const v = item.body.getLinearVelocity();
      if (Math.hypot(v.x, v.y) > 0.08 || Math.abs(item.body.getAngularVelocity()) > 0.08) return false;
    }
    return true;
  }

  crushedCount(): number {
    return [...this.items.values()].filter((i) => i.crushed).length;
  }
}

/** Stars like the grid version: all packed and nothing crushed = 3. */
export function physicsStars(bag: PhysicsBag, total: number): number {
  const placed = [...bag.items.values()].filter((i) => bag.inside(i.uid)).length;
  if (placed < total) return 0;
  const crushed = bag.crushedCount();
  return crushed === 0 ? 3 : crushed === 1 ? 2 : 1;
}
