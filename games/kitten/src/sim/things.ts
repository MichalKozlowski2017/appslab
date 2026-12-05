import { clamp } from '@appslab/core';
import { PITCH, TABLE } from './home.ts';

/** What the kitten brings in the morning, in this order. */
export const GIFTS = ['sock', 'duck', 'hat', 'bell', 'key', 'yarn', 'glasses', 'mitten', 'shell', 'teddy', 'pinecone', 'spoon'] as const;
export type GiftId = (typeof GIFTS)[number];
/** The mug stands on the table; the snow globe comes with the winter pack. */
export type ThingId = GiftId | 'mug' | 'globe';
/** What goes into the basket: everything but the mug. */
export type Keepsake = Exclude<ThingId, 'mug'>;

/** Where a thing is. Only things on the floor fall and roll, the others follow whoever holds them. */
export type Place = 'floor' | 'mouth' | 'hand' | 'head' | 'basket' | 'table';

interface Feel {
  /** Half of its height: the distance between its centre and the floor when it lies still. */
  size: number;
  bounce: number;
  /** Speed lost on the floor, per second. */
  drag: number;
}

export const FEEL: Record<ThingId, Feel> = {
  sock: { size: 0.045, bounce: 0.1, drag: 5 },
  duck: { size: 0.085, bounce: 0.45, drag: 2.5 },
  hat: { size: 0.07, bounce: 0.15, drag: 5 },
  bell: { size: 0.075, bounce: 0.55, drag: 0.9 },
  key: { size: 0.03, bounce: 0.3, drag: 3 },
  yarn: { size: 0.08, bounce: 0.3, drag: 1.2 },
  glasses: { size: 0.045, bounce: 0.2, drag: 4 },
  mitten: { size: 0.04, bounce: 0.1, drag: 5 },
  shell: { size: 0.045, bounce: 0.35, drag: 3 },
  teddy: { size: 0.1, bounce: 0.25, drag: 4 },
  pinecone: { size: 0.065, bounce: 0.35, drag: 2.2 },
  spoon: { size: 0.02, bounce: 0.3, drag: 3 },
  mug: { size: 0.063, bounce: 0.35, drag: 2 },
  globe: { size: 0.105, bounce: 0.3, drag: 1.4 },
};

export interface Thing {
  readonly id: ThingId;
  place: Place;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export const MUG_HOME = { x: TABLE.x - 0.1, y: TABLE.top + 0.08, z: TABLE.z + 0.13 };

/** Thrown things stay where the player can see and reach them. */
const YARD = { x: 0.52, back: -0.5, front: 0.55 };
const GRAVITY = 7;

/** Where gifts lie when the game starts. */
const LIE = [[0.48, 0.2], [-0.5, -0.05], [0.45, -0.4], [-0.42, -0.45], [0.5, -0.1]] as const;

export function createThing(id: ThingId, place: Place = 'floor'): Thing {
  const i = (GIFTS as readonly string[]).indexOf(id);
  const spot = id === 'mug' ? MUG_HOME : { x: LIE[i % LIE.length]?.[0] ?? -0.3, y: FEEL[id].size, z: LIE[i % LIE.length]?.[1] ?? 0.3 };
  return { id, place, ...spot, vx: 0, vy: 0, vz: 0 };
}

/** Moves a thing that nobody holds. Returns how hard it hit the floor, 0 when it did not. */
export function fall(thing: Thing, dt: number): number {
  if (thing.place !== 'floor') return 0;
  const { size, bounce, drag } = FEEL[thing.id];
  let hit = 0;
  thing.vy -= GRAVITY * dt;
  thing.x += thing.vx * dt;
  thing.y += thing.vy * dt;
  thing.z += thing.vz * dt;
  if (thing.y <= size) {
    thing.y = size;
    if (thing.vy < -0.5) hit = -thing.vy;
    thing.vy = thing.vy < -0.7 ? -thing.vy * bounce : 0;
    const keep = Math.exp(-drag * dt);
    thing.vx *= keep;
    thing.vz *= keep;
  }
  // Things stay in the room they are in.
  const middle = Math.round(thing.x / PITCH) * PITCH;
  const off = thing.x - middle;
  if (Math.abs(off) > YARD.x) thing.vx = -Math.sign(off) * Math.abs(thing.vx) * 0.5;
  if (thing.z > YARD.front) thing.vz = -Math.abs(thing.vz) * 0.5;
  // A mug that falls off the table starts behind the yard and rolls in by itself.
  if (thing.z < YARD.back) thing.vz = Math.max(thing.vz, 0.45);
  thing.x = clamp(thing.x, middle - YARD.x, middle + YARD.x);
  thing.z = Math.min(thing.z, YARD.front);
  return hit;
}

/** The kitten's body pushes small things aside instead of walking through them. */
export function nudge(thing: Thing, x: number, z: number): void {
  if (thing.place !== 'floor' || thing.y > 0.3) return;
  const dx = thing.x - x;
  const dz = thing.z - z;
  const gap = Math.hypot(dx, dz) || 0.01;
  const room = 0.3 - gap;
  if (room <= 0) return;
  thing.x += (dx / gap) * room;
  thing.z += (dz / gap) * room;
  thing.vx += (dx / gap) * room * 3;
  thing.vz += (dz / gap) * room * 3;
}
