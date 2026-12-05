import type { Activity } from './mind.ts';
import type { Spot } from './walker.ts';

/** The flat, from left to right. The living room is the origin of the world. */
export const ROOMS = ['bath', 'kitchen', 'living', 'bedroom', 'balcony'] as const;
export type RoomId = (typeof ROOMS)[number];
/** Rooms with wallpaper and a ceiling. */
export type InnerRoom = Exclude<RoomId, 'balcony'>;
/** Distance between the middles of neighbouring rooms. */
export const PITCH = 3.4;
export const roomX = (room: RoomId): number => (ROOMS.indexOf(room) - 2) * PITCH;
export const roomAt = (x: number): RoomId => ROOMS[Math.min(ROOMS.length - 1, Math.max(0, Math.round(x / PITCH) + 2))]!;
export const WALL_Z = -1.9;
/** The low table in the living room, where the kitten must not be. */
export const TABLE = { x: 0.99, z: -0.98, width: 0.78, depth: 0.48, top: 0.3 };

export type PropId =
  | 'sofa' | 'plant' | 'plant-dug' | 'aquarium' | 'sofa-scratched' | 'cat-tree' | 'carton' | 'bookshelf' | 'lamp'
  | 'bowl-water' | 'counter' | 'fridge' | 'food-bag' | 'food-bag-torn' | 'wall-shelf'
  | 'litter-box' | 'washer' | 'bathtub' | 'paper-holder' | 'cabinet' | 'laundry-basket'
  | 'wall-clock' | 'cat-shelf' | 'herb-rack' | 'hanging-pot' | 'moon-mobile' | 'rug-cat' | 'garland' | 'feeder' | 'window-seat' | 'pendant' | 'bubbles' | 'mirror' | 'lampion' | 'book-nook'
  | 'bed' | 'pet-bed' | 'tunnel' | 'wardrobe' | 'nightstand' | 'robot' | 'armchair'
  | 'railing' | 'awning' | 'plant-bench' | 'pot-coral' | 'pot-mint' | 'pot-honey' | 'watering-can' | 'hammock';

export interface Placed { id: PropId; room: RoomId; x: number; y: number; z: number; turn: number; size: [number, number, number] }

const prop = (id: PropId, room: RoomId, x: number, z: number, size: [number, number, number], y = 0, turn = 0): Placed => ({ id, room, x, y, z, turn, size });

/** Positions are relative to the middle of the room. Sizes match the models in public/models/home. */
export const PROPS: readonly Placed[] = [
  prop('sofa', 'living', -0.62, -1.46, [1.5, 0.85, 0.72]),
  prop('sofa-scratched', 'living', -0.62, -1.46, [1.5, 0.85, 0.72]),
  prop('cat-tree', 'living', 1.15, -1.5, [0.95, 2.1, 0.62]),
  prop('carton', 'living', -1.16, -0.62, [0.78, 0.42, 0.62], 0, 0.25),
  prop('plant', 'living', -1.42, -1.02, [0.89, 1.15, 0.9]),
  prop('plant-dug', 'living', -1.42, -1.02, [0.94, 1.15, 1.37]),
  prop('lamp', 'living', 0.36, -1.66, [0.44, 1.2, 0.43]),
  prop('aquarium', 'living', 1.36, -0.42, [0.6, 0.75, 0.6]),
  prop('garland', 'living', 0, WALL_Z + 0.26, [3.3, 0.44, 0.06], 2.62),
  prop('lampion', 'living', -0.36, -0.95, [0.62, 1.49, 0.62], 2.5),
  prop('book-nook', 'living', 1.1, WALL_Z + 0.02, [0.86, 0.5, 0.23], 2.45),
  prop('fridge', 'kitchen', -1.18, -1.55, [0.8, 1.8, 0.6]),
  prop('counter', 'kitchen', 0.12, -1.56, [1.7, 0.8, 0.6]),
  prop('wall-shelf', 'kitchen', 0.42, WALL_Z + 0.02, [1, 0.5, 0.22], 1.55),
  prop('wall-clock', 'kitchen', -0.46, WALL_Z + 0.01, [0.45, 0.6, 0.1], 1.74),
  prop('pendant', 'kitchen', 0.1, -1.2, [0.58, 1.5, 0.58], 2.5),
  prop('herb-rack', 'kitchen', 0.98, WALL_Z + 0.02, [0.95, 0.49, 0.19], 2.5),
  prop('bowl-water', 'kitchen', 0.42, 0.62, [0.34, 0.11, 0.34], 0.02),
  prop('feeder', 'kitchen', -0.6, 0.6, [0.37, 0.5, 0.29], 0.02),
  prop('food-bag', 'kitchen', 1.24, -1.45, [0.42, 0.6, 0.26]),
  prop('food-bag-torn', 'kitchen', 1.2, -1.3, [0.6, 0.3, 0.5]),
  prop('bathtub', 'bath', -0.72, -1.42, [1.5, 0.55, 0.75]),
  prop('washer', 'bath', 0.5, -1.55, [0.75, 0.85, 0.62]),
  prop('cabinet', 'bath', 0.5, WALL_Z + 0.02, [0.6, 0.6, 0.2], 1.75),
  prop('paper-holder', 'bath', 0.98, WALL_Z + 0.02, [0.3, 0.3, 0.2], 1.15),
  prop('mirror', 'bath', -0.5, WALL_Z + 0.01, [0.66, 0.8, 0.2], 1.38),
  prop('cat-shelf', 'bath', -0.42, WALL_Z + 0.02, [0.72, 0.3, 0.36], 1.3),
  prop('laundry-basket', 'bath', 1.4, -1.58, [0.49, 0.49, 0.47]),
  prop('bubbles', 'bath', -0.02, -1.2, [0.62, 1.6, 0.3], 2.4),
  prop('hanging-pot', 'bath', 0.98, -1.4, [0.53, 2.53, 0.51], 2.08),
  prop('litter-box', 'bath', 1.06, -0.82, [0.9, 0.26, 0.62]),
  prop('wardrobe', 'bedroom', -1.08, -1.58, [1.1, 1.9, 0.55]),
  prop('moon-mobile', 'bedroom', -0.72, -1.2, [0.74, 2.4, 0.7], 2.14),
  prop('bed', 'bedroom', 0.42, -1.34, [1.75, 0.85, 1.05]),
  prop('nightstand', 'bedroom', 1.56, -1.62, [0.5, 0.75, 0.42]),
  prop('window-seat', 'bedroom', 0.72, WALL_Z + 0.02, [0.8, 0.71, 0.66], 1.24),
  prop('pet-bed', 'bedroom', -1.0, -0.52, [0.88, 0.37, 0.87]),
  prop('tunnel', 'bedroom', 0.42, -0.6, [1, 0.45, 0.45], 0, 0.45),
  prop('rug-cat', 'bedroom', 0.05, 0.1, [1.47, 0.02, 1.18], 0.03),
  prop('robot', 'bedroom', 1.1, -0.45, [0.56, 0.13, 0.56]),
  prop('railing', 'balcony', 0, WALL_Z + 0.1, [3.26, 1.02, 0.31]),
  prop('awning', 'balcony', 0, WALL_Z + 0.5, [3.28, 0.61, 0.82], 2.5),
  prop('plant-bench', 'balcony', -0.5, -1.42, [1.62, 0.6, 0.38]),
  prop('pot-coral', 'balcony', -1.04, -1.42, [0.36, 0.23, 0.36], 0.595),
  prop('pot-mint', 'balcony', -0.5, -1.42, [0.36, 0.23, 0.36], 0.595),
  prop('pot-honey', 'balcony', 0.04, -1.42, [0.36, 0.23, 0.36], 0.595),
  prop('watering-can', 'balcony', 0.62, -1.5, [0.51, 0.27, 0.36]),
  prop('hammock', 'balcony', 1.06, -0.95, [0.99, 0.59, 0.56], 0, -0.25),
];

export type StationId =
  | 'aquarium' | 'tunnel' | 'piano' | 'cat-shelf' | 'window-seat'
  | 'sofa' | 'tree-low' | 'tree-mid' | 'tree-top' | 'post' | 'carton' | 'sofa-side' | 'table'
  | 'water' | 'counter' | 'tap' | 'fridge' | 'bag'
  | 'litter' | 'washer' | 'washer-top' | 'paper' | 'tub'
  | 'bed' | 'wardrobe' | 'cat-bed' | 'robot'
  | 'view' | 'hammock' | 'fireplace';

/** Something in the flat the kitten uses by itself. */
export interface Station {
  id: StationId;
  room: RoomId;
  /** Where it sits, relative to the room, and where it jumps up from. */
  x: number;
  y: number;
  z: number;
  foot: Spot;
  heading: number;
  acts: readonly Activity[];
  seconds: number;
  why: 'nap' | 'fun' | 'naughty' | 'drink' | 'toilet' | 'bath';
  /** It gets there over another station. */
  via?: StationId;
  /** Furniture that has to be bought first. */
  needs?: string;
  /** Furniture that hides it. */
  behind?: string;
  /** A fat kitten gets stuck in it. */
  tight?: boolean;
}

const back = Math.PI * 0.94;
const station = (id: StationId, room: RoomId, why: Station['why'], at: [number, number, number], foot: [number, number], heading: number, acts: readonly Activity[], seconds: number, extra: Partial<Station> = {}): Station =>
  ({ id, room, why, x: at[0], y: at[1], z: at[2], foot: { x: foot[0], z: foot[1] }, heading, acts, seconds, ...extra });

export const STATIONS: readonly Station[] = [
  station('sofa', 'living', 'nap', [-0.6, 0.4, -1.3], [-0.4, -0.62], 0.2, ['knead', 'loaf', 'sleep'], 14),
  station('sofa-side', 'living', 'naughty', [0.4, 0, -1.16], [0.4, -1.16], -1.75, ['scratch'], 5),
  station('tree-low', 'living', 'fun', [0.9, 0.55, -1.48], [0.3, -0.62], 0.1, ['sit', 'loaf'], 6),
  station('tree-mid', 'living', 'fun', [1.37, 1.1, -1.48], [0.3, -0.62], -0.4, ['sit', 'lick'], 6, { via: 'tree-low' }),
  station('tree-top', 'living', 'nap', [1.0, 1.7, -1.48], [0.3, -0.62], 0, ['sit', 'loaf', 'sleep'], 14, { via: 'tree-mid' }),
  station('post', 'living', 'fun', [0.38, 0, -1.2], [0.38, -1.2], 1.95, ['scratch'], 4.5),
  station('carton', 'living', 'fun', [-1.14, 0.04, -0.76], [-0.5, -0.32], 0.35, ['loaf', 'sit'], 10, { tight: true }),
  station('table', 'living', 'fun', [TABLE.x + 0.15, TABLE.top, TABLE.z], [0.5, -0.35], 0, ['sit', 'lick'], 5),
  station('aquarium', 'living', 'fun', [0.92, 0, -0.42], [0.92, -0.4], 1.5, ['watch'], 9, { needs: 'aquarium' }),
  station('piano', 'living', 'fun', [1.2, 0.43, -0.42], [0.75, -0.25], -0.9, ['knead'], 9, { needs: 'piano' }),
  // On the little rug in front of the stove, its face to the player.
  station('fireplace', 'living', 'nap', [1.14, 0.01, -0.16], [1.0, -0.05], 0.35, ['loaf', 'sleep'], 18, { needs: 'fireplace' }),
  station('water', 'kitchen', 'drink', [0.42, 0, 0.06], [0.42, 0.06], 0, ['drink'], 4.5),
  station('counter', 'kitchen', 'naughty', [-0.36, 0.8, -1.5], [-0.3, -0.75], 0, ['sit', 'lick'], 7),
  station('tap', 'kitchen', 'drink', [0.2, 0.8, -1.5], [0.1, -0.75], 1.3, ['drink'], 5),
  station('fridge', 'kitchen', 'nap', [-1.16, 1.8, -1.5], [-0.3, -0.75], 0.25, ['loaf', 'sleep'], 14, { via: 'counter' }),
  station('bag', 'kitchen', 'naughty', [1.0, 0, -0.98], [1.0, -0.95], 2.6, ['scratch'], 4),
  station('litter', 'bath', 'toilet', [1.06, 0.12, -0.86], [0.5, -0.35], 0.5, ['dig', 'squat', 'dig'], 7),
  station('washer', 'bath', 'fun', [0.46, 0, -0.78], [0.46, -0.74], back, ['watch'], 8),
  station('washer-top', 'bath', 'nap', [0.5, 0.85, -1.5], [0.3, -0.7], 0, ['loaf', 'sleep'], 14),
  station('paper', 'bath', 'naughty', [0.7, 0.85, -1.52], [0.3, -0.7], 2.8, ['scratch'], 4, { via: 'washer-top' }),
  station('cat-shelf', 'bath', 'nap', [-0.42, 1.35, -1.68], [0.3, -0.7], 0.1, ['loaf', 'sleep'], 14, { via: 'washer-top', needs: 'cat-shelf' }),
  station('tub', 'bath', 'bath', [-0.72, 0.17, -1.5], [-0.4, -0.62], 0.1, ['sit'], 30),
  station('bed', 'bedroom', 'nap', [0.3, 0.47, -1.15], [-0.36, -0.42], 0.1, ['knead', 'loaf', 'sleep'], 16),
  station('window-seat', 'bedroom', 'fun', [0.72, 1.3, -1.4], [-0.36, -0.42], 2.75, ['watch', 'loaf'], 18, { via: 'bed', needs: 'window-seat' }),
  station('wardrobe', 'bedroom', 'fun', [-1.06, 0.12, -1.42], [-0.7, -0.6], 0.2, ['sit', 'loaf'], 9, { tight: true, behind: 'mushroom-house' }),
  station('tunnel', 'bedroom', 'fun', [-0.04, 0.02, -0.38], [-0.3, 0.02], -1.1, ['loaf'], 8, { needs: 'tunnel', tight: true }),
  station('robot', 'bedroom', 'fun', [1.1, 0.13, -0.45], [0.75, -0.1], 0, ['sit'], 14),
  station('cat-bed', 'bedroom', 'nap', [-1.0, 0.12, -0.36], [-0.45, -0.1], 0.15, ['loaf', 'sleep'], 18),
  station('view', 'balcony', 'fun', [0.36, 0, -0.85], [0.36, -0.82], back, ['watch'], 9),
  station('hammock', 'balcony', 'nap', [1.06, 0.31, -0.95], [0.5, -0.45], 0.1, ['loaf', 'sleep'], 18, { needs: 'hammock' }),
];

export const stationOf = (id: StationId): Station => STATIONS.find((s) => s.id === id)!;

/** The bowl stands at the front, so the kitten eats facing the player. */
export const FOOD_BOWL: Spot = { x: roomX('kitchen') - 0.22, z: 0.64 };
