import { clamp, type Rng } from '@appslab/core';
import {
  BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, type Object3D, PlaneGeometry, type Ray, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { discard } from './discard.ts';
import type { Flat } from './flat.ts';
import { matte, part } from './furniture.ts';
import { pl } from './locales/pl.ts';
import { type RoomId, roomAt, roomX } from './sim/home.ts';
import type { Mess } from './sim/life.ts';
import { paintTexture } from './textures.ts';

interface Place { room: RoomId; x: number; z: number; y?: number; reach: number }

/** Where each mess lies and how close a finger must come to wipe it. */
const PLACES: Record<Mess, Place> = {
  'spilled-bowl': { room: 'kitchen', x: 0.1, z: 0.35, reach: 0.34 },
  'torn-bag': { room: 'kitchen', x: 1.0, z: -0.95, reach: 0.42 },
  'rug-poop': { room: 'living', x: -0.45, z: 0.42, reach: 0.28 },
  'plant-poop': { room: 'living', x: -1.2, z: -0.55, reach: 0.26 },
  'scratched-sofa': { room: 'living', x: -0.1, z: -1.05, y: 0.3, reach: 0.45 },
  paper: { room: 'bath', x: 0.35, z: -0.3, reach: 0.42 },
  books: { room: 'bedroom', x: 0.55, z: 0.1, reach: 0.36 },
  vomit: { room: 'kitchen', x: -0.5, z: 0.1, reach: 0.3 },
};
const RUB_SECONDS = 1.6;

interface Item { mess: Mess; model: Group; at: Vector3; left: number }

/** Traces of a kitten that missed something. Rubbed with a finger, they go away. */
export class Messes {
  readonly group = new Group();
  private readonly items = new Map<Mess, Item>();
  private readonly flat: Flat;
  private readonly rng: Rng;

  constructor(flat: Flat, rng: Rng) {
    this.flat = flat;
    this.rng = rng;
  }

  /** What happened, and where when that is another room. */
  news(mess: Mess, viewed: RoomId, frolic: Mess | null): [string, string] {
    const [title, text] = mess === frolic ? pl.frolic : pl.messes[mess];
    const { room } = PLACES[mess];
    return [title, room === viewed ? text : `${pl.rooms[room]}. ${text}`];
  }

  under(ray: Ray): Item | null {
    for (const item of this.items.values()) {
      if (ray.distanceToPoint(item.at) < PLACES[item.mess].reach) return item;
    }
    return null;
  }

  /** True when it is clean. */
  rub(item: Item, amount: number): boolean {
    item.left -= amount / RUB_SECONDS;
    const { children } = item.model;
    children.forEach((piece, i) => {
      const last = i / children.length;
      piece.scale.setScalar(children.length < 3 ? 0.3 + 0.7 * Math.max(0, item.left) : clamp((item.left - last * 0.8) * 4 + 0.1, 0.001, 1));
    });
    return item.left <= 0;
  }

  in(room: RoomId): boolean {
    return [...this.items.values()].some((i) => roomAt(i.at.x) === room);
  }

  /** Shows what is there now. */
  sync(messes: readonly Mess[]): void {
    for (const mess of messes) if (!this.items.has(mess)) this.add(mess);
    for (const [mess, item] of this.items) {
      if (messes.includes(mess)) continue;
      discard(item.model);
      this.items.delete(mess);
    }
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
    const place = PLACES[mess];
    const model = new Group();
    this.fill(mess, model);
    model.position.set(roomX(place.room) + place.x, place.y ?? 0.02, place.z);
    this.group.add(model);
    this.items.set(mess, { mess, model, at: model.position.clone().add(new Vector3(0, 0.06, 0)), left: 1 });
  }

  private fill(mess: Mess, group: Group): void {
    const { rng } = this;
    const scatter = (count: number, reach: number, make: (i: number) => Object3D) => {
      for (let i = 0; i < count; i++) {
        const piece = make(i);
        const angle = rng.range(0, Math.PI * 2);
        const far = Math.sqrt(rng.next()) * reach;
        piece.position.set(Math.cos(angle) * far, piece.position.y, Math.sin(angle) * far * 0.6);
        piece.traverse((o) => (o.castShadow = o.receiveShadow = true));
        group.add(piece);
      }
    };
    const kibble = matte('#b86a34', 0.8);
    const ball = new SphereGeometry(1, 12, 9);
    const crumbs = (count: number, reach: number) => scatter(count, reach, () => {
      const crumb = new Mesh(ball, kibble);
      crumb.scale.set(0.026, 0.018, 0.026);
      const holder = new Group();
      holder.add(crumb);
      holder.position.y = 0.015;
      return holder;
    });
    switch (mess) {
      case 'spilled-bowl':
        return crumbs(26, 0.36);
      case 'torn-bag':
        return crumbs(34, 0.42);
      case 'rug-poop':
      case 'plant-poop': {
        if (mess === 'plant-poop') {
          scatter(16, 0.26, () => {
            const soil = new Mesh(ball, matte('#7d5438', 1));
            soil.scale.set(0.03, 0.016, 0.026);
            const holder = new Group();
            holder.add(soil);
            return holder;
          });
        }
        const pile = new Group();
        const brown = new MeshStandardMaterial({ color: '#a06a3c', roughness: 0.45 });
        for (const [r, y] of [[0.058, 0.028], [0.04, 0.066], [0.022, 0.096]] as const) {
          part(pile, new TorusGeometry(r, 0.03 - y * 0.08, 14, 28), brown, 0, y).rotation.x = Math.PI / 2;
        }
        part(pile, new SphereGeometry(0.018, 14, 12), brown, 0, 0.118);
        group.add(pile);
        return;
      }
      case 'scratched-sofa':
        return scatter(9, 0.3, () => {
          const fluff = new Mesh(ball, matte('#fffaf0', 1));
          fluff.scale.set(0.05, 0.035, 0.045);
          const holder = new Group();
          holder.position.y = -0.26;
          holder.add(fluff);
          return holder;
        });
      case 'paper': {
        const map = paintTexture(64, (ctx) => {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, 64, 64);
          ctx.fillStyle = '#ff9fa8';
          for (const [x, y] of [[16, 20], [48, 44]] as const) {
            ctx.beginPath();
            ctx.arc(x, y, 8, 0, Math.PI * 2);
            ctx.fill();
          }
        }, [2, 1]);
        const white = new MeshStandardMaterial({ map, roughness: 1, side: 2, emissive: '#ffffff', emissiveIntensity: 0.16 });
        for (let i = 0; i < 7; i++) {
          const strip = new PlaneGeometry(0.24, 0.15, 10, 1).rotateX(-Math.PI / 2);
          const at = strip.getAttribute('position');
          for (let j = 0; j < at.count; j++) at.setY(j, Math.abs(Math.sin(at.getX(j) * 22 + i)) * 0.05);
          strip.computeVertexNormals();
          const holder = part(group, strip, white, -0.45 + i * 0.16, 0.012, Math.sin(i * 1.1) * 0.12);
          holder.rotation.y = Math.cos(i * 1.1) * 0.5;
        }
        part(group, new CylinderGeometry(0.06, 0.06, 0.12, 28), white, 0.62, 0.065, 0.02).rotation.x = Math.PI / 2;
        return;
      }
      case 'books':
        return scatter(5, 0.3, (i) => {
          const book = new Group();
          const cover = matte(['#ff8f80', '#5fb3a8', '#ffc85c', '#8f7fd0', '#79b6e8'][i]!, 0.7);
          part(book, new BoxGeometry(0.2, 0.045, 0.26), cover);
          part(book, new BoxGeometry(0.19, 0.033, 0.262), matte('#fffaf0', 1), 0.008);
          book.position.y = 0.03 + i * 0.012;
          book.rotation.y = rng.range(-1.4, 1.4);
          const holder = new Group();
          holder.add(book);
          return holder;
        });
      case 'vomit':
        return scatter(6, 0.1, (i) => {
          const blob = new Mesh(new SphereGeometry(1, 20, 12), new MeshStandardMaterial({ color: '#c9cf76', roughness: 0.2 }));
          blob.scale.set(i ? 0.045 : 0.13, 0.014, i ? 0.04 : 0.1);
          const holder = new Group();
          holder.add(blob);
          return holder;
        });
    }
  }
}

export type MessItem = Item;
