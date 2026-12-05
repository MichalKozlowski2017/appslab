import { clamp, haptics } from '@appslab/core';
import { Plane, Vector3 } from 'three';
import { type Garden, POTS } from '../garden.ts';
import type { Puff } from '../effects.ts';
import type { Gauge } from '../hud.ts';
import type { GuideId } from '../guides.ts';
import { tx } from '../locales/index.ts';
import { level, pick, type PlantId, PLANTS, type Pot, ripe, ripening, sow, water } from '../sim/garden.ts';
import { roomAt, roomX } from '../sim/home.ts';
import { count } from '../sim/stickers.ts';
import type { Pointer } from '../stage.ts';
import { PURR_EVERY, type Tool, type World } from './tool.ts';

/** A finger this far from the middle of a pot means that pot. */
const REACH = 0.28;
/** A shorter touch asks how the plant is, a longer one waters it. */
const TAP = 0.25;
/** Seconds of pouring into a full pot until it runs over. */
const BRIM = 0.8;
const TICK = 0.07;
/** What flies out of a plant that is picked. */
const BURST: Record<PlantId, Puff> = {
  grass: { color: '#93d47e' }, catnip: { color: '#b79af0' }, sunflower: { color: '#ffc23d' }, thyme: { color: '#ff9ec4' }, rose: { color: '#ff8fa9', gravity: 0.5, lasts: 2 },
  dandelion: { color: '#fff0b8', count: 45, size: 0.024, up: 0.5, gravity: -0.15, lasts: 3 }, buttonbush: { color: '#ffcb5c' }, balloonia: { color: '#76bff0' }, starflower: { color: '#ffe08a', gravity: 0.4, lasts: 1.8 },
  maple: { color: '#e0532f', gravity: 0.5, lasts: 2 }, iris: { color: '#9a7ce0', gravity: 0.5, lasts: 2 }, bamboo: { color: '#86c46a', gravity: 0.5, lasts: 2 },
};
/** The game a plant starts. */
const STARTS: Partial<Record<PlantId, GuideId>> = { balloonia: 'balloons', starflower: 'stars' };
/** Nothing without the kitten: they wait until it can join in. */
const TOGETHER: ReadonlySet<PlantId> = new Set(['rose', 'maple', 'iris', 'bamboo', 'dandelion', 'balloonia', 'starflower']);

export interface GardenActions {
  /** `news` is how the plant in the pot is, '' when there is none. */
  seeds(pot: Pot, news: string, choose: (plant: PlantId) => void): void;
  /** Why the kitten cannot join in now, if so. */
  absence(): keyof typeof tx.garden.waits | null;
  /** The plant is picked: what it starts in the flat. */
  blossom(plant: PlantId): void;
  /** Goes on when the instruction has been read. */
  introduce(guide: GuideId, then: () => void): void;
}

/** The pots from close by: every plant gets its own water, from a can that follows the finger. */
export class Gardening implements Tool {
  readonly guide = 'garden';
  done = false;
  readonly alone = true;
  readonly shot = { x: roomX('balcony') - 0.55, y: 0.62, z: -0.9, width: 1.95, tilt: 0.44 };
  readonly aside = { x: roomX('balcony') - 0.5, z: 0.3 };
  readonly gaze = new Vector3();
  private readonly world: World;
  private readonly garden: Garden;
  private readonly actions: GardenActions;
  private readonly front: Plane;
  /** The pot under the finger. */
  private under: number | null = null;
  private start: number | null = null;
  private held = 0;
  private slid = false;
  private poured = false;
  private full = 0;
  /** The pot under the finger has had enough. */
  private enough = false;
  private tick = 0;
  private buzz = 0;
  private news = { text: '', left: 0 };

  constructor(world: World, garden: Garden, actions: GardenActions) {
    this.world = world;
    this.garden = garden;
    this.actions = actions;
    this.front = new Plane(new Vector3(0, 0, 1), -garden.pot(0).z - 0.1);
  }

  get hint(): string {
    if (this.news.left > 0) return this.news.text;
    const pots = this.world.life.garden;
    return pots.some(ripe) ? tx.garden.pick : pots.some((p) => p.plant && level(p) < 0.9) ? tx.garden.pour : pots.some((p) => !p.plant) ? tx.garden.sow : tx.garden.fine;
  }

  private tell(text: string): void {
    this.news = { text, left: 4 };
  }

  private find({ ndc }: Pointer): number | null {
    const { raycaster, camera } = this.world.stage;
    raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(this.front, spot) || spot.y < 0.25 || spot.y > 1.9) return null;
    const at = POTS.findIndex((_, i) => Math.abs(this.garden.pot(i).x - spot.x) < REACH);
    return at < 0 ? null : at;
  }

  point(kind: 'down' | 'move' | 'up', pointer: Pointer): void {
    if (kind === 'up') {
      const { start, slid } = this;
      this.under = this.start = null;
      if (start === null || slid) return;
      const { plant, grown } = this.world.life.garden[start]!;
      // Let go before any water came out.
      if (!this.poured || !plant || grown >= 1) this.tap(start);
      return;
    }
    const at = this.find(pointer);
    if (kind === 'down') {
      this.start = at;
      this.held = 0;
      this.slid = this.poured = false;
    } else if (at !== this.start) this.slid = true;
    if (at !== this.under) {
      this.full = 0;
      this.enough = at !== null && level(this.world.life.garden[at]!) > 0.97;
    }
    this.under = at;
  }

  /** A ripe plant is picked. Any other pot shows what can grow there. */
  private tap(at: number): void {
    const { garden } = this;
    const { life, voice } = this.world;
    const pot = life.garden[at]!;
    if (ripe(pot)) return this.harvest(at);
    if (pot.plant) garden.nudge(at);
    voice.pop();
    haptics.tap();
    this.actions.seeds(pot, this.state(pot), (plant) => {
      // It may have ripened meanwhile.
      if (pot.plant === plant || ripe(pot)) return;
      sow(pot, plant);
      garden.sync(life.garden);
      this.tell(tx.garden.sown(tx.plants[plant][0]));
      voice.thud();
      haptics.tap();
      this.world.save();
    });
  }

  /** The player came for this pot. A growing plant only says how it is: most likely it is here for water. */
  visit(at: number): void {
    const pot = this.world.life.garden[at]!;
    if (!pot.plant || ripe(pot)) return this.tap(at);
    this.garden.nudge(at);
    this.tell(this.state(pot));
  }

  private state(pot: Pot): string {
    if (!pot.plant) return '';
    const { hours, dries } = ripening(pot);
    // A full pot needs nothing now, even when the water will not last until the end.
    const next = !dries ? null : level(pot) < 0.9 ? 0 : pot.wet;
    return tx.garden.growing(tx.plants[pot.plant][0], hours, next);
  }

  private harvest(at: number): void {
    const { plant } = this.world.life.garden[at]!;
    const absence = TOGETHER.has(plant!) ? this.actions.absence() : null;
    if (absence) {
      this.garden.nudge(at);
      return this.tell(tx.garden.waits[absence]);
    }
    // First the instruction, so that the game does not go by while it is read.
    const game = STARTS[plant!];
    if (game) this.actions.introduce(game, () => this.gather(at));
    else this.gather(at);
  }

  private gather(at: number): void {
    const { life, voice, puffs, kitten, hearts, mind } = this.world;
    const from = this.garden.top(at);
    const plant = pick(life, life.garden[at]!)!;
    puffs.spawn(from, { count: 22, size: 0.022, up: 1.2, speed: 0.7, spread: 0.14, lasts: 1.1, ...BURST[plant] });
    this.garden.sync(life.garden);
    this.tell(tx.picked[plant]?.join(' ') ?? '');
    count(life, 'plant');
    this.world.save();
    voice.trill();
    haptics.success();
    // It may be at the vet.
    if (!kitten.group.visible) return;
    for (let i = 0; i < 3; i++) hearts.spawn(kitten.headPoint());
    if (plant === 'catnip') mind.revel();
    else kitten.bounce(0.8);
    // Last: it may put another game in the place of this one.
    this.actions.blossom(plant);
  }

  update(dt: number): null {
    const { garden } = this;
    const { life, voice } = this.world;
    const pots = life.garden;
    this.news.left -= dt;
    this.held += dt;
    const at = this.under;
    const pot = at === null ? null : pots[at]!;
    const thirsts = pot !== null && pot.plant !== null && !ripe(pot) && this.held > TAP;
    // Left alone, the can waits above the plant that needs it most.
    const driest = pots.map((p, i) => ({ i, need: p.plant && !ripe(p) ? 1 - level(p) : -1 })).sort((a, b) => b.need - a.need)[0]!;
    const over = at ?? (driest.need > 0.1 ? driest.i : 1);
    garden.can = { over, pours: thirsts };
    this.gaze.copy(garden.top(over));
    this.mark();
    if (!thirsts || !garden.flows || !pot.plant) return null;
    this.poured = true;
    water(pot, dt / PLANTS[pot.plant].takes);
    const now = level(pot);
    if ((this.tick -= dt) < 0) {
      this.tick = TICK;
      voice.trickle(now);
    }
    if ((this.buzz -= dt) < 0) {
      this.buzz = PURR_EVERY;
      haptics.tap();
    }
    if (now < 1) return null;
    if (!this.enough) this.fill(at!);
    else if ((this.full += dt) > BRIM) this.spill(at!);
    return null;
  }

  private fill(at: number): void {
    const { voice, puffs } = this.world;
    this.enough = true;
    this.garden.nudge(at);
    voice.jingle();
    haptics.success();
    for (const color of ['#a9dcf5', '#ffd76a']) puffs.spawn(this.garden.top(at), { color, count: 9, size: 0.02, up: 1.1, speed: 0.6, lasts: 0.9 });
    this.tell(tx.garden.full);
  }

  /** Too much: it drips on the paws of whoever sits below. */
  private spill(at: number): void {
    const { voice, kitten, mind, puffs } = this.world;
    this.full = -2.5;
    this.garden.spill(at);
    this.tell(tx.garden.over);
    voice.swish();
    haptics.hit();
    const here = kitten.group.visible && !mind.asleep && roomAt(mind.pos.x) === 'balcony';
    if (!here || !mind.perform('paw')) return;
    this.tell(tx.garden.spilled);
    kitten.meow();
    voice.meow(0.5);
    puffs.spawn(kitten.body.bones.pawFR.getWorldPosition(spot), { color: '#a9dcf5', count: 12, size: 0.018, up: 0.9, speed: 0.8, gravity: 3 });
  }

  /** A sign below each pot. */
  private mark(): void {
    const { hud, stage, life } = this.world;
    hud.setGauges(life.garden.map((pot, i): Gauge => {
      const { x, y, z } = this.garden.pot(i);
      spot.set(x, y - 0.17, z + 0.2).project(stage.camera);
      return {
        at: { x: ((spot.x + 1) / 2) * innerWidth, y: ((1 - spot.y) / 2) * innerHeight },
        sign: !pot.plant ? 'empty' : ripe(pot) ? 'ripe' : 'water', fill: clamp(level(pot), 0, 1),
      };
    }));
  }

  stop(): void {
    this.garden.can = null;
    this.world.hud.setGauges([]);
  }
}

const spot = new Vector3();
