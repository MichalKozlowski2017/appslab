import { haptics } from '@appslab/core';
import { tx } from './locales/index.ts';
import { type PropId, type RoomId, ROOMS, roomX, WALL_Z } from './sim/home.ts';
import { EFFORT, exercise } from './sim/life.ts';
import type { World } from './tools/tool.ts';

interface Hideout { prop: PropId; room: RoomId; x: number; y: number; z: number }

/** Only the ears stick out, if anything. */
const HIDEOUTS: readonly Hideout[] = [
  { prop: 'sofa', room: 'living', x: -0.95, y: 0.2, z: WALL_Z - 0.1 },
  { prop: 'carton', room: 'living', x: -1.14, y: -0.2, z: -0.76 },
  { prop: 'counter', room: 'kitchen', x: 0.5, y: 0.04, z: WALL_Z - 0.14 },
  { prop: 'food-bag', room: 'kitchen', x: 1.22, y: -0.16, z: -1.72 },
  { prop: 'bathtub', room: 'bath', x: -0.72, y: -0.02, z: WALL_Z - 0.06 },
  { prop: 'washer', room: 'bath', x: 0.5, y: 0.06, z: WALL_Z - 0.14 },
  { prop: 'wardrobe', room: 'bedroom', x: -1.08, y: 1.16, z: -1.82 },
  { prop: 'bed', room: 'bedroom', x: 0.9, y: -0.06, z: WALL_Z + 0.06 },
];
/** The same place, after a prank. */
const TORN: Partial<Record<PropId, PropId>> = { 'sofa-scratched': 'sofa', 'food-bag-torn': 'food-bag' };
const DARK_SECONDS = 1.7;
const HINT_EVERY = 8;

/** The lights go out, the kitten hides somewhere in the flat, and the player looks for it. */
export class HideAndSeek {
  private readonly world: World;
  private spot: Hideout | null = null;
  private last: Hideout | null = null;
  private dark = 0;
  private hintIn = 0;
  private looked = 0;

  constructor(world: World) {
    this.world = world;
  }

  get on(): boolean {
    return this.spot !== null;
  }

  /** Behind the furniture already. */
  get hidden(): boolean {
    return this.spot !== null && this.dark <= 0;
  }

  start(): void {
    const { stage, flat, hud, mind } = this.world;
    this.spot = this.last = stage.rng.pick(HIDEOUTS.filter((h) => h !== this.last && flat.get(h.prop).visible && !(h.prop === 'wardrobe' && mind.closed.has('wardrobe'))));
    this.dark = DARK_SECONDS;
    this.hintIn = HINT_EVERY;
    this.looked = 0;
    flat.lit = false;
    mind.drop();
    mind.food = 0;
    hud.say(...tx.hide.count, 3);
  }

  /** The player looks behind something, or sees the kitten itself. True when it is found. */
  look(prop: PropId | null, seen: boolean): boolean {
    const { spot, world } = this;
    if (!spot || this.dark > 0) return false;
    if (prop) prop = TORN[prop] ?? prop;
    if (seen || prop === spot.prop) {
      if (prop) world.flat.shake(prop);
      this.end(true);
      return true;
    }
    if (!prop || !HIDEOUTS.some((h) => h.prop === prop)) return false;
    world.flat.shake(prop);
    haptics.hit();
    world.voice.thud();
    world.hud.say(tx.hide.wrong(++this.looked), this.where, 2.5);
    return false;
  }

  end(found: boolean): void {
    const { spot, world } = this;
    if (!spot) return;
    const { mind, kitten, hearts, voice, hud, life, flat } = world;
    const { hidden } = this;
    this.spot = null;
    world.hiding = false;
    flat.lit = true;
    hud.setOn('lamp', false);
    hud.setSearch(null);
    if (hidden) mind.reveal(roomX(spot.room) + Math.max(-0.5, Math.min(0.5, spot.x)), -0.2);
    if (!found) return;
    exercise(life, EFFORT.hide);
    life.love = Math.min(1, life.love + 0.05);
    for (let i = 0; i < 5; i++) hearts.spawn(kitten.headPoint());
    voice.meow();
    kitten.meow();
    haptics.success();
    hud.say(...tx.hide.found, 3);
  }

  /** Call after the mind: while it hides, the kitten stays where it is. */
  update(dt: number): void {
    const { spot, world } = this;
    if (!spot) return;
    const { mind, flat, voice, hud } = world;
    if (this.dark > 0) {
      this.dark -= dt;
      if (this.dark > 0) return;
      flat.lit = true;
      hud.say(...tx.hide.seek, 4);
      hud.setSearch(tx.hide.task(world.name));
    }
    world.hiding = true;
    mind.hide(roomX(spot.room) + spot.x, spot.y, spot.z);
    this.hintIn -= dt;
    if (this.hintIn > 0) return;
    this.hintIn = HINT_EVERY;
    voice.meow(0.6);
    flat.shake(spot.prop);
    if (hud.viewed !== spot.room) hud.say(tx.hide.meow, this.where, 2.5);
  }

  /** Where the meowing comes from. */
  private get where(): string {
    const way = ROOMS.indexOf(this.spot!.room) - ROOMS.indexOf(this.world.hud.viewed);
    return tx.hide.where[way < 0 ? 'left' : way > 0 ? 'right' : 'here'];
  }
}
