import { clamp, damp, haptics, Spring } from '@appslab/core';
import { Box3, Group, Plane, Quaternion, Vector3 } from 'three';
import { discard } from '../discard.ts';
import type { Flat } from '../flat.ts';
import { tx } from '../locales/index.ts';
import { buildBall } from '../models.ts';
import { type Block, type Hit, RubberBall } from '../sim/ball.ts';
import { PITCH, PROPS, type PropId, TABLE, WALL_Z } from '../sim/home.ts';
import { type Mess, wreck } from '../sim/life.ts';
import type { ToySense } from '../sim/mind.ts';
import { MUG_HOME, type Thing } from '../sim/things.ts';
import type { Pointer } from '../stage.ts';
import { CEILING_Y, contact } from '../surfaces.ts';
import { crash } from './crash.ts';
import type { Shot, Tool, World } from './tool.ts';

type Solid = PropId | 'table';

const SIZE = 0.12;
/** The finger holds it here, in front of everything. */
const HAND_Z = 0.5;
const AIR = new Plane(new Vector3(0, 0, 1), -HAND_Z);
/** A finger this far from the ball still picks it up, in metres on the plane of the hand. */
const REACH = 0.5;
/** Above this speed the ball does things to what it hits. */
const HARD = 2.2;
/** The kitten keeps it that long, and then it is the player's turn. */
const KEEPS = 0.8;
/** It kicks the ball away that many times after a throw, and then it wants to have it. */
const CLUMSY = 2;
/** After so many seconds every bounce takes some of its strength away. */
const LIVELY = 2.5;
/** It leaps where the ball will be, in seconds from now. */
const LEAD = 0.3;
/** It does not take it out of the player's hand. */
const OUT_OF_REACH = 1.2;
/** What hangs on a cord, without the cord. */
const LANTERN = 0.44;

/** Everything in the living room that a ball cannot fly through. */
function solids(flat: Flat): Block<Solid>[] {
  const blocks: Block<Solid>[] = [];
  for (const { id, room } of PROPS) {
    const { model, box: { min, max } } = flat.where(id);
    if (room !== 'living' || !model.visible || id === 'garland') continue;
    if (id === 'sofa' || id === 'sofa-scratched') {
      blocks.push({ id, low: [min.x, 0, min.z], high: [max.x, 0.42, max.z], bounce: 1.15 }, { id, low: [min.x, 0, min.z], high: [max.x, 0.8, min.z + 0.28] });
    } else blocks.push({ id, low: [min.x, min.y, min.z], high: [max.x, id === 'lampion' ? min.y + LANTERN : max.y, max.z] });
  }
  const { x, z, width, depth, top } = TABLE;
  return [...blocks, { id: 'table', low: [x - width / 2, 0, z - depth / 2], high: [x + width / 2, top, z + depth / 2] }];
}

/** A rubber ball in a furnished room, and a kitten that cannot brake. */
export class BallGame implements Tool {
  readonly guide = 'ball';
  readonly vigour = 0.55;
  readonly hint = tx.hints.ball;
  done = false;
  readonly shot: Shot;
  private readonly world: World;
  private readonly broke: (mess: Mess) => void;
  private readonly mug: Thing;
  private readonly ball: RubberBall<Solid>;
  private readonly model = new Group();
  private readonly skin = buildBall(SIZE);
  private readonly shade = contact(new Box3(new Vector3(-SIZE, 0, -SIZE), new Vector3(SIZE, 0, SIZE)));
  private readonly squash = new Spring(0, 320, 12);
  private readonly hand = new Vector3();
  private readonly flick = new Vector3();
  private held = false;
  private heldFor = 0;
  private kept = 0;
  private kickIn = 0;
  private kicks = 0;
  private loose = 0;

  /** `broke`: this time something really came down. */
  constructor(world: World, mug: Thing, broke: (mess: Mess) => void) {
    this.world = world;
    this.mug = mug;
    this.broke = broke;
    const { base } = world.mind;
    this.shot = { x: base + 0.06, y: 1.2, z: -0.5, width: 2.75, tilt: 0.14 };
    this.ball = new RubberBall(SIZE, { low: [base - PITCH / 2 + 0.28, 0, WALL_Z], high: [base + PITCH / 2 - 0.28, CEILING_Y, 0.68] }, solids(world.flat));
    Object.assign(this.ball, { x: base + 0.35, y: 0.9, z: 0.4 });
    this.model.add(this.skin);
    world.stage.scene.add(this.model, this.shade);
  }

  point(kind: 'down' | 'move' | 'up', { ndc }: Pointer): void {
    const { raycaster, camera } = this.world.stage;
    raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(AIR, spot)) return;
    const { ball, world, hand } = this;
    if (kind === 'down') {
      // On the screen, wherever in the room it is.
      const far = raycaster.ray.distanceToPoint(reused.set(ball.x, ball.y, ball.z));
      if (far > REACH) return;
      this.held = true;
      this.heldFor = this.kept = 0;
      world.mind.holding = false;
      this.flick.set(0, 0, 0);
      this.squash.kick(-3);
      world.voice.pop();
      haptics.tap();
    }
    if (!this.held) return;
    hand.set(clamp(spot.x, world.mind.base - 1, world.mind.base + 1), clamp(spot.y, SIZE, 2.4), HAND_Z);
    if (kind === 'up') this.toss();
  }

  update(dt: number): ToySense | null {
    const { ball, world: { mind }, hand } = this;
    const before = reused.set(ball.x, ball.y, ball.z);
    this.kickIn -= dt;
    if (this.held) {
      this.heldFor += dt;
      for (const key of ['x', 'y', 'z'] as const) ball[key] = damp(ball[key], hand[key], 26, dt);
      this.flick.lerp(spot.set(ball.x, ball.y, ball.z).sub(before).divideScalar(Math.max(dt, 1e-3)), 1 - Math.exp(-18 * dt));
    } else if (mind.holding) {
      for (const [key, to] of [['x', mind.pos.x], ['y', SIZE], ['z', mind.pos.z + 0.5]] as const) ball[key] = damp(ball[key], to, 20, dt);
      this.kept += dt;
      if (this.kept > KEEPS) this.back();
    } else {
      this.kept = 0;
      this.loose += dt;
      for (const hit of ball.update(dt)) this.bump(hit);
      this.meet();
    }
    this.show(dt, before);
    const { y, vx, vz } = ball;
    const lead = this.held || mind.holding ? 0 : LEAD;
    const x = ball.x + vx * lead;
    const z = ball.z + vz * lead;
    const speed = this.held ? 2 : Math.hypot(vx, vz) + (y > 0.4 ? 1.5 : 0);
    return { x: clamp(x, mind.base - 0.9, mind.base + 0.9), y: this.held ? OUT_OF_REACH : y, z, speed, floor: true, pace: 2.2, slip: true, look: ball };
  }

  stop(): void {
    discard(this.model);
    discard(this.shade);
    if (this.mug.place === 'floor') Object.assign(this.mug, { ...MUG_HOME, place: 'table' });
  }

  private toss(): void {
    const { ball, flick, hand, world } = this;
    this.held = world.mind.holding = false;
    this.kicks = this.loose = 0;
    // A flick may be over before a frame has measured it.
    if (this.heldFor < 0.12) flick.copy(hand).sub(spot.set(ball.x, ball.y, ball.z)).divideScalar(0.09);
    const { x, y } = flick;
    if (Math.hypot(x, y) < 0.7) return ball.throw(x * 0.5, 0.6, -0.4);
    // Up on the screen is up and away in the room.
    ball.throw(x * 1.1, 1.2 + Math.max(0, y) * 0.5, -1 - Math.max(0, y) * 0.9 - Math.abs(x) * 0.25);
    world.voice.swish();
    haptics.hit();
  }

  /** It bats the ball back to the player. */
  private back(): void {
    const { ball, world: { mind, kitten, voice, stage } } = this;
    mind.holding = false;
    this.kickIn = 0.6;
    this.loose = 0;
    ball.throw(stage.rng.range(-1.1, 1.1), 3.4, -0.5);
    kitten.bounce(1.4);
    voice.trill();
    haptics.hit();
  }

  /** The kitten's head is in the way, or its paws. */
  private meet(): void {
    const { ball, world: { mind, kitten, voice, hearts } } = this;
    if (this.kickIn > 0 || this.kicks >= CLUMSY || mind.flying) return;
    const gap = spot.set(ball.x - mind.pos.x, ball.y - mind.pos.y - 0.42, ball.z - mind.pos.z - 0.1);
    if (ball.y > 0.32 && gap.length() < 0.36 && ball.speed > 1.6) {
      // A header.
      this.kickIn = 0.5;
      this.kicks++;
      ball.throw(gap.x * 5 + ball.vx * 0.3, 3.8, -1.2);
      kitten.boop();
      kitten.bounce(2);
      hearts.spawn(kitten.headPoint());
      voice.boing();
      return haptics.heavy();
    }
    if (ball.y > 0.3 || Math.hypot(gap.x, gap.z) > 0.36 || mind.speed < 1) return;
    // It is faster than its own paws and kicks the ball away.
    this.kickIn = 0.9;
    this.kicks++;
    ball.throw(Math.sin(mind.heading) * 2.6, 1.3, Math.cos(mind.heading) * 1.4 - 0.4);
    this.squash.kick(4);
    voice.thud();
    haptics.hit();
  }

  private bump({ what, speed }: Hit<Solid>): void {
    const { ball, world, squash } = this;
    const { voice, flat, puffs, life, mind } = world;
    squash.kick(-Math.min(speed, 5) * 1.4);
    if (this.loose > LIVELY) ball.throw(ball.vx * 0.5, ball.vy * 0.5, ball.vz * 0.5);
    if (speed < 1) return;
    voice.bounce(Math.min(1, speed / 4));
    if (speed < HARD) return haptics.tap();
    haptics.hit();
    puffs.spawn(spot.set(ball.x, ball.y, ball.z), { color: '#fff1dd', count: 6, size: 0.022, up: 0.3, speed: 0.7, spread: 0.06, gravity: 0.5, lasts: 0.5 });
    const push = clamp((ball.vx || 1) * 0.35, -1, 1);
    switch (what) {
      case 'floor':
      case 'glass':
      case 'side':
        return;
      case 'wall':
        if (Math.abs(ball.x - mind.base - 0.04) < 0.45 && Math.abs(ball.y - 1.45) < 0.5) flat.askew(Math.sign(push));
        return;
      case 'table':
        if (this.mug.place !== 'table') return;
        Object.assign(this.mug, { place: 'floor', vx: -0.4, vy: 1.6, vz: 0.9 });
        return voice.thing('mug', 1);
      case 'sofa':
      case 'sofa-scratched':
        voice.boing();
        break;
      case 'plant':
        if (wreck(life, 'pot')) this.broke('pot');
        break;
    }
    crash(world, what, push, false);
  }

  private show(dt: number, before: Vector3): void {
    const { model, skin, ball, shade } = this;
    const s = this.squash.update(dt);
    const moved = spot.set(ball.x, ball.y, ball.z).sub(before);
    const way = Math.hypot(moved.x, moved.z);
    if (way > 1e-5 && !this.held) skin.quaternion.premultiply(turn.setFromAxisAngle(axis.set(moved.z / way, 0, -moved.x / way), way / SIZE));
    model.position.set(ball.x, ball.y, ball.z);
    model.scale.set(1 - s * 0.4, 1 + s * 0.8, 1 - s * 0.4);
    shade.position.set(ball.x, 0.034, ball.z);
    shade.visible = ball.y < 0.7;
  }
}

const spot = new Vector3();
const reused = new Vector3();
const axis = new Vector3();
const turn = new Quaternion();
