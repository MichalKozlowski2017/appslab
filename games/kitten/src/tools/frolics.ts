import { clamp, damp, haptics } from '@appslab/core';
import { type Object3D, type Ray, type Sprite, Vector3 } from 'three';
import { discard } from '../discard.ts';
import { tx } from '../locales/index.ts';
import { prop, reel, threadWay } from '../messes.ts';
import { roomX } from '../sim/home.ts';
import { Job, type Kind } from './job.ts';

/** The ball of wool rolls back along its thread. */
export class Follow extends Job {
  readonly hint = tx.chores.follow;
  private way = 0;
  private leap = 0;

  override update(dt: number): void {
    super.update(dt);
    const { item } = this;
    const { wound } = item;
    if (this.held && wound < 1) {
      // To the finger, as long as the thread goes that way.
      const gap = (u: number) => threadWay(u, spot).setY(0).distanceTo(this.at);
      let best = wound;
      if (gap(wound) < 0.32) for (let u = wound; u < Math.min(1, wound + dt * 0.75); u += 0.003) if (gap(u) < gap(best) + 0.002) best = u;
      item.wound = best > 0.97 ? 1 : best;
    }
    reel(item);
    const ball = item.lump!;
    const step = item.wound - wound;
    ball.rotation.z -= step * 13;
    ball.rotation.x += step * 5;
    this.way += step;
    if (step > 0) this.tick();
    if (this.way > 0.16) {
      this.way = 0;
      this.world.voice.swish();
      this.puff(ball.position, '#b5a6ea', 3, 0.016);
    }
    if (item.wound < 1 || this.done) return;
    // Round and proud, it hops once.
    this.leap += dt / 0.5;
    ball.position.y += Math.sin(Math.min(1, this.leap) * Math.PI) * 0.35;
    if (this.leap >= 1) this.finish();
  }

  override get focus(): Vector3 {
    return this.item.lump!.position;
  }
}

/** Socks find their other halves and jump into the basket. */
export class Match extends Job {
  readonly hint = tx.chores.match;
  private sock: Object3D | null = null;
  private readonly going: { pair: Object3D[]; time: number; from: Vector3 }[] = [];
  private time = 0;

  private nearest(ray: Ray, but: Object3D | null = null): Object3D | null {
    const gap = (o: Object3D) => (o === but ? Infinity : ray.distanceToPoint(spot.copy(o.position).add(this.item.model.position)));
    const best = this.item.bits.reduce<Object3D | null>((a, b) => (a && gap(a) <= gap(b) ? a : b), null);
    return best && gap(best) < 0.2 ? best : null;
  }

  protected override touch(kind: Kind, ray: Ray): void {
    if (kind !== 'down' || this.sock) return;
    this.sock = this.nearest(ray);
    if (!this.sock) return;
    this.world.voice.pop();
    haptics.tap();
  }

  protected override release(): void {
    this.sock = null;
  }

  override update(dt: number): void {
    super.update(dt);
    this.time += dt;
    const { item, sock, going } = this;
    const other = sock && item.bits.find((o) => o !== sock && o.userData.color === sock.userData.color);
    for (const o of item.bits) {
      o.position.y = damp(o.position.y, o === sock ? 0.14 : 0.012, 14, dt);
      // The right one can hardly wait.
      o.scale.setScalar(damp(o.scale.x, o === other ? 1.14 + Math.sin(this.time * 12) * 0.06 : 1, 14, dt));
    }
    if (sock && other) {
      sock.position.x = damp(sock.position.x, clamp(this.at.x, -0.85, 0.85), 22, dt);
      sock.position.z = damp(sock.position.z, clamp(this.at.z, -0.45, 0.5), 22, dt);
      if (Math.hypot(sock.position.x - other.position.x, sock.position.z - other.position.z) < 0.17) {
        item.bits = item.bits.filter((o) => o !== sock && o !== other);
        going.push({ pair: [sock, other], time: 0, from: other.position.clone() });
        this.sock = null;
        this.puff(other.position, '#ff9fb0', 8, 0.02);
        this.world.hearts.spawn(spot.copy(other.position).add(item.model.position).setY(0.3));
        this.world.voice.trill();
        haptics.hit();
      }
    }
    for (const fly of [...going]) {
      fly.time += dt / 0.8;
      const t = clamp(fly.time, 0, 1);
      const rise = Math.max(0, t - 0.25) / 0.75;
      fly.pair.forEach((o, i) => {
        o.position.lerpVectors(fly.from, spot.set(roomX('bath') + 1.4, 0.45, -1.55).sub(item.model.position), rise * rise);
        o.position.y += 0.05 + Math.sin(rise * Math.PI) * 1.05 + i * 0.03;
        // Rolled up into one.
        o.rotation.y = damp(o.rotation.y, 0, 12, dt);
        o.rotation.z = rise * 9;
        o.scale.setScalar(1 - Math.min(1, t * 2) * 0.45);
      });
      if (t < 1) continue;
      going.splice(going.indexOf(fly), 1);
      fly.pair.forEach(discard);
      this.world.voice.thud();
    }
    if (!item.bits.length && !going.length && !this.done) this.finish();
  }

  protected override settle(): void {
    for (const { pair } of this.going.splice(0)) pair.forEach(discard);
    for (const o of this.item.bits) {
      o.position.y = 0.012;
      o.scale.setScalar(1);
    }
  }
}

/** The vacuum cleaner: whatever comes near its nozzle is gone. */
export class Hoover extends Job {
  readonly hint = tx.chores.hoover;
  private readonly nozzle = prop('vacuum');
  private humIn = 0;
  private full = 0;

  override start(): void {
    this.nozzle.position.set(0.42, 0.03, 0.34);
    this.at.copy(this.nozzle.position);
    this.kit.add(this.nozzle);
  }

  override update(dt: number): void {
    super.update(dt);
    const { nozzle, item, held } = this;
    const before = nozzle.position.x;
    nozzle.position.x = damp(nozzle.position.x, this.at.x, 18, dt);
    nozzle.position.z = damp(nozzle.position.z, this.at.z, 18, dt);
    nozzle.rotation.y = damp(nozzle.rotation.y, clamp((nozzle.position.x - before) * 16, -0.6, 0.6), 9, dt);
    this.full = Math.max(0, this.full - dt * 4);
    nozzle.scale.setScalar(1 + this.full * 0.04 + (held ? Math.sin(performance.now() / 18) * 0.006 : 0));
    if (!held) return;
    if ((this.humIn -= dt) < 0) {
      this.humIn = 0.3;
      this.world.voice.swish();
    }
    for (const grain of [...item.bits]) {
      const pull = away.copy(nozzle.position).sub(grain.position).setY(0);
      const far = pull.length();
      if (far > 0.24) continue;
      grain.position.addScaledVector(pull, Math.min(1, dt * (far < 0.16 ? 14 : 5)));
      grain.rotation.y += dt * 20;
      grain.scale.multiplyScalar(Math.exp(-dt * (far < 0.16 ? 7 : 0.5)));
      if (grain.scale.x > 0.4) continue;
      this.take(grain);
      this.full = 1;
      this.tick();
      if (item.bits.length % 4 === 0) this.puff(reused.copy(nozzle.position).setY(0.1), '#ffd76a', 3, 0.018);
    }
    if (!item.bits.length && !this.done) this.finish();
  }
}

/** Where the flowers go, on the planter. */
const HOLES = [-0.28, 0, 0.28];

/** Tulips back into the soil. */
export class Bloom extends Job {
  readonly hint = tx.chores.bloom;
  private tulip: Object3D | null = null;
  private time = 0;

  /** Soil lies about too. It goes back with the last flower. */
  private get loose(): Object3D[] {
    return this.item.bits.filter((o) => o.userData.tulip && o.userData.hole === undefined);
  }

  protected override touch(_kind: Kind, ray: Ray): void {
    if (this.tulip) return;
    // By the flower or by the root.
    const gap = (o: Object3D) => Math.min(...[0, 0.16, 0.32].map((up) => ray.distanceToPoint(o.localToWorld(spot.set(0, up, 0)))));
    const tulip = this.loose.reduce<Object3D | null>((a, b) => (a && gap(a) < gap(b) ? a : b), null);
    if (!tulip || gap(tulip) > 0.13) return;
    this.tulip = tulip;
    this.world.voice.pop();
    haptics.tap();
  }

  protected override release(): void {
    this.tulip = null;
  }

  override update(dt: number): void {
    super.update(dt);
    this.time += dt;
    const { item, tulip } = this;
    const box = item.lump!.position;
    for (const o of this.loose) {
      if (o === tulip) continue;
      o.position.y = damp(o.position.y, 0.05, 10, dt);
      o.rotation.z = damp(o.rotation.z, o.rotation.z < 0 ? -1.45 : 1.45, 8, dt);
    }
    if (tulip) {
      tulip.position.x = damp(tulip.position.x, clamp(this.at.x, -0.75, 0.75), 20, dt);
      tulip.position.z = damp(tulip.position.z, clamp(this.at.z, box.z - 0.05, 0.45), 20, dt);
      // High enough to get over the edge.
      const near = clamp(1 - (tulip.position.z - box.z - 0.1) / 0.3, 0, 1);
      tulip.position.y = damp(tulip.position.y, 0.14 + near * 0.2, 14, dt);
      tulip.rotation.z = damp(tulip.rotation.z, Math.sin(this.time * 7) * 0.08, 10, dt);
      const taken = item.bits.map((o) => o.userData.hole as number | undefined);
      const hole = HOLES.findIndex((x, i) => !taken.includes(i) && Math.abs(tulip.position.x - x) < 0.15);
      if (near > 0.8 && hole >= 0) {
        Object.assign(tulip.userData, { hole, at: this.time });
        tulip.position.set(HOLES[hole]!, 0.2, box.z);
        this.tulip = null;
        this.puff(reused.copy(tulip.position).setY(0.25), '#8f6343', 9, 0.02);
        this.world.voice.thud();
        haptics.hit();
        // The soil it took along.
        item.bits.filter((o) => !o.userData.tulip).slice(0, 4).forEach((crumb) => {
          item.bits.splice(item.bits.indexOf(crumb), 1);
          discard(crumb);
        });
      }
    }
    const planted = item.bits.filter((o) => o.userData.hole !== undefined);
    for (const o of planted) {
      const t = this.time - (o.userData.at as number);
      const sway = Math.exp(-t * 3) * Math.sin(t * 16);
      o.rotation.set(0, 0, sway * 0.35);
      o.scale.set(1 - sway * 0.1, 1 + sway * 0.22, 1 - sway * 0.1);
    }
    if (planted.length === HOLES.length && planted.every((o) => this.time - (o.userData.at as number) > 0.7) && !this.done) this.finish();
  }

  protected override settle(): void {
    for (const o of this.loose) {
      o.position.y = 0.05;
      o.rotation.z = -1.45;
    }
    for (const o of this.item.bits) if (o.userData.hole !== undefined) {
      o.userData.at = -9;
      o.rotation.z = 0;
      o.scale.setScalar(1);
    }
  }
}

/** Bubbles everywhere. Big ones leave small ones behind. */
export class Burst extends Job {
  readonly hint = tx.chores.burst;
  private time = 0;

  override start(): void {
    this.world.voice.swish();
    this.item.bits.forEach((o, i) => Object.assign(o.userData, { phase: i * 1.7, x: o.position.x, high: 0.2 + ((i * 7) % 10) * 0.085 }));
  }

  protected override touch(_kind: Kind, ray: Ray): void {
    for (const o of [...this.item.bits]) {
      const { size } = o.userData as { size: number };
      if (ray.distanceToPoint(spot.copy(o.position).add(this.item.model.position)) > size + 0.02) continue;
      this.pop(o as Sprite, size);
      return;
    }
  }

  private pop(bubble: Sprite, size: number): void {
    const { item, world } = this;
    this.puff(bubble.position, '#dff3ff', 9, 0.014);
    world.voice.pop();
    haptics.tap();
    if (size > 0.19) {
      for (const side of [-1, 1]) {
        const small = bubble.clone();
        const part = size * 0.55;
        small.userData = { size: part, phase: bubble.userData.phase + side, x: (bubble.userData.x as number) + side * 0.13, high: clamp(bubble.position.y + side * 0.06, 0.2, 1) };
        item.model.add(small);
        item.bits.push(small);
      }
    }
    this.take(bubble);
  }

  override update(dt: number): void {
    super.update(dt);
    this.time += dt;
    for (const o of this.item.bits) {
      const { size, phase, x, high } = o.userData as Record<'size' | 'phase' | 'x' | 'high', number>;
      const t = this.time + phase;
      o.position.x = damp(o.position.x, clamp(x, -0.62, 0.62) + Math.sin(t * 0.9) * 0.07, 3, dt);
      o.position.y = damp(o.position.y, high + Math.sin(t * 1.3) * 0.06, 2, dt);
      const wobble = Math.sin(t * 4) * 0.04;
      o.scale.set(size * 2 * (1 + wobble), size * 2 * (1 - wobble), 1);
    }
    if (!this.item.bits.length && !this.done) this.finish();
  }

  protected override settle(): void {
    for (const o of this.item.bits) o.position.y = (o.userData.size as number) * 0.8;
  }
}

const spot = new Vector3();
const reused = new Vector3();
const away = new Vector3();
