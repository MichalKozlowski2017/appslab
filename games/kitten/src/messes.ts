import type { Rng } from '@appslab/core';
import { BoxGeometry, CapsuleGeometry, CatmullRomCurve3, Group, Mesh, MeshStandardMaterial, type Object3D, PlaneGeometry, type Ray, SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { discard } from './discard.ts';
import type { Flat } from './flat.ts';
import { matte, part } from './furniture.ts';
import { tx } from './locales/index.ts';
import { type RoomId, roomX } from './sim/home.ts';
import type { Mess } from './sim/life.ts';
import type { Patch } from './sim/walker.ts';
import { paintTexture } from './textures.ts';
import { film } from './tools/bubbles.ts';

interface Place { room: RoomId; x: number; z: number; reach: number }

/** Where each mess lies and how close a finger must come to it. */
const PLACES: Record<Mess, Place> = {
  'spilled-bowl': { room: 'kitchen', x: 0.05, z: 0.12, reach: 0.36 },
  'torn-bag': { room: 'kitchen', x: 0.9, z: -0.8, reach: 0.45 },
  'rug-poop': { room: 'living', x: -0.45, z: 0.42, reach: 0.28 },
  'plant-poop': { room: 'living', x: -0.72, z: -0.06, reach: 0.32 },
  'scratched-sofa': { room: 'living', x: -0.1, z: -1.05, reach: 0.5 },
  paper: { room: 'bath', x: 0.1, z: 0.05, reach: 0.5 },
  books: { room: 'bedroom', x: 0.55, z: 0.1, reach: 0.36 },
  vomit: { room: 'kitchen', x: -0.4, z: 0.05, reach: 0.3 },
  pot: { room: 'living', x: 0.5, z: 0.12, reach: 0.42 },
  pillow: { room: 'bedroom', x: -0.2, z: 0.2, reach: 0.45 },
  prints: { room: 'kitchen', x: 0, z: 0, reach: 0.5 },
  yarn: { room: 'living', x: 0.02, z: 0.08, reach: 0.5 },
  laundry: { room: 'bath', x: -0.05, z: 0.08, reach: 0.5 },
  sprinkles: { room: 'kitchen', x: 0.1, z: 0.05, reach: 0.42 },
  tulips: { room: 'balcony', x: 0, z: 0.1, reach: 0.45 },
  soap: { room: 'bath', x: 0, z: 0.1, reach: 0.5 },
};
/** All over the room: there is no way around these. */
const WIDE: ReadonlySet<Mess> = new Set<Mess>(['paper', 'prints', 'yarn', 'laundry', 'soap']);
/** What it takes to clean it up. Books need only hands. */
const ICONS: Record<Mess, string> = {
  'spilled-bowl': 'broom', 'torn-bag': 'broom', pot: 'broom', 'rug-poop': 'trash', 'plant-poop': 'trash', 'scratched-sofa': 'needle',
  vomit: 'sponge', prints: 'sponge', paper: 'roll', pillow: 'feather', books: 'bookshelf',
  yarn: 'yarn', laundry: 'sock', sprinkles: 'vacuum', tulips: 'tulip', soap: 'bubble-bottle',
};
const NEWS_SECONDS = 6;
const PAPER_STEPS = 72;
const THREAD_STEPS = 220;
export const ROLL_RADIUS = 0.1;

/** The way the paper took over the floor: 0 at the beginning, 1 where the roll lies. */
export function paperWay(u: number, to: Vector3): Vector3 {
  return to.set(0.62 - u * 1.24, 0, Math.sin(u * 8.5) * 0.16 * (1 - u * 0.3));
}

/** Where the thread runs, from its loose end at 0 to the last turn at 1. */
export function threadWay(u: number, to: Vector3): Vector3 {
  return to.set(-0.6 + u * 1.2 + Math.sin(u * 15) * 0.11, 0.012, Math.cos(u * 11 + 0.6) * 0.21);
}

/** Parts of a mess that a hand can move, in the space of its model. */
export interface MessItem {
  mess: Mess;
  room: RoomId;
  model: Group;
  at: Vector3;
  /** Crumbs, books, feathers or prints, one by one. What is cleaned up already is gone from here. */
  bits: Object3D[];
  /** The one big thing: what it left, the pot, the pillow or the roll. */
  lump: Object3D | null;
  /** Bubbles of the sponge, grown over the stain. */
  foam: Object3D[];
  stain: Object3D | null;
  /** The unrolled paper or the thread, and how much of it is wound up again, 0..1. */
  ribbon: Mesh | null;
  wound: number;
}

const loader = new GLTFLoader();

/** A model that comes into its place as soon as it is loaded. */
export function prop(file: string, loaded?: (model: Group) => void): Group {
  const place = new Group();
  void loader.loadAsync(`models/home/${file}.glb`).then(({ scene }) => {
    scene.traverse((o) => (o.castShadow = o.receiveShadow = true));
    loaded?.(scene);
    place.add(scene);
  });
  return place;
}

/** Traces of a kitten that missed something, or had too much fun. Each one is cleaned up in its own way, see `tools/chores.ts`. */
export class Messes {
  readonly group = new Group();
  /** What the kitten keeps off. */
  readonly patches: Patch[] = [];
  private readonly items = new Map<Mess, MessItem>();
  private readonly flat: Flat;
  private readonly rng: Rng;

  constructor(flat: Flat, rng: Rng) {
    this.flat = flat;
    this.rng = rng;
  }

  /** What happened, and where when that is another room. */
  news(mess: Mess, viewed: RoomId, frolic: Mess | null): [title: string, text: string, seconds: number, icon?: string] {
    const [title, text] = (mess === frolic && tx.frolic[mess]) || tx.messes[mess];
    const { room } = PLACES[mess];
    return [title, room === viewed ? text : `${tx.rooms[room]}. ${text}`, NEWS_SECONDS, ICONS[mess]];
  }

  under(ray: Ray): MessItem | null {
    for (const item of this.items.values()) {
      if (ray.distanceToPoint(item.at) < PLACES[item.mess].reach) return item;
    }
    return null;
  }

  /** Where it lies, for a kitten that is about to make it. */
  place(mess: Mess): Vector3 {
    const { room, x, z } = PLACES[mess];
    return new Vector3(roomX(room) + x, 0.05, z);
  }

  room(mess: Mess): RoomId {
    return PLACES[mess].room;
  }

  /** What is to be cleaned up in a room, with the thing it takes. */
  *signs(room: RoomId): Generator<[item: MessItem, icon: string]> {
    for (const item of this.items.values()) if (item.room === room) yield [item, ICONS[item.mess]];
  }

  in(room: RoomId): boolean {
    return [...this.items.values()].some((i) => i.room === room);
  }

  /** Shows what is there now. */
  sync(messes: readonly Mess[]): void {
    for (const mess of messes) if (!this.items.has(mess)) this.add(mess);
    for (const [mess, item] of this.items) {
      if (messes.includes(mess)) continue;
      discard(item.model);
      this.items.delete(mess);
    }
    this.patches.length = 0;
    for (const { mess, at } of this.items.values()) if (!WIDE.has(mess)) this.patches.push({ x: at.x, z: at.z, r: PLACES[mess].reach + 0.1 });
    const torn = messes.includes('torn-bag');
    this.flat.show('food-bag', !torn);
    this.flat.show('food-bag-torn', torn);
    const dug = messes.includes('plant-poop');
    this.flat.show('plant', !dug);
    this.flat.show('plant-dug', dug);
    const scratched = messes.includes('scratched-sofa');
    this.flat.scratch(scratched);
  }

  private add(mess: Mess): void {
    const { room, x, z } = PLACES[mess];
    const model = new Group();
    model.position.set(roomX(room) + x, 0.02, z);
    const item: MessItem = { mess, room, model, at: this.place(mess), bits: [], lump: null, foam: [], stain: null, ribbon: null, wound: 0 };
    this.fill(item);
    this.group.add(model);
    this.items.set(mess, item);
  }

  private fill(item: MessItem): void {
    const { rng } = this;
    const { mess, model, bits } = item;
    const put = (piece: Object3D, x = 0, z = 0, y = piece.position.y) => {
      piece.position.set(x, y, z);
      piece.traverse((o) => (o.castShadow = o.receiveShadow = true));
      model.add(piece);
      return piece;
    };
    const scatter = (count: number, reach: number, make: (i: number) => Object3D, x = 0, z = 0) => {
      for (let i = 0; i < count; i++) {
        const angle = rng.range(0, Math.PI * 2);
        const far = Math.sqrt(rng.next()) * reach;
        bits.push(put(make(i), x + Math.cos(angle) * far, z + Math.sin(angle) * far * 0.7));
      }
    };
    const ball = new SphereGeometry(1, 12, 9);
    const crumbs = (material: MeshStandardMaterial, w: number, h: number) => () => {
      const crumb = new Mesh(ball, material);
      crumb.scale.set(w * rng.range(0.8, 1.2), h, w);
      crumb.position.y = h * 0.8;
      return crumb;
    };
    const kibble = crumbs(matte('#b86a34', 0.8), 0.026, 0.018);
    const soil = () => crumbs(matte(rng.next() < 0.5 ? '#7d5438' : '#8f6343', 1), 0.032, 0.018)();
    const stain = (color: string, size: number) => {
      const spill = new Group();
      const wet = new MeshStandardMaterial({ color, roughness: 0.25 });
      for (let i = 0; i < 6; i++) {
        const drop = part(spill, new SphereGeometry(1, 20, 10), wet, i ? Math.cos(i * 2.1) * size : 0, 0, i ? Math.sin(i * 2.1) * size * 0.75 : 0);
        drop.scale.set(size * (i ? 0.5 : 1), 0.01, size * (i ? 0.42 : 0.75));
      }
      item.stain = put(spill);
    };
    switch (mess) {
      case 'spilled-bowl':
        return scatter(24, 0.34, kibble);
      case 'torn-bag':
        return scatter(28, 0.38, kibble);
      case 'rug-poop':
        stain('#b98a55', 0.1);
        item.lump = put(pile());
        return;
      case 'plant-poop':
        scatter(20, 0.24, soil);
        item.lump = put(pile(), 0.1, 0.08);
        return;
      case 'scratched-sofa':
        return scatter(9, 0.3, crumbs(matte('#fffaf0', 1), 0.05, 0.035));
      case 'vomit':
        return stain('#c9cf76', 0.13);
      case 'pot': {
        scatter(22, 0.2, soil, 0.12, 0.06);
        item.lump = put(prop('flowerpot'), -0.16, -0.06);
        item.lump.position.y = 0.14;
        item.lump.rotation.z = LYING;
        return;
      }
      case 'pillow':
        item.lump = put(prop('pillow'), 0, -0.12);
        item.lump.rotation.x = 0.28;
        for (let i = 0; i < 11; i++) {
          const feather = put(prop('feather'), Math.cos(i * 2.4) * (0.26 + i * 0.026), Math.sin(i * 2.4) * (0.16 + i * 0.014) + 0.12, 0.012);
          feather.rotation.y = i * 1.7;
          bits.push(feather);
        }
        return;
      case 'prints': {
        const mud = matte('#8a5c3e', 0.9);
        for (let i = 0; i < 12; i++) {
          const print = new Group();
          for (const [x, z, r] of [[0, 0.018, 0.036], [-0.038, -0.028, 0.016], [0, -0.044, 0.017], [0.038, -0.028, 0.016]] as const) part(print, ball, mud, x, 0, z).scale.set(r, 0.004, r);
          const u = i / 11;
          put(print, -0.62 + u * 1.24, Math.sin(u * 5.4) * 0.22 + (i % 2 ? 0.055 : -0.055), 0.012);
          print.rotation.y = -Math.PI / 2 - Math.cos(u * 5.4) * 0.7;
          bits.push(print);
        }
        return;
      }
      case 'books':
        return scatter(5, 0.3, (i) => {
          const book = new Group();
          const cover = matte(['#ff8f80', '#5fb3a8', '#ffc85c', '#8f7fd0', '#79b6e8'][i]!, 0.7);
          part(book, new BoxGeometry(0.2, 0.045, 0.26), cover, 0, 0.0225);
          part(book, new BoxGeometry(0.19, 0.033, 0.262), matte('#fffaf0', 1), 0.008, 0.0225);
          book.position.y = i * 0.014;
          book.rotation.y = rng.range(-1.4, 1.4);
          return book;
        });
      case 'paper':
        item.ribbon = ribbon();
        // Flat on the floor it has no shadow to speak of.
        put(item.ribbon).castShadow = false;
        item.lump = put(prop('roll'));
        unroll(item);
        return;
      case 'yarn': {
        const way = new CatmullRomCurve3(Array.from({ length: 61 }, (_, i) => threadWay(i / 60, new Vector3())));
        item.ribbon = new Mesh(new TubeGeometry(way, THREAD_STEPS, 0.016, 6), matte('#8f7fd0', 0.8));
        put(item.ribbon);
        item.lump = put(prop('yarn'));
        reel(item);
        return;
      }
      case 'laundry':
        // Never next to its other half.
        ['coral', 'teal', 'honey', 'lavender', 'honey', 'lavender', 'coral', 'teal'].forEach((color, i) => {
          const sock = put(prop(`sock-${color}`), -0.54 + (i % 4) * 0.36 + rng.range(-0.03, 0.03), i < 4 ? -0.2 : 0.24, 0.012);
          sock.rotation.y = rng.range(-0.7, 0.7);
          sock.userData.color = color;
          bits.push(sock);
        });
        return;
      case 'sprinkles': {
        const colors = ['#ff7f9d', '#ffc23d', '#57bfa9', '#8f7fd0', '#5fb3ec', '#ff9a5c'].map((c) => matte(c, 0.35));
        const grain = new CapsuleGeometry(0.0125, 0.034, 4, 10).rotateZ(Math.PI / 2);
        return scatter(70, 0.46, (i) => {
          const one = new Mesh(grain, colors[i % colors.length]);
          one.rotation.y = rng.range(0, Math.PI);
          one.position.y = 0.0125;
          return one;
        });
      }
      case 'tulips':
        item.lump = put(prop('planter'), 0, -0.2);
        (['coral', 'honey', 'lavender'] as const).forEach((color, i) => {
          const tulip = put(prop(`tulip-${color}`), -0.34 + i * 0.36, 0.2 + (i % 2) * 0.08, 0.05);
          tulip.rotation.set(0, 0, i % 2 ? 1.45 : -1.45);
          tulip.userData.tulip = true;
          bits.push(tulip);
        });
        return scatter(12, 0.36, soil, 0, 0.12);
      case 'soap': {
        const map = film();
        for (let i = 0; i < 14; i++) {
          const bubble = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
          const size = 0.1 + ((i * 5) % 7) * 0.028;
          bubble.scale.setScalar(size * 2);
          bubble.userData.size = size;
          put(bubble, Math.cos(i * 2.4) * (0.14 + i * 0.037), Math.sin(i * 2.4) * (0.08 + i * 0.018), size * 0.8);
          bits.push(bubble);
        }
        return;
      }
    }
  }
}

/** A swirl with a pointed top, like in a cartoon. */
function pile(): Group {
  const swirl = new Group();
  const brown = new MeshStandardMaterial({ color: '#a06a3c', roughness: 0.45 });
  for (const [r, y] of [[0.058, 0.028], [0.04, 0.066], [0.022, 0.096]] as const) {
    part(swirl, new TorusGeometry(r, 0.03 - y * 0.08, 14, 28), brown, 0, y).rotation.x = Math.PI / 2;
  }
  part(swirl, new SphereGeometry(0.018, 14, 12), brown, 0, 0.118);
  return swirl;
}

/** How the pot lies. */
export const LYING = -1.5;

/** Shows the thread that is left, and the ball at its end, the bigger the less there is. */
export function reel({ ribbon: thread, lump: ball, wound }: MessItem): void {
  const from = Math.floor(wound * THREAD_STEPS);
  thread!.geometry.setDrawRange(from * 36, (THREAD_STEPS - from) * 36);
  const size = 0.55 + wound * 0.45;
  threadWay(wound, ball!.position).y = 0.125 * size;
  ball!.scale.setScalar(size);
}

/** Shows as much paper as is not wound up yet, with the roll at its end. */
export function unroll({ ribbon: paper, lump: roll, wound }: MessItem): void {
  const left = 1 - wound;
  paper!.geometry.setDrawRange(0, Math.ceil(left * PAPER_STEPS) * 6);
  const size = 0.62 + wound * 0.38;
  paperWay(left, roll!.position);
  roll!.position.y = ROLL_RADIUS * size;
  roll!.scale.set(size, size, 1);
  roll!.rotation.z = wound * -13;
}

function ribbon(): Mesh {
  const map = paintTexture(64, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#ff9fa8';
    for (const [x, y] of [[16, 20], [48, 44]] as const) {
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [13, 1]);
  const strip = new PlaneGeometry(1, 0.15, PAPER_STEPS, 1).rotateX(-Math.PI / 2);
  const at = strip.getAttribute('position');
  const spot = new Vector3();
  const ahead = new Vector3();
  for (let i = 0; i < at.count; i++) {
    const u = at.getX(i) + 0.5;
    const side = at.getZ(i);
    paperWay(u, spot);
    paperWay(u + 0.01, ahead).sub(spot).normalize();
    at.setXYZ(i, spot.x - ahead.z * side, 0.012 + Math.abs(Math.sin(u * 31)) * 0.035, spot.z + ahead.x * side);
  }
  strip.computeVertexNormals();
  return new Mesh(strip, new MeshStandardMaterial({ map, roughness: 1, side: 2, emissive: '#ffffff', emissiveIntensity: 0.16 }));
}
