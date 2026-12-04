import type { InnerRoom, PropId } from './home.ts';
import type { Life } from './life.ts';

/** Furniture that comes in several colours, and extras that stand in the flat once bought. */
export const FURNITURE = {
  'sofa-teal': { slot: 'sofa', price: 18 },
  'sofa-honey': { slot: 'sofa', price: 18 },
  'cat-tree-mint': { slot: 'cat-tree', price: 18 },
  'cat-tree-castle': { slot: 'cat-tree', price: 32 },
  'bed-mint': { slot: 'bed', price: 18 },
  'bed-honey': { slot: 'bed', price: 18 },
  'pet-bed-mint': { slot: 'pet-bed', price: 10 },
  lamp: { slot: 'lamp', price: 10 },
  fountain: { slot: 'bowl-water', price: 22 },
  tunnel: { slot: 'tunnel', price: 22 },
  aquarium: { slot: 'aquarium', price: 28 },
  lantern: { slot: 'lamp', price: 12 },
  'xmas-tree': { slot: 'lamp', price: 20 },
  'cat-shelf': { slot: 'cat-shelf', price: 16 },
  'window-seat': { slot: 'window-seat', price: 26 },
  'rug-cat': { slot: 'rug-cat', price: 10 },
  piano: { slot: 'aquarium', price: 60 },
  'mushroom-house': { slot: 'pet-bed', price: 50 },
  garland: { slot: 'garland', price: 24 },
  feeder: { slot: 'feeder', price: 30 },
  hammock: { slot: 'hammock', price: 24 },
  'fridge-strawberry': { slot: 'fridge', price: 65 },
  'sofa-rainbow': { slot: 'sofa', price: 70 },
  'bathtub-shell': { slot: 'bathtub', price: 80 },
  'counter-cake': { slot: 'counter', price: 85 },
  'bed-royal': { slot: 'bed', price: 90 },
  'cat-tree-blossom': { slot: 'cat-tree', price: 120 },
} as const satisfies Record<string, { slot: PropId; price: number }>;
export type FurnitureId = keyof typeof FURNITURE;

export const COLLARS = { teal: '#4fa69b', coral: '#ff7d6b', sun: '#ffb52e', violet: '#8f7fd0', navy: '#3f5f9e', rose: '#f58bb0' } as const;
export type CollarId = keyof typeof COLLARS;
export const COLLAR_PRICE = 6;

/** Worn on the head. */
export const HATS = { bow: 12, wreath: 14, party: 14, chef: 16, santa: 18, strawberry: 22, wizard: 26, crown: 40 } as const;
export type HatId = keyof typeof HATS;

/** Worn on the back. */
export const WINGS = { butterfly: 24, bat: 28, angel: 36, rainbow: 60 } as const;
export type WingsId = keyof typeof WINGS;

/** Wallpapers: the wall and its stripe. */
export const WALLS = {
  peach: ['#ffdcc8', '#ffe5d4'], mint: ['#cfeadd', '#dbf1e6'], sky: ['#cfe8f4', '#dcf0f9'], lilac: ['#ddd0f2', '#e7dcf8'], honey: ['#ffe6ab', '#fff0c8'], rose: ['#ffd0dc', '#ffdfe7'],
} as const satisfies Record<string, readonly [string, string]>;
export type WallId = keyof typeof WALLS;
export const WALL_PRICE = 7;
export const DEFAULT_WALL: Record<InnerRoom, WallId> = { living: 'peach', kitchen: 'mint', bath: 'sky', bedroom: 'lilac' };

/** Buys it unless it is there already, and puts it up. `piece` is the thing, `slot` the place it takes. */
export function furnish(life: Life, slot: string, piece: string, price: number): boolean {
  const key = `${slot}:${piece}`;
  if (price > 0 && !life.owned.includes(key)) {
    if (life.buttons < price) return false;
    life.buttons -= price;
    life.owned.push(key);
  }
  life.decor[slot] = piece;
  return true;
}

export const owns = (life: Life, slot: string, piece: string): boolean => life.owned.includes(`${slot}:${piece}`);
