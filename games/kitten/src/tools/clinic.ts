import { clamp, damp, haptics } from '@appslab/core';
import { Mesh, MeshStandardMaterial, Object3D, Plane, Ray, SphereGeometry, Vector3 } from 'three';
import { discard } from '../discard.ts';
import { tx } from '../locales/index.ts';
import type { Instrument } from '../menus.ts';
import type { Remedy } from '../sim/health.ts';
import type { Pointer } from '../stage.ts';
import type { Stroke, Tool, World } from './tool.ts';

/** A finger this near to the mouth gives the medicine. */
const MOUTH = 0.24;
/** Rubbing faster than this is no longer gentle, slower than that it is no stroke. */
const HASTY = 0.62;
const LAZY = 0.04;
const STILL = 0.16;

/** An instrument or a medicine in the hand. Each one is used in its own way. */
abstract class Treatment implements Tool {
  readonly guide = 'heal';
  readonly seat = { x: 0, z: 0.1 };
  readonly hint: string;
  readonly icon: string;
  progress = 0;
  done = false;
  protected readonly world: World;
  private readonly finish: () => void;
  /** The finger was on the fur in the last frame, and is now. */
  private was = false;
  private is = false;
  private beatIn = 0;

  constructor(world: World, hint: string, icon: string, finish: () => void) {
    this.world = world;
    this.hint = hint;
    this.icon = icon;
    this.finish = finish;
  }

  rub(dt: number, stroke: Stroke): void {
    this.is = true;
    if (!this.done) this.use(dt, stroke, !this.was);
    this.was = true;
  }

  /** `fresh`: the finger has just come down. */
  protected abstract use(dt: number, stroke: Stroke, fresh: boolean): void;

  protected add(share: number): void {
    if (this.done) return;
    this.progress = Math.min(1, this.progress + share);
    if (this.progress < 0.999) return;
    this.done = true;
    this.finish();
  }

  /** Something that comes again and again while it works. True when it is time for it. */
  protected beat(dt: number, every: number): boolean {
    if ((this.beatIn -= dt) > 0) return false;
    this.beatIn = every;
    return true;
  }

  protected puff(at: Vector3, color: string, count = 4, size = 0.016): void {
    this.world.puffs.spawn(at, { color, count, size, up: 0.5, speed: 0.35 });
  }

  update(_dt: number): null {
    this.was = this.is;
    this.is = false;
    return null;
  }

  stop(): void {}
}

/** The thermometer: hold still. */
class Hold extends Treatment {
  protected override use(dt: number, { point, speed }: Stroke): void {
    if (speed > STILL) return;
    if (this.beat(dt, 0.3)) {
      haptics.tap();
      this.puff(point, '#ff9f8f', 1, 0.014);
    }
    this.add(dt / 2);
  }
}

/** The stethoscope: somewhere in the chest there is a heart. */
class Listen extends Treatment {
  protected override use(dt: number, { kind, point, speed }: Stroke): void {
    if ((kind !== 'belly' && kind !== 'chin' && kind !== 'paw') || speed > HASTY || !this.beat(dt, 0.62)) return;
    haptics.hit();
    this.world.voice.thud();
    this.world.kitten.bounce(0.35);
    this.world.hearts.spawn(point);
    this.add(0.25);
  }
}

/** The magnifier: across the fur, never in one place. */
class Search extends Treatment {
  protected override use(dt: number, { point, speed }: Stroke): void {
    if (speed < LAZY) return;
    this.add((dt / 2) * clamp(speed / 0.35, 0.35, 1));
    if (!this.beat(dt, 0.28)) return;
    haptics.tap();
    this.puff(point, '#ffe9a6', 3, 0.016);
  }
}

/** The massage: round and round on the belly. */
class Knead extends Treatment {
  protected override use(dt: number, { kind, point, speed }: Stroke): void {
    if ((kind !== 'belly' && !this.world.mind.flopped) || speed < 0.06) return;
    this.add((dt / 3.4) * clamp(speed / 0.4, 0.4, 1));
    if (!this.beat(dt, 0.16)) return;
    haptics.tap();
    if (this.progress > 0.4) this.puff(point, '#ffb3bf', 1, 0.02);
  }
}

/** The blanket: slow strokes from head to tail. In a hurry it does not get warm. */
class Warm extends Treatment {
  protected override use(dt: number, { point, speed }: Stroke): void {
    if (speed < LAZY || speed > HASTY * 1.6) return;
    this.add(dt / 3.6);
    if (this.beat(dt, 0.5)) this.world.hearts.spawn(point);
  }
}

/** By mouth: tapped or dragged there, one at a time, and it has to swallow before the next one. */
class Feed extends Treatment {
  protected readonly doses: number = 3;
  protected readonly color: string = '#5b5560';
  private swallowing = 0;
  /** The finger still rests where it gave the last one. */
  private given = false;

  protected override use(_dt: number, { point }: Stroke, fresh: boolean): void {
    const { kitten, voice } = this.world;
    const mouth = kitten.mouth.getWorldPosition(spot);
    const near = mouth.distanceTo(point) < MOUTH;
    if (fresh || !near) this.given = false;
    if (!near || this.given || this.swallowing > 0) return;
    this.given = true;
    this.swallowing = 0.45;
    this.puff(mouth, this.color, 5);
    this.react(voice, kitten);
    haptics.hit();
    this.add(1 / this.doses);
  }

  protected react(voice: World['voice'], kitten: World['kitten']): void {
    kitten.munch();
    voice.munch();
  }

  override update(dt: number): null {
    this.swallowing -= dt;
    return super.update(dt);
  }
}

/** Drops for the nose. Each one tickles. */
class Drip extends Feed {
  protected override readonly color = '#8fd3f5';

  protected override react(voice: World['voice'], kitten: World['kitten']): void {
    kitten.boop();
    voice.pop();
  }
}

/** The paste is licked off the finger. */
class Lick extends Treatment {
  protected override use(dt: number, { point }: Stroke): void {
    const { kitten, voice } = this.world;
    const mouth = kitten.mouth.getWorldPosition(spot);
    if (mouth.distanceTo(point) > MOUTH || !this.beat(dt, 0.32)) return;
    kitten.munch();
    voice.munch();
    haptics.tap();
    this.puff(mouth, '#f2c58a', 2, 0.013);
    this.add(1 / 7);
  }
}

/** Where to look on the kitten that faces the camera: across, and up from the floor. */
const FUR = [[-0.2, 0.84], [0.22, 0.8], [0, 0.26], [0.02, 0.93], [-0.3, 0.6], [0.29, 0.56]] as const;

/** Also with a gift in its mouth, or with the player's finger on it already. */
const RESTING: ReadonlySet<string> = new Set(['sit', 'offer', 'enjoy']);

interface Place { at: Object3D; left: number; thing: Mesh }

/** On the resting head. */
const EARS = [[-0.26, 0.37, 0.28], [0.26, 0.37, 0.28]] as const;
const EYES = [[-0.166, 0.114, 0.45], [0.166, 0.114, 0.45]] as const;

/** Several places on the fur, and the finger has to visit them all. */
abstract class Tour extends Treatment {
  protected places: Place[] = [];
  protected abstract readonly spots: readonly (readonly [x: number, y: number, z?: number])[];
  /** How long the finger stays on each. */
  protected abstract readonly seconds: number;
  private settled = 0;

  override update(dt: number): null {
    const { mind } = this.world;
    this.settled = mind.speed < 0.05 && Math.abs(mind.heading) < 0.25 && RESTING.has(mind.activity) ? this.settled + dt : 0;
    if (!this.places.length && this.settled > 0.25) this.mark();
    this.places.forEach((place, i) => this.show(dt, place, i));
    return super.update(dt);
  }

  /** Finds the places on its body as it sits now. From then on they move with it. */
  private mark(): void {
    const { kitten } = this.world;
    const { position, scale } = kitten.group;
    for (const [x, y, z] of this.spots) {
      if (z !== undefined) {
        this.put(kitten.body.bones.head, kitten.body.local('head', x, y, z));
        continue;
      }
      const hit = kitten.hit(ray.set(spot.set(position.x + x * scale.x, position.y + y * scale.y, 4), ahead));
      if (!hit) continue;
      const bone = kitten.body.bones[y < 0.4 ? 'chest' : 'head'];
      this.put(bone, bone.worldToLocal(hit.point));
    }
  }

  private put(bone: Object3D, spot: Vector3): void {
    const at = new Object3D();
    at.position.copy(spot);
    const thing = this.make();
    at.add(thing);
    bone.add(at);
    this.places.push({ at, left: this.seconds, thing });
  }

  protected abstract make(): Mesh;
  protected abstract show(dt: number, place: Place, index: number): void;
  protected abstract found(place: Place, at: Vector3): void;

  /** Whether the finger does it right. */
  protected fits(_stroke: Stroke): boolean {
    return true;
  }

  protected override use(dt: number, stroke: Stroke): void {
    const { point } = stroke;
    if (!this.fits(stroke)) return;
    for (const place of this.places) {
      if (place.left <= 0 || place.at.getWorldPosition(spot).distanceTo(point) > 0.19) continue;
      place.left -= dt;
      if (place.left > 0) return;
      haptics.hit();
      this.world.voice.pop();
      this.found(place, spot);
      return this.add(1 / this.places.length);
    }
  }

  override stop(): void {
    for (const { at } of this.places) discard(at);
  }
}

/** The ointment: a dab on every itchy place. */
class Dab extends Tour {
  protected readonly spots = FUR.slice(0, 5);
  protected readonly seconds = 0.35;
  private time = 0;

  protected make(): Mesh {
    return new Mesh(new SphereGeometry(0.042, 18, 12), new MeshStandardMaterial({ color: '#ffd76a', emissive: '#ffc23d', emissiveIntensity: 0.6, roughness: 0.3 }));
  }

  protected show(dt: number, { thing, left }: Place, i: number): void {
    this.time += dt / Math.max(1, this.places.length);
    thing.scale.set(1, 1, 0.45).multiplyScalar(left > 0 ? 0.62 + Math.sin(this.time * 5 + i) * 0.14 : 1.15);
  }

  protected found({ thing }: Place, at: Vector3): void {
    const cream = thing.material as MeshStandardMaterial;
    cream.color.set('#ffffff');
    cream.emissiveIntensity = 0;
    this.puff(at, '#ffffff', 5, 0.016);
  }
}

/** The shampoo: they hop, and every one that is caught becomes foam. */
class Catch extends Tour {
  protected readonly spots = FUR;
  protected readonly seconds = 0.01;
  private time = 0;

  protected make(): Mesh {
    return new Mesh(new SphereGeometry(0.024, 14, 10), new MeshStandardMaterial({ color: '#4a2417', roughness: 0.3 }));
  }

  protected show(dt: number, { thing, left }: Place, i: number): void {
    this.time += dt / Math.max(1, this.places.length);
    // Up and down on the spot, each in its own time.
    const hop = left > 0 ? Math.abs(Math.sin(this.time * 4.5 + i * 1.3)) : 0;
    thing.position.set(left > 0 ? Math.sin(this.time * 2 + i * 2) * 0.04 : 0, hop * 0.09, 0.015 + hop * 0.04);
  }

  protected found({ thing }: Place, at: Vector3): void {
    (thing.material as MeshStandardMaterial).color.set('#ffffff');
    thing.scale.set(2.6, 2.2, 1.4);
    this.puff(at, '#ffffff', 10, 0.024);
  }
}

/** The swabs: round and round in both ears. */
class Twirl extends Tour {
  protected readonly spots = EARS;
  protected readonly seconds = 1.1;

  protected make(): Mesh {
    const wax = new Mesh(new SphereGeometry(0.03, 18, 12), new MeshStandardMaterial({ color: '#8a5a2c', roughness: 0.45 }));
    for (const [x, y, r] of [[0.06, 0.012, 0.6], [-0.035, -0.045, 0.8], [0.02, 0.06, 0.45], [0.045, -0.06, 0.5], [-0.07, 0.03, 0.4]] as const) {
      const drop = new Mesh(wax.geometry, wax.material);
      drop.position.set(x, y, 0);
      drop.scale.setScalar(r);
      wax.add(drop);
    }
    return wax;
  }

  protected show(dt: number, { thing, left }: Place): void {
    thing.scale.set(1, 1, 0.5).multiplyScalar(damp(thing.scale.x, 0.02 + Math.max(0, left / this.seconds) * 0.95, 12, dt));
  }

  protected override fits({ speed, point }: Stroke): boolean {
    if (speed < LAZY) return false;
    if (this.world.stage.rng.next() < 0.12) this.puff(point, '#c99a5f', 2, 0.013);
    return true;
  }

  protected found(_place: Place, at: Vector3): void {
    this.puff(at, '#ffd76a', 10, 0.02);
    this.world.kitten.boop();
  }
}

/** The eye wash: gently, or it blinks it away. */
class Rinse extends Tour {
  protected readonly spots = EYES;
  protected readonly seconds = 1.2;
  private time = 0;

  protected make(): Mesh {
    return new Mesh(new SphereGeometry(0.03, 18, 14), new MeshStandardMaterial({ color: '#9fdcff', roughness: 0.08, transparent: true, opacity: 0.85 }));
  }

  protected show(dt: number, { thing, left }: Place, i: number): void {
    this.time += dt / Math.max(1, this.places.length);
    // A tear that comes back until the eye is clean.
    const fall = (this.time * 0.8 + i * 0.4) % 1;
    thing.position.set(0, -0.075 - fall * 0.14, 0.02);
    thing.scale.set(0.8, 1.15, 0.6).multiplyScalar(left > 0 ? Math.sin(fall * Math.PI) * 0.9 + 0.05 : 0.001);
  }

  protected override fits({ speed, point }: Stroke): boolean {
    if (speed > HASTY) return false;
    if (this.world.stage.rng.next() < 0.1) this.puff(point, '#bfe8ff', 1, 0.014);
    return true;
  }

  protected found(_place: Place, at: Vector3): void {
    this.puff(at, '#ffffff', 9, 0.018);
    this.world.hearts.spawn(at);
  }
}

/** The toothbrush: from side to side, with a lot of foam. */
class Scrub extends Treatment {
  protected override use(dt: number, { point, speed }: Stroke): void {
    const mouth = this.world.kitten.mouth.getWorldPosition(spot);
    if (mouth.distanceTo(point) > MOUTH * 1.2 || speed < 0.09) return;
    this.add((dt / 2.6) * clamp(speed / 0.4, 0.4, 1));
    if (!this.beat(dt, 0.1)) return;
    haptics.tap();
    this.puff(mouth, '#ffffff', 3, 0.018 + this.progress * 0.012);
    if (this.progress > 0.95) this.world.kitten.munch();
  }
}

/** The syrup: two spoons. */
class Spoon extends Feed {
  protected override readonly doses = 2;
  protected override readonly color = '#f0608c';
}

/** One sweet pill. */
class Chew extends Feed {
  protected override readonly doses = 1;
  protected override readonly color = '#ffb52e';
}

/** How far the thorn has to be pulled. */
const PULL = 0.3;

/** The tweezers: grab it and pull, and it hangs on for a while. */
class Pluck extends Treatment {
  private readonly plane = new Plane();
  private grabbed = false;

  protected override use(): void {}

  point(kind: 'down' | 'move' | 'up', { ndc }: Pointer): void {
    const { stage, kitten, voice } = this.world;
    const { thorn } = kitten;
    const foot = thorn.group.getWorldPosition(spot);
    stage.raycaster.setFromCamera(ndc, stage.camera);
    const { ray: finger } = stage.raycaster;
    if (kind === 'up') this.grabbed = false;
    else if (!this.grabbed && !this.done && finger.distanceToPoint(foot) < 0.15) {
      this.grabbed = true;
      haptics.hit();
      voice.pop();
    }
    // There is no thorn, and this is how the player finds out.
    if (this.grabbed && this.world.life.ill?.id !== 'thorn') return this.add(1);
    if (!this.grabbed) return void (thorn.pull = this.done ? 1 : 0);
    this.plane.setFromNormalAndCoplanarPoint(ahead, foot);
    if (!finger.intersectPlane(this.plane, at)) return;
    const gap = at.distanceTo(foot);
    thorn.pull = Math.min(1, gap / PULL);
    this.progress = thorn.pull;
    if (gap < PULL) return;
    this.grabbed = false;
    this.puff(foot, '#ffd76a', 14, 0.022);
    kitten.bounce(1.3);
    voice.trill();
    this.add(1);
  }

  override stop(): void {
    this.world.kitten.thorn.pull = 0;
  }
}

const WAYS: Record<Instrument | Remedy, new (world: World, hint: string, icon: string, finish: () => void) => Treatment> = {
  magnifier: Search, thermometer: Hold, stethoscope: Listen,
  charcoal: Feed, massage: Knead, shampoo: Catch, ointment: Dab, paste: Lick, drops: Drip, warmth: Warm,
  swabs: Twirl, eyewash: Rinse, tweezers: Pluck, toothbrush: Scrub, syrup: Spoon, vitamins: Chew,
};

export const treatment = (world: World, id: Instrument | Remedy, icon: string, finish: () => void): Tool => new WAYS[id](world, tx.gestures[id], icon, finish);

const ray = new Ray();
const ahead = new Vector3(0, 0, -1);
const spot = new Vector3();
const at = new Vector3();
