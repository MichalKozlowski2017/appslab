import type { InnerRoom, PropId, RoomId } from './home.ts';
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
  'herb-rack': { slot: 'herb-rack', price: 14 },
  'hanging-pot': { slot: 'hanging-pot', price: 16 },
  'moon-mobile': { slot: 'moon-mobile', price: 18 },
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
  // From packs (`packs.ts`): no buttons, the pack has to be bought.
  fireplace: { slot: 'aquarium', price: 0 },
  'awning-lights': { slot: 'awning', price: 0 },
  pagoda: { slot: 'pet-bed', price: 0 },
  screen: { slot: 'lamp', price: 0 },
  bonsai: { slot: 'herb-rack', price: 0 },
} as const satisfies Record<string, { slot: PropId; price: number }>;
export type FurnitureId = keyof typeof FURNITURE;

export const COLLARS = { teal: '#4fa69b', coral: '#ff7d6b', sun: '#ffb52e', violet: '#8f7fd0', navy: '#3f5f9e', rose: '#f58bb0', sweater: '#c9473a', kimono: '#3f5f9e', gold: '#e3b23c' } as const;
export type CollarId = keyof typeof COLLARS;
export const COLLAR_PRICE = 6;
/** What is on the kerchief, when it is not dots. The sweater is knitted and bigger. */
export const KERCHIEFS: Partial<Record<CollarId, 'knit' | 'blossom' | 'shine'>> = { sweater: 'knit', kimono: 'blossom', gold: 'shine' };

/** Worn on the head. */
export const HATS = { bow: 12, wreath: 14, party: 14, chef: 16, santa: 18, strawberry: 22, wizard: 26, crown: 40, pompom: 0 } as const;
export type HatId = keyof typeof HATS;

/** Worn on the back. */
export const WINGS = { butterfly: 24, bat: 28, angel: 36, rainbow: 60 } as const;
export type WingsId = keyof typeof WINGS;

/** Wallpapers: the wall and its stripe. */
export const WALLS = {
  peach: ['#ffdcc8', '#ffe5d4'], mint: ['#cfeadd', '#dbf1e6'], sky: ['#cfe8f4', '#dcf0f9'], lilac: ['#ddd0f2', '#e7dcf8'], honey: ['#ffe6ab', '#fff0c8'], rose: ['#ffd0dc', '#ffdfe7'],
  snowflakes: ['#d6e4f3', '#e4eef9'], sakura: ['#f6e6dc', '#fdf1ea'],
} as const satisfies Record<string, readonly [string, string]>;
export type WallId = keyof typeof WALLS;
/** Wallpapers from packs have a coloured pattern, so it is seen from afar. */
export const WALL_INKS: Partial<Record<WallId, string>> = { snowflakes: '#8fb4de', sakura: '#f2a3b9' };
export const WALL_PRICE = 7;
export const DEFAULT_WALL: Record<InnerRoom, WallId> = { living: 'peach', kitchen: 'mint', bath: 'sky', bedroom: 'lilac' };

/** Round rugs, from the edge to the middle. Once bought, a rug or a floor can lie in every room. */
export const RUGS = {
  coral: ['#ea8577', '#f79d8e', '#fff6ea', '#ffc3b0', '#fff6ea'],
  honey: ['#e9b25c', '#ffd27a', '#fff6ea', '#ffe2a6', '#fff6ea'],
  sky: ['#6fb7d1', '#8fcbe0', '#f4fbff', '#b5deed', '#f4fbff'],
  lilac: ['#9b86cc', '#b5a1e0', '#fbf6ff', '#cdbcec', '#fbf6ff'],
  leaf: ['#6fae74', '#8fcb86', '#f7fff0', '#b4e0a0', '#f7fff0'],
  candy: ['#f58bb0', '#ffc2d2', '#ffe9a6', '#b8ead6', '#cfe0fb'],
  frost: ['#c9473a', '#fff6ea', '#9ec3e6', '#fff6ea', '#dfeefa'],
  tatami: ['#4f6e5c', '#d8d08c', '#cfc683', '#d8d08c', '#cfc683'],
} as const satisfies Record<string, readonly string[]>;
export type RugId = keyof typeof RUGS;
export const RUG_PRICE = 9;
/** Rugs that are not round. */
export const MATS: Partial<Record<RugId, true>> = { tatami: true };
export const DEFAULT_RUG: Record<RoomId, RugId> = { living: 'coral', kitchen: 'honey', bath: 'sky', bedroom: 'lilac', balcony: 'leaf' };

/** Floors: the kind, its hue, saturation and how much lighter than usual. */
export const FLOORS = {
  oak: ['planks', 29, 62], walnut: ['planks', 24, 44], mint: ['checks', 160, 34], rose: ['checks', 348, 78, 8], tiles: ['tiles', 200, 46], lilac: ['tiles', 268, 48],
} as const satisfies Record<string, readonly ['planks' | 'checks' | 'tiles', number, number, number?]>;
export type FloorId = keyof typeof FLOORS;
export const FLOOR_PRICE = 10;
export const DEFAULT_FLOOR: Record<InnerRoom, FloorId> = { living: 'oak', kitchen: 'mint', bath: 'tiles', bedroom: 'walnut' };

/** A treat lasts for one evening and can be bought again. */
export const PARTY = { balloons: 8, fireflies: 10, stars: 12 } as const;
export type PartyId = keyof typeof PARTY;

export function party(life: Life, id: PartyId): boolean {
  if (life.buttons < PARTY[id]) return false;
  life.buttons -= PARTY[id];
  return true;
}

/** Buys it unless it is there already, and puts it up. `piece` is the thing, `slot` the place it takes, `kind` the places it fits, when there are more. */
export function furnish(life: Life, slot: string, piece: string, price: number, kind = slot): boolean {
  const key = `${kind}:${piece}`;
  if (price > 0 && !life.owned.includes(key)) {
    if (life.buttons < price) return false;
    life.buttons -= price;
    life.owned.push(key);
  }
  life.decor[slot] = piece;
  // The cat rug lies where the round one would.
  if (slot === 'rug-bedroom') delete life.decor['rug-cat'];
  return true;
}

export const owns = (life: Life, slot: string, piece: string): boolean => life.owned.includes(`${slot}:${piece}`);
