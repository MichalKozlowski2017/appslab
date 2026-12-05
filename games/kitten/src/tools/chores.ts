import { clamp, damp, haptics } from '@appslab/core';
import { CapsuleGeometry, Group, Mesh, MeshStandardMaterial, type Object3D, type Ray, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { discard } from '../discard.ts';
import { matte } from '../furniture.ts';
import { tx } from '../locales/index.ts';
import { LYING, type MessItem, prop, unroll } from '../messes.ts';
import { type RoomId, roomX } from '../sim/home.ts';
import type { Mess } from '../sim/life.ts';
import type { ToySense } from '../sim/mind.ts';
import type { Pointer } from '../stage.ts';
import { Bloom, Burst, Follow, Hoover, Match } from './frolics.ts';
import { Job, type Kind, type Work } from './job.ts';
import type { Shot, Tool, World } from './tool.ts';

/** Crumbs do not roll further than this, or the player would not see them. */
const REACH = 0.62;

/** Crumbs or soil, pushed into the dustpan with a broom. */
class Sweep extends Job {
  readonly hint = tx.chores.sweep;
  private readonly broom = prop('broom');
  private readonly pan = prop('dustpan');
  private readonly speeds = new Map<Object3D, Vector3>();
  private readonly side: number;
  private time = 0;
  private swishIn = 0;

  constructor(world: World, item: MessItem) {
    super(world, item);
    // On the side where the room is wider.
    this.side = item.at.x > roomX(item.room) + 0.3 ? -1 : 1;
  }

  override start(): void {
    this.pan.position.set(this.side * 0.52, 0, 0.06);
    this.pan.rotation.y = this.side > 0 ? 0 : Math.PI;
    this.broom.position.set(-this.side * 0.4, 0.015, 0.1);
    this.at.copy(this.broom.position);
    this.kit.add(this.pan, this.broom);
  }

  override update(dt: number): void {
    super.update(dt);
    this.time += dt;
    this.swishIn -= dt;
    const { broom, pan, item, speeds } = this;
    const before = spot.copy(broom.position);
    broom.position.x = damp(broom.position.x, this.at.x, 30, dt);
    broom.position.z = damp(broom.position.z, this.at.z, 30, dt);
    const step = reused.copy(broom.position).sub(before);
    const way = step.length();
    broom.rotation.z = damp(broom.rotation.z, clamp(-step.x * 12, -0.5, 0.5), 12, dt);
    broom.rotation.y = damp(broom.rotation.y, Math.abs(step.x) > Math.abs(step.z) ? Math.PI / 2 : 0, way > 0.004 ? 8 : 0, dt);
    if (this.held && way > 0.012 && this.swishIn < 0) {
      this.swishIn = 0.26;
      this.world.voice.swish();
    }
    // The longer it takes, the more the dustpan helps.
    const pull = 0.2 + Math.min(1.3, Math.max(0, this.time - 8) * 0.06);
    for (const bit of [...item.bits]) {
      let v = speeds.get(bit);
      if (!v) speeds.set(bit, (v = new Vector3()));
      const dx = bit.position.x - broom.position.x;
      const dz = bit.position.z - broom.position.z;
      const home = away.set(pan.position.x - bit.position.x, 0, pan.position.z - bit.position.z);
      const far = home.length();
      home.normalize();
      if (this.held && way > 0.001 && Math.hypot(dx, dz) < 0.16) {
        // Mostly the way of the broom, a little towards the dustpan.
        const push = Math.min(1.5, way / dt);
        v.set((step.x / way) * 0.8 + home.x * 0.3, 0, (step.z / way) * 0.8 + home.z * 0.3).multiplyScalar(push);
        this.tick();
      }
      if (far < pull) v.addScaledVector(home, dt * 7);
      bit.position.addScaledVector(v, dt);
      bit.rotation.y += v.x * dt * 6;
      v.multiplyScalar(Math.exp(-8 * dt));
      bit.position.x = clamp(bit.position.x, -REACH, REACH);
      bit.position.z = clamp(bit.position.z, -0.42, 0.42);
      if (far > 0.17) continue;
      item.bits.splice(item.bits.indexOf(bit), 1);
      pan.add(bit);
      const i = 24 - item.bits.length;
      bit.position.set(0.02 + Math.cos(i * 2.4) * 0.07, 0.05 + (i % 3) * 0.012, Math.sin(i * 2.4) * 0.11);
      this.puff(pan.position, '#f3d9b8', 2, 0.012);
    }
    if (!item.bits.length && !this.done) this.finish();
  }

}

/** Out of sight, out of smell. */
class Toss extends Job {
  readonly hint = tx.chores.toss;
  private readonly bin = prop('trash');
  private grabbed = false;
  private falling = 0;
  /** The finger points at the open bin. On the floor that is somewhere behind it. */
  private over = false;
  private open = 0;
  private smellIn = 0;

  override start(): void {
    this.bin.position.set(this.item.at.x > roomX(this.item.room) + 0.2 ? -0.62 : 0.62, 0, -0.1);
    this.kit.add(this.bin);
  }

  protected override touch(_kind: Kind, ray: Ray): void {
    const lump = this.item.lump!;
    this.over = this.grabbed && ray.distanceToPoint(spot.copy(this.bin.position).add(this.item.model.position).setY(0.32)) < 0.2;
    if (!this.grabbed && ray.distanceToPoint(spot.copy(lump.position).add(this.item.model.position).setY(0.07)) < 0.2) {
      this.grabbed = true;
      this.world.voice.pop();
      haptics.hit();
    }
  }

  protected override release(): void {
    this.grabbed = this.over = false;
  }

  protected override settle(): void {
    const lump = this.item.lump!;
    lump.position.y = lump.rotation.z = 0;
    if (this.falling > 0) lump.visible = false;
  }

  override update(dt: number): void {
    super.update(dt);
    const lump = this.item.lump!;
    const { bin } = this;
    const gap = Math.hypot(lump.position.x - bin.position.x, lump.position.z - bin.position.z);
    const near = clamp(1 - (gap - 0.15) / 0.45, 0, 1);
    this.open = damp(this.open, this.grabbed || this.falling > 0 ? near : 0, 10, dt);
    const lid = bin.getObjectByName('lid');
    if (lid) lid.rotation.x = -this.open * 1.5;
    if (this.falling > 0) {
      this.falling += dt;
      lump.position.x = damp(lump.position.x, bin.position.x, 22, dt);
      lump.position.z = damp(lump.position.z, bin.position.z, 22, dt);
      lump.position.y = Math.max(0.1, 0.5 - this.falling ** 2 * 5);
      lump.scale.setScalar(Math.max(0.3, 1 - this.falling));
      if (this.falling < 0.4) return;
      lump.visible = false;
      this.puff(reused.copy(bin.position).setY(0.4), '#b9d98a', 8, 0.02);
      this.world.voice.thud();
      return this.finish();
    }
    if (this.grabbed) {
      lump.position.x = damp(lump.position.x, clamp(this.at.x, -0.9, 0.9), 22, dt);
      lump.position.z = damp(lump.position.z, clamp(this.at.z, -0.4, 0.5), 22, dt);
      lump.rotation.z = Math.sin(performance.now() / 70) * 0.08;
      if (gap < 0.17 || this.over) {
        this.falling = dt;
        return;
      }
    } else lump.rotation.z = 0;
    lump.position.y = damp(lump.position.y, this.grabbed ? 0.14 + near * 0.36 : 0, this.grabbed ? 14 : 9, dt);
    if ((this.smellIn -= dt) > 0) return;
    this.smellIn = 0.5;
    this.world.puffs.spawn(spot.copy(lump.position).add(this.item.model.position).setY(lump.position.y + 0.16), { color: '#c3dd8c', count: 1, size: 0.02, up: 0.16, gravity: -0.12, speed: 0.06, lasts: 1.2 });
  }

  override get focus(): Vector3 {
    return this.item.lump!.position;
  }
}

/** Foam over the stain. */
class Lather extends Job {
  readonly hint: string = tx.chores.lather;
  protected readonly file: string = 'sponge';
  /** 1 makes foam, -1 takes it away. */
  protected readonly rise: number = 1;
  private pad = new Group();
  private bubbleIn = 0;

  override start(): void {
    this.pad = prop(this.file);
    this.pad.position.set(0.3, 0.02, 0.2);
    this.kit.add(this.pad);
    if (this.item.foam.length) return;
    const suds = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.22 });
    for (let i = 0; i < 26; i++) {
      const bubble = new Mesh(new SphereGeometry(1, 14, 10), suds);
      const far = Math.sqrt((i + 0.5) / 26) * 0.24;
      bubble.position.set(Math.cos(i * 2.4) * far, 0.012, Math.sin(i * 2.4) * far * 0.76);
      bubble.userData.full = 0.03 + (i % 4) * 0.009;
      bubble.userData.grown = 0;
      bubble.scale.setScalar(0.001);
      bubble.castShadow = true;
      this.item.model.add(bubble);
      this.item.foam.push(bubble);
    }
  }

  override update(dt: number): void {
    super.update(dt);
    const { pad, item } = this;
    const before = spot.copy(pad.position);
    if (this.held) {
      pad.position.x = damp(pad.position.x, this.at.x, 26, dt);
      pad.position.z = damp(pad.position.z, this.at.z, 26, dt);
    }
    const way = before.distanceTo(pad.position);
    pad.rotation.y = damp(pad.rotation.y, this.held ? clamp((pad.position.x - before.x) * 14, -0.6, 0.6) : 0.3, 9, dt);
    let sum = 0;
    for (const bubble of item.foam) {
      const data = bubble.userData as { full: number; grown: number };
      const near = Math.hypot(bubble.position.x - pad.position.x, bubble.position.z - pad.position.z) < 0.17;
      if (this.held && near && way > 0.0008) data.grown = clamp(data.grown + this.rise * Math.min(0.1, way * 1.1), 0, 1);
      sum += data.grown;
      bubble.scale.setScalar(Math.max(0.001, data.grown * data.full));
    }
    const share = sum / item.foam.length;
    if (this.held && way > 0.004) {
      this.tick();
      if ((this.bubbleIn -= dt) < 0) {
        this.bubbleIn = 0.14;
        this.puff(pad.position, this.rise > 0 ? '#ffffff' : '#bfe8ff', 2, 0.018);
      }
    }
    if (this.rise > 0) item.stain?.scale.setScalar(Math.max(0.01, 1 - share * 0.55));
    if (!this.done && (this.rise > 0 ? share > 0.72 : share < 0.2)) this.finish();
  }

  protected override finish(): void {
    const { foam, stain } = this.item;
    for (const bubble of foam) {
      bubble.userData.grown = this.rise > 0 ? 1 : 0;
      bubble.scale.setScalar(Math.max(0.001, (bubble.userData.grown as number) * (bubble.userData.full as number)));
    }
    if (stain) stain.visible = false;
    super.finish();
  }
}

/** And off again with the towel. */
class Wipe extends Lather {
  override readonly hint = tx.chores.wipe;
  protected override readonly file = 'towel';
  protected override readonly rise = -1;
}

/** Circles with the finger wind the paper up. */
class Wind extends Job {
  readonly hint = tx.chores.wind;
  private readonly last = new Vector3();
  private readonly way = new Vector3();
  private leap = 0;
  private rustleIn = 0;

  protected override touch(kind: Kind): void {
    if (kind === 'down') {
      this.last.copy(this.at);
      this.way.set(0, 0, 0);
      return;
    }
    const step = reused.copy(this.at).sub(this.last);
    const far = step.length();
    if (far < 0.012 || this.done) return;
    this.last.copy(this.at);
    step.normalize();
    // Round and round is worth four times as much as back and forth.
    const bend = this.way.lengthSq() > 0 ? Math.acos(clamp(this.way.dot(step), -1, 1)) : 0;
    this.way.copy(step);
    const { item } = this;
    item.wound += Math.min(far, 0.2) * (bend > 0.06 && bend < 1.7 ? 0.2 : 0.06);
    // The last bit comes by itself.
    if (item.wound > 0.93) item.wound = 1;
    this.tick();
    this.rustleIn -= far;
    if (this.rustleIn < 0) {
      this.rustleIn = 0.7;
      this.world.voice.swish();
    }
  }

  override update(dt: number): void {
    super.update(dt);
    const { item } = this;
    unroll(item);
    if (item.wound < 1 || this.done) return;
    // Neat again, it jumps back to its cat on the wall.
    this.leap += dt / 0.75;
    const t = Math.min(1, this.leap);
    const roll = item.lump!;
    roll.position.lerp(reused.set(roomX('bath') + 0.98, 1.14, -1.7).sub(item.model.position), t * t);
    roll.position.y += Math.sin(t * Math.PI) * 0.35;
    if (t === 1) this.finish();
  }

  protected override settle(): void {
    unroll(this.item);
  }

  override get focus(): Vector3 {
    return this.item.lump!.position;
  }

}

/** Seams on the sofa: where they are on it, and how they run. */
const SEAMS = [[0.2, 0.66, 0.24], [0.02, 0.19, 0.22], [0.6, 0.27, 0.16]] as const;
const SOFA_X = -0.62;

/** A needle that follows the finger along the scratches. */
class Sew extends Job {
  readonly hint = tx.chores.sew;
  private readonly marks: { seam: number; at: Vector3; dot: Mesh; stitch: Group; grown: number; sewn: boolean }[] = [];
  private time = 0;

  override start(): void {
    const { flat } = this.world;
    const yarn = matte('#fff3e2', 0.7);
    const glow = new MeshStandardMaterial({ color: '#ffd76a', emissive: '#ffc23d', emissiveIntensity: 0.7, roughness: 0.4 });
    SEAMS.forEach(([sx, sy, width], seam) => {
      for (let i = 0; i < 6; i++) {
        const x = roomX('living') + SOFA_X + sx + (i / 5 - 0.5) * width * 1.15;
        const y = sy + Math.sin(i * 2) * 0.008;
        const at = new Vector3(x, y, flat.sofaFront(x, y) + 0.015).sub(this.item.model.position);
        const dot = new Mesh(new SphereGeometry(0.016, 14, 10), glow);
        const stitch = new Group();
        for (const way of [-1, 1]) {
          const thread = new Mesh(new CapsuleGeometry(0.008, 0.06, 4, 8), yarn);
          thread.rotation.z = way * 0.75;
          stitch.add(thread);
        }
        dot.position.copy(at);
        stitch.position.copy(at);
        stitch.scale.setScalar(0.001);
        this.kit.add(dot, stitch);
        this.marks.push({ seam, at, dot, stitch, grown: 0, sewn: false });
      }
    });
  }

  protected override touch(_kind: Kind, ray: Ray): void {
    for (const mark of this.marks) {
      if (mark.sewn || ray.distanceToPoint(spot.copy(mark.at).add(this.item.model.position)) > 0.06) continue;
      mark.sewn = true;
      this.tick();
      this.world.voice.pop();
      this.at.copy(mark.at);
      const left = this.marks.filter((m) => m.seam === mark.seam && !m.sewn).length;
      if (left) continue;
      this.puff(mark.at, '#ff9fb0', 10, 0.02);
      this.world.voice.jingle();
      haptics.hit();
      // The stuffing goes back in.
      for (const fluff of this.item.bits.splice(0, 3)) discard(fluff);
    }
  }

  override update(dt: number): void {
    super.update(dt);
    this.time += dt;
    for (const mark of this.marks) {
      mark.dot.scale.setScalar(mark.sewn ? 0.001 : 1 + Math.sin(this.time * 5 - mark.at.x * 9) * 0.22);
      if (!mark.sewn) continue;
      mark.grown = Math.min(1, mark.grown + dt * 4);
      mark.stitch.scale.setScalar(Math.max(0.001, 1 - Math.exp(-mark.grown * 5) * Math.cos(mark.grown * 12)));
    }
    if (!this.done && this.marks.every((m) => m.grown === 1)) this.finish();
  }
}

/** Books, one on top of the other. */
class Stack extends Job {
  readonly hint = tx.chores.stack;
  private readonly ring = new Mesh(new TorusGeometry(0.2, 0.012, 10, 40), new MeshStandardMaterial({ color: '#ffd76a', emissive: '#ffc23d', emissiveIntensity: 0.5 }));
  private readonly piled: Object3D[] = [];
  private book: Object3D | null = null;
  private time = 0;

  override start(): void {
    this.ring.position.set(this.item.at.x > roomX(this.item.room) + 0.2 ? -0.6 : 0.6, 0.012, 0.1);
    this.ring.rotation.x = Math.PI / 2;
    this.kit.add(this.ring);
  }

  protected override touch(_kind: Kind, ray: Ray): void {
    if (this.book) return;
    const gap = (b: Object3D) => ray.distanceToPoint(spot.copy(b.position).add(this.item.model.position));
    const book = this.item.bits.reduce<Object3D | null>((a, b) => (a && gap(a) < gap(b) ? a : b), null);
    if (!book || gap(book) > 0.2) return;
    this.book = book;
    this.world.voice.pop();
    haptics.tap();
  }

  protected override release(): void {
    this.book = null;
  }

  override update(dt: number): void {
    super.update(dt);
    this.time += dt;
    const { book, ring, item, piled } = this;
    ring.scale.setScalar(1 + Math.sin(this.time * 4) * 0.05);
    if (book) {
      book.position.x = damp(book.position.x, clamp(this.at.x, -0.9, 0.9), 22, dt);
      book.position.z = damp(book.position.z, clamp(this.at.z, -0.4, 0.5), 22, dt);
      book.position.y = damp(book.position.y, 0.16 + piled.length * 0.045, 12, dt);
      if (Math.hypot(book.position.x - ring.position.x, book.position.z - ring.position.z) < 0.17) {
        item.bits.splice(item.bits.indexOf(book), 1);
        piled.push(book);
        this.book = null;
        this.world.voice.thud();
        haptics.hit();
        this.puff(ring.position, '#fff1dd', 5, 0.018);
      }
    }
    for (const loose of item.bits) if (loose !== this.book) loose.position.y = damp(loose.position.y, 0, 12, dt);
    piled.forEach((b, i) => {
      b.position.set(damp(b.position.x, ring.position.x, 14, dt), damp(b.position.y, i * 0.046, 14, dt), damp(b.position.z, ring.position.z, 14, dt));
      b.rotation.y = damp(b.rotation.y, (i % 2 ? 0.12 : -0.08) + 0.3, 12, dt);
    });
    if (!item.bits.length && !this.done && Math.abs(piled.at(-1)!.position.y - (piled.length - 1) * 0.046) < 0.01) this.finish();
  }

  protected override settle(): void {
    for (const book of this.item.bits) book.position.y = 0;
  }

  override stop(): void {
    // What is in the pile stays there.
    this.item.bits.push(...this.piled.splice(0));
    super.stop();
  }
}

interface Flying { feather: Object3D; phase: number; y: number; caught: number; from: Vector3 }

/** Feathers in the air. */
class Gather extends Job {
  readonly hint = tx.chores.gather;
  private flying: Flying[] = [];
  private time = 0;
  private all = 1;
  private plump = 0;

  override start(): void {
    this.flying = this.item.bits.map((feather, i) => ({ feather, phase: i * 1.7, y: 0.45 + ((i * 7) % 10) * 0.075, caught: 0, from: feather.position.clone() }));
    this.all = 11;
    this.world.voice.swish();
  }

  protected override touch(_kind: Kind, ray: Ray): void {
    for (const f of this.flying) {
      if (f.caught > 0 || ray.distanceToPoint(spot.copy(f.feather.position).add(this.item.model.position)) > 0.13) continue;
      f.caught = 0.001;
      f.from.copy(f.feather.position);
      this.world.voice.pop();
      haptics.tap();
    }
  }

  protected override settle(): void {
    for (const feather of this.item.bits) {
      feather.position.y = 0.012;
      feather.rotation.set(0, feather.rotation.y, 0);
    }
  }

  override update(dt: number): void {
    super.update(dt);
    this.time += dt;
    const pillow = this.item.lump!;
    for (const f of [...this.flying]) {
      const { feather, phase } = f;
      if (f.caught > 0) {
        f.caught = Math.min(1, f.caught + dt * 2.6);
        feather.position.lerpVectors(f.from, pillow.position, f.caught);
        feather.position.y += Math.sin(f.caught * Math.PI) * 0.25;
        feather.scale.setScalar(1 - f.caught * 0.6);
        if (f.caught < 1) continue;
        this.flying.splice(this.flying.indexOf(f), 1);
        this.item.bits.splice(this.item.bits.indexOf(feather), 1);
        discard(feather);
        this.plump = 1;
        continue;
      }
      // Down, down, and up again with the next breath.
      f.y -= dt * 0.085;
      if (f.y < 0.12) f.y = 0.95;
      const t = this.time * 1.1 + phase;
      feather.position.set(
        damp(feather.position.x, Math.sin(phase * 2.3) * 0.5 + Math.sin(t) * 0.14, 4, dt),
        damp(feather.position.y, f.y + Math.cos(t * 2) * 0.03, 4, dt),
        damp(feather.position.z, 0.12 + Math.cos(phase * 1.9) * 0.24, 4, dt),
      );
      feather.rotation.set(0.9 + Math.sin(t) * 0.5, phase, Math.cos(t) * 0.8);
      feather.scale.setScalar(1.25);
    }
    this.plump = Math.max(0, this.plump - dt * 2.5);
    const full = 1 - this.flying.length / this.all;
    pillow.scale.set(1 + this.plump * 0.06, 0.75 + full * 0.35 + this.plump * 0.14, 1 + this.plump * 0.06);
    if (!this.flying.length && this.plump === 0 && !this.done) this.finish();
  }

}

/** The flower gets up again. */
class Raise extends Job {
  readonly hint = tx.chores.raise;
  private angle = LYING;
  private from: number | null = null;
  private wobble = 0;

  protected override touch(kind: Kind, ray: Ray): void {
    if (this.wobble) return;
    const y = ray.direction.y;
    if (kind === 'down' || this.from === null) this.from = y;
    // Up with the finger, up with the pot.
    const up = (y - this.from) * 18;
    this.from = y;
    if (up > 0) {
      this.angle = Math.min(0, this.angle + up);
      this.tick();
    }
    if (this.angle < -0.25) return;
    this.wobble = 1;
    this.world.voice.thud();
    haptics.hit();
    this.puff(this.item.lump!.position, '#a8d99a', 10, 0.02);
  }

  protected override settle(): void {
    this.item.lump!.rotation.z = LYING;
    this.item.lump!.position.y = 0.14;
  }

  override update(dt: number): void {
    super.update(dt);
    const pot = this.item.lump!;
    if (this.wobble) {
      this.wobble = Math.max(0.001, this.wobble - dt * 0.9);
      this.angle = Math.sin(this.wobble * 16) * this.wobble * 0.2;
      if (this.wobble < 0.1 && !this.done) this.finish();
    } else if (!this.held) this.angle = damp(this.angle, LYING, 1.2, dt);
    pot.rotation.z = this.angle;
    pot.position.y = Math.abs(Math.sin(this.angle)) * 0.14;
  }
}

/** Paw prints: wiped one by one, along the way it went. */
class Mop extends Job {
  readonly hint = tx.chores.mop;
  private readonly pad = prop('sponge');

  override start(): void {
    this.pad.position.set(-0.75, 0.02, 0.25);
    this.kit.add(this.pad);
  }

  override update(dt: number): void {
    super.update(dt);
    const { pad, item } = this;
    if (this.held) {
      pad.position.x = damp(pad.position.x, this.at.x, 26, dt);
      pad.position.z = damp(pad.position.z, this.at.z, 26, dt);
    }
    for (const print of [...item.bits]) {
      const data = print.userData as { left?: number };
      if (this.held && Math.hypot(print.position.x - pad.position.x, print.position.z - pad.position.z) < 0.12) {
        data.left = (data.left ?? 1) - dt * 5;
        this.tick();
      }
      if ((data.left ?? 1) > 0) {
        print.scale.setScalar(0.4 + 0.6 * (data.left ?? 1));
        continue;
      }
      item.bits.splice(item.bits.indexOf(print), 1);
      this.puff(print.position, '#bfe8ff', 5, 0.016);
      this.world.voice.pop();
      discard(print);
    }
    if (!item.bits.length && !this.done) this.finish();
  }
}

const WORK: Record<Mess, readonly Work[]> = {
  'spilled-bowl': [Sweep],
  'torn-bag': [Sweep],
  'rug-poop': [Toss, Lather, Wipe],
  'plant-poop': [Toss, Sweep],
  'scratched-sofa': [Sew],
  vomit: [Lather, Wipe],
  paper: [Wind],
  books: [Stack],
  pot: [Sweep, Raise],
  pillow: [Gather],
  prints: [Mop],
  yarn: [Follow],
  laundry: [Match],
  sprinkles: [Hoover],
  tulips: [Bloom],
  soap: [Burst],
};

/** How close the camera comes, where it is not the floor. */
const SHOTS: Partial<Record<Mess, Omit<Shot, 'x'>>> = {
  'scratched-sofa': { y: 0.42, z: -1.05, width: 1.7, tilt: 0.16 },
  pillow: { y: 0.5, z: 0, width: 1.7, tilt: 0.3 },
  paper: { y: 0.16, z: 0, width: 1.75, tilt: 0.7 },
  yarn: { y: 0.16, z: 0, width: 1.75, tilt: 0.7 },
  laundry: { y: 0.16, z: 0, width: 1.75, tilt: 0.8 },
  tulips: { y: 0.24, z: 0, width: 1.75, tilt: 0.5 },
  soap: { y: 0.5, z: 0, width: 1.75, tilt: 0.28 },
};
const PROUD = 1.3;
/** What was put right stays to be admired until the player turns away. */
const ADMIRED: ReadonlySet<Mess> = new Set<Mess>(['pot', 'pillow', 'tulips', 'books', 'yarn']);
/** Behind the work, where it sees everything and nothing hides behind it. */
const ASIDE: Record<RoomId, { x: number; z: number }> = { bath: { x: -0.2, z: -0.78 }, kitchen: { x: 0, z: -0.8 }, living: { x: -0.05, z: -0.76 }, bedroom: { x: -0.35, z: -0.52 }, balcony: { x: -0.1, z: -0.78 } };
/** Where the work is there too. */
const ELSEWHERE: Partial<Record<Mess, { x: number; z: number }>> = { 'torn-bag': { x: 0.04, z: -0.8 }, 'scratched-sofa': { x: 0.54, z: -0.36 }, books: { x: -0.02, z: -0.5 }, tulips: { x: -0.56, z: -0.4 } };

/** Cleaning up after the kitten: one or more jobs for the hands, and then everything shines. */
export class Chore implements Tool {
  readonly guide = 'tidy';
  readonly alone = true;
  done = false;
  readonly item: MessItem;
  readonly shot: Shot;
  readonly aside: { x: number; z: number };
  readonly gaze = new Vector3();
  private readonly world: World;
  private readonly clean: () => void;
  private readonly jobs: Job[];
  private proud = 0;
  private readonly trophy = new Group();

  constructor(world: World, item: MessItem, clean: () => void) {
    this.world = world;
    this.item = item;
    this.clean = clean;
    const { at, mess, room } = item;
    const middle = roomX(room);
    this.shot = { x: middle + (at.x - middle) * 0.8, y: 0.14, z: at.z - 0.05, width: 1.6, tilt: 0.62, ...SHOTS[mess] };
    const { x, z } = ELSEWHERE[mess] ?? ASIDE[room];
    this.aside = { x: middle + x, z };
    this.jobs = WORK[mess].map((Job) => new Job(world, item));
    // What was finished before the player went away is not done again.
    if (item.lump?.visible === false && this.jobs.length > 1) this.jobs.shift()!.stop();
    if (item.stain?.visible === false && this.jobs.length > 1) this.jobs.shift()!.stop();
    this.jobs[0]!.start();
  }

  get hint(): string {
    return this.jobs[0]?.hint ?? tx.clean;
  }

  point(kind: Kind, { ndc }: Pointer): void {
    const { raycaster, camera } = this.world.stage;
    raycaster.setFromCamera(ndc, camera);
    this.jobs[0]?.point(kind, raycaster.ray);
  }

  update(dt: number): ToySense | null {
    const [job] = this.jobs;
    if (!job) {
      this.proud += dt;
      this.done = this.proud > PROUD;
      return null;
    }
    job.update(dt);
    // Half at the work, half at the player: from above, a lowered head looks cross.
    this.gaze.copy(job.focus).add(this.item.model.position).add(UPWARDS);
    if (job.done) {
      job.stop();
      this.jobs.shift();
      if (this.jobs.length) this.jobs[0]!.start();
      else {
        this.keep();
        this.clean();
      }
      return null;
    }
    return null;
  }

  private keep(): void {
    const { mess, model, lump, bits } = this.item;
    if (!ADMIRED.has(mess)) return;
    this.trophy.position.copy(model.position);
    this.trophy.add(...bits, ...(lump ? [lump] : []));
    this.world.stage.scene.add(this.trophy);
  }

  stop(): void {
    for (const job of this.jobs.splice(0)) job.stop();
    if (!this.trophy.children.length) return;
    this.world.puffs.spawn(spot.copy(this.trophy.position).setY(0.15), { color: '#fff1dd', count: 14, size: 0.032, up: 0.5, speed: 0.8, spread: 0.2, lasts: 0.8 });
    discard(this.trophy);
  }
}

const UPWARDS = new Vector3(0, 0.55, 0.35);
const spot = new Vector3();
const reused = new Vector3();
const away = new Vector3();
