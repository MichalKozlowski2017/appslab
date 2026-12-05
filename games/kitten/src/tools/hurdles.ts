import { clamp, haptics } from '@appslab/core';
import { Group } from 'three';
import { discard } from '../discard.ts';
import { tx } from '../locales/index.ts';
import { prop } from '../messes.ts';
import { roomX } from '../sim/home.ts';
import { BARS, Race, SPARE, START, TRACK, TURN } from '../sim/hurdles.ts';
import type { Pointer } from '../stage.ts';
import type { Shot, Tool, World } from './tool.ts';

/** The camera looks this far ahead of the kitten. */
const AHEAD = 0.82;
/** Seconds until a knocked over hurdle stands again. */
const UP_AGAIN = 2.4;
const ASKEW = 0.5;
const BIG = 1.15;

interface Hurdle { model: Group; fallen: number; way: number }

/** A run through the whole flat and back, over the hurdles. The finger says when to jump. */
export class HurdleRun implements Tool {
  readonly guide = 'hurdles';
  done = false;
  readonly seat = START;
  readonly shot: Shot;
  readonly race: Race;
  private readonly world: World;
  private readonly group = new Group();
  private readonly hurdles: Hurdle[];
  private grown = 0;
  private over = 1.3;

  constructor(world: World) {
    this.world = world;
    this.race = new Race(world.mind);
    this.shot = { x: roomX('balcony'), y: 0.82, z: 0, width: 2.75, tilt: 0.2, rate: 9 };
    this.hurdles = BARS.map((x) => {
      const model = prop('hurdle');
      model.position.set(x, 0.015, TRACK);
      model.scale.setScalar(0.001);
      this.group.add(model);
      return { model, fallen: 0, way: 1 };
    });
    world.stage.scene.add(this.group);
  }

  get hint(): string {
    const { score, bumps, over } = this.race;
    if (over) return tx.hurdles.over;
    return score + bumps === 0 ? tx.hints.hurdles : tx.hurdles.score(score, bumps, SPARE);
  }

  point(kind: 'down' | 'move' | 'up', _: Pointer): void {
    if (kind === 'down') this.race.jump();
  }

  update(dt: number): null {
    const { race } = this;
    const { mind, kitten, voice, hearts, puffs } = this.world;
    this.grown = Math.min(1, this.grown + dt * 2);
    for (const hurdle of this.hurdles) this.stand(hurdle, dt);
    const event = race.update(dt, (bar) => this.hurdles[bar]!.fallen <= 0);
    const hurdle = this.hurdles[race.bar]!;
    if (event === 'turn') voice.swish();
    if (event === 'over') {
      voice.pop();
      haptics.tap();
      puffs.spawn(hurdle.model.position.clone().setY(0.3), { color: '#ffd76a', count: 8, size: 0.02, up: 1, speed: 0.5 });
      if (race.score % 8 === 0) {
        voice.jingle();
        hearts.spawn(kitten.headPoint());
      }
    }
    if (event === 'bump') {
      hurdle.fallen = UP_AGAIN;
      hurdle.way = race.way;
      kitten.boop();
      voice.thud();
      haptics.hit();
      if (race.over) voice.trill();
    }
    if (race.started) this.shot.x = clamp(mind.pos.x + race.way * AHEAD, -TURN + 0.3, TURN - 0.3);
    if (race.over) this.done = (this.over -= dt) <= 0;
    return null;
  }

  private stand(hurdle: Hurdle, dt: number): void {
    const { model } = hurdle;
    hurdle.fallen = Math.max(0, hurdle.fallen - dt);
    // A little askew, or the bar would not be seen from the side.
    model.rotation.y = ASKEW;
    const down = hurdle.fallen > 0 ? Math.min(1, (UP_AGAIN - hurdle.fallen) * 7, hurdle.fallen * 4) : 0;
    model.rotation.z = -hurdle.way * down * 1.45;
    model.scale.setScalar(Math.max(0.001, 1 - Math.exp(-this.grown * 6) * Math.cos(this.grown * 9)) * BIG);
  }

  stop(): void {
    this.world.mind.jog = null;
    discard(this.group);
  }
}
