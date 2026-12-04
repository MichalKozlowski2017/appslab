import { Rng } from '@appslab/core';
import { describe, expect, it } from 'vitest';
import { BARS, JUMP, pace, Race, START, TRACK, TURN } from './hurdles.ts';
import { roomX } from './home.ts';
import { BLUNT_HOURS, newLife, soil, trim } from './life.ts';
import type { MindEvent } from './mind.ts';
import { Resident } from './resident.ts';

const DT = 1 / 60;
const STILL = { touch: null, stroke: 0, toy: null };

/** Plays a run. `finger` says in which frames it taps. The hurdles get up again after a while, as on the screen. */
function play(finger: (race: Race, mind: Resident, frame: number) => boolean, seconds = 120) {
  const events: MindEvent[] = [];
  const mind = new Resident(new Rng(3), (event) => events.push(event));
  mind.base = roomX('balcony');
  Object.assign(mind.pos, { x: mind.base + START.x, z: TRACK });
  mind.attend = { x: mind.pos.x, z: TRACK };
  const race = new Race(mind);
  const down = BARS.map(() => 0);
  let widest = 0;
  let furthest = 0;
  let after = 0;
  let frame = 0;
  for (; frame < seconds / DT && after < 1.3 / DT; frame++) {
    if (finger(race, mind, frame)) race.jump();
    const x = mind.pos.x;
    if (race.update(DT, (bar) => down[bar]! <= frame) === 'bump') down[race.bar] = frame + 144;
    mind.update(DT, STILL);
    widest = Math.max(widest, Math.abs(mind.pos.x - x));
    furthest = Math.max(furthest, Math.abs(mind.pos.x));
    if (race.over) after++;
  }
  return { race, mind, widest, furthest, events, seconds: frame * DT };
}

/** Taps when the next hurdle is this near. `late` adds a mistake in metres. */
const timed = (near: number, late: () => number = () => 0) => {
  let tapped = -1;
  let off = late();
  return (race: Race, mind: Resident) => {
    const gaps = BARS.map((x) => (x - mind.pos.x) * race.way);
    const next = gaps.findIndex((gap) => gap > 0 && gap < near + off);
    if (next < 0 || next === tapped || mind.activity === 'leap') {
      if (gaps.every((gap) => gap > near + 0.3 || gap < -0.2)) tapped = -1;
      return false;
    }
    tapped = next;
    off = late();
    return true;
  };
};

describe('the run over the hurdles', () => {
  it('goes on for a finger that taps in time', () => {
    const { race, furthest, widest } = play(timed(0.6), 60);
    expect(race.score).toBeGreaterThan(60);
    expect(race.bumps).toBe(0);
    expect(furthest).toBeLessThan(TURN + 0.2);
    // It never jumps from one place to another.
    expect(widest).toBeLessThan(pace(1000) * DT * 1.2);
  });

  it('ends soon when nobody taps, without a step back', () => {
    const { race, seconds, widest } = play(() => false);
    expect(race.score).toBe(0);
    expect(seconds).toBeLessThan(12);
    expect(widest).toBeLessThan(0.07);
  });

  it('a late tap at the last hurdle does not throw it back either', () => {
    const { race, widest } = play(timed(0.04));
    expect(race.over).toBe(true);
    expect(widest).toBeLessThan(0.07);
  });

  it('is not won by hammering away', () => {
    for (const every of [5, 7, 10, 13, 16]) {
      const { race, furthest } = play((_, __, frame) => frame % every === 0);
      expect(race.over, `every ${every} frames`).toBe(true);
      expect(race.score, `every ${every} frames`).toBeLessThan(16);
      expect(furthest).toBeLessThan(TURN + 0.2);
    }
  });

  it('gives an ordinary finger a good run', () => {
    const rng = new Rng(8);
    const scores = Array.from({ length: 30 }, () => play(timed(0.6, () => rng.range(-0.62, 0.45))).race.score).sort((a, b) => a - b);
    expect(scores[15]).toBeGreaterThan(8);
    expect(scores[15]).toBeLessThan(120);
  });

  it('a jump is no hunt', () => {
    expect(play(timed(0.6), 20).events).not.toContain('miss');
    expect(JUMP.height).toBeGreaterThan(JUMP.clear);
  });
});

describe('short claws', () => {
  it('leave the sofa alone', () => {
    const life = newLife(0);
    trim(life);
    expect(life.blunt).toBe(BLUNT_HOURS);
    expect(soil(life, 'scratched-sofa')).toBe(false);
    expect(soil(life, 'books')).toBe(true);
  });
});
