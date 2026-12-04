import { Rng } from '@appslab/core';
import { describe, expect, it } from 'vitest';
import { PROPS, roomX, STATIONS, TABLE } from './home.ts';
import type { MindEvent, Senses } from './mind.ts';
import { Resident } from './resident.ts';
import { MUG_HOME, type Thing } from './things.ts';

const nothing: Senses = { touch: null, stroke: 0, toy: null };

function home(seed = 1) {
  const events: MindEvent[] = [];
  const kitten = new Resident(new Rng(seed), (e) => events.push(e));
  const run = (seconds: number, senses = nothing) => {
    for (let i = 0; i < seconds * 60; i++) kitten.update(1 / 60, senses);
  };
  return { kitten, events, run };
}

describe('kitten at home', () => {
  it.each(STATIONS.map((s) => s.id))('gets to %s and back to the floor', (id) => {
    const { kitten, run } = home();
    const station = STATIONS.find((s) => s.id === id)!;
    kitten.follow(station.room);
    run(4);
    kitten.goUse(id, 3);
    let used = false;
    for (let i = 0; i < 60 * 25 && !(used && kitten.ground === 0 && kitten.station === null); i++) {
      kitten.update(1 / 60, nothing);
      used ||= kitten.station === id;
    }
    expect(used).toBe(true);
    expect(kitten.ground).toBe(0);
    expect(kitten.done).toBe(id);
  });

  it('walks around the furniture, not through it', () => {
    const low = new Set(['rug-cat', 'bowl-water', 'feeder', 'litter-box', 'pet-bed']);
    const solid = [
      ...PROPS.filter((p) => p.y < 0.3 && !low.has(p.id) && !p.id.startsWith('plant') && !p.id.endsWith('-torn')).map((p) => ({ id: p.id as string, x: roomX(p.room) + p.x, z: p.z, w: p.size[0] / 2, d: p.size[2] / 2 })),
      { id: 'table', x: TABLE.x, z: TABLE.z, w: TABLE.width / 2, d: TABLE.depth / 2 },
    ];
    for (const { id, room } of STATIONS) {
      for (let seed = 1; seed < 5; seed++) {
        const { kitten, run } = home(seed);
        kitten.follow(room);
        run(5);
        Object.assign(kitten.pos, { x: roomX(room) + (seed - 2.5) * 0.5, z: 0.1 });
        kitten.goUse(id, 2);
        const worst = { deep: 0, id: '' };
        for (let i = 0; i < 60 * 12; i++) {
          kitten.update(1 / 60, nothing);
          if (kitten.pos.y > 0.01) continue;
          for (const p of solid) {
            // The middle of its body never gets more than a little into the box around a thing.
            const deep = Math.min(p.w - Math.abs(kitten.pos.x - p.x), p.d - Math.abs(kitten.pos.z - p.z));
            if (deep > worst.deep) Object.assign(worst, { deep, id: p.id });
          }
        }
        expect(worst.deep, `${id}: ${worst.id}`).toBeLessThan(0.08);
      }
    }
  });

  it('comes back to the player after hiding in another room', () => {
    const { kitten, run } = home();
    kitten.follow('bath');
    run(6);
    kitten.hide(roomX('bedroom') + 0.9, 0.2, -1.6);
    kitten.reveal(roomX('bedroom') + 0.5, -0.2);
    run(14);
    expect(kitten.room).toBe('bath');
  });

  it('follows the player to another room', () => {
    const { kitten, run } = home();
    kitten.follow('bath');
    run(8);
    expect(Math.abs(kitten.pos.x - roomX('bath'))).toBeLessThan(1.7);
  });

  it('catches a toy at the edge of the screen as well as in the middle', () => {
    const caught = (x: number) => {
      const { events, run } = home(5);
      run(60, { touch: null, stroke: 0, toy: { x, y: 0.03, z: 0.3, speed: 0.2, floor: true } });
      return events.filter((e) => e === 'catch').length;
    };
    expect(caught(0.9)).toBeGreaterThan(caught(0) * 0.7);
  });

  it('gives up a prank when the player leaves the room', () => {
    const { kitten, run } = home(3);
    kitten.wild = 0.9;
    kitten.things = [{ ...MUG_HOME, id: 'mug', place: 'table', y: 0.7, vx: 0, vy: 0, vz: 0 } as Thing];
    for (let i = 0; i < 60 * 90 && kitten.activity !== 'push'; i++) kitten.update(1 / 60, nothing);
    expect(kitten.activity).toBe('push');
    kitten.follow('kitchen');
    run(6);
    expect(kitten.room).toBe('kitchen');
  });

  it.each(['tree-top', 'sofa', 'table'] as const)('never flies through the flat on its way from %s', (from) => {
    const { kitten, run } = home();
    kitten.goUse(from, 60);
    run(14);
    expect(kitten.ground).toBeGreaterThan(0);
    const reach = (seconds: number, senses = nothing) => {
      let longest = 0;
      for (let i = 0; i < seconds * 60; i++) {
        const { x, z } = kitten.pos;
        kitten.update(1 / 60, senses);
        longest = Math.max(longest, Math.hypot(kitten.pos.x - x, kitten.pos.z - z));
      }
      return longest;
    };
    kitten.goUse('litter');
    expect(reach(12)).toBeLessThan(0.08);
    expect(Math.abs(kitten.pos.x - roomX('bath'))).toBeLessThan(1.7);
    // The wand comes out in the living room meanwhile.
    expect(reach(10, { touch: null, stroke: 0, toy: { x: 0.2, y: 0.6, z: 0.6, speed: 0.2 } })).toBeLessThan(0.08);
    expect(Math.abs(kitten.pos.x)).toBeLessThan(1);
  });

  it('a fat, sleepy kitten sleeps on the floor instead of jumping at the washer', () => {
    const { kitten, events, run } = home();
    kitten.follow('bath');
    run(6);
    Object.assign(kitten, { heavy: true, mood: 'sleepy' });
    run(10);
    expect(kitten.asleep).toBe(true);
    expect(events).not.toContain('refuse');
  });

  it('does nothing bad when the player stops it', () => {
    const { kitten, events, run } = home();
    kitten.goUse('sofa-side', 20);
    run(5);
    expect(kitten.wrecking).toBe(true);
    run(0.2, { touch: 'head', stroke: 0.2, toy: null });
    expect(events).toContain('stopped');
    expect(events).not.toContain('left');
  });

  it('gets stuck only when it is fat, until somebody helps', () => {
    const { kitten, run } = home();
    kitten.heavy = true;
    kitten.goUse('carton', 3);
    run(20);
    expect(kitten.stuck).toBe(true);
    kitten.leave();
    run(3);
    expect(kitten.stuck).toBe(false);
  });

  it('is too fat for high places', () => {
    const { kitten, events, run } = home();
    kitten.heavy = true;
    kitten.goUse('table', 3);
    run(6);
    expect(events).not.toContain('refuse');
    kitten.goUse('counter', 3);
    run(8);
    expect(events).toContain('refuse');
    expect(kitten.ground).toBe(0);
  });

  it('turns its back when offended', () => {
    const { kitten, run } = home();
    kitten.mood = 'offended';
    run(8);
    expect(kitten.activity).toBe('sulk');
    expect(Math.abs(kitten.heading)).toBeGreaterThan(2);
  });

  it('comes from the other end of the flat in no time, but does not skip the way out of the picture', () => {
    const { kitten } = home();
    kitten.follow('bath');
    for (let i = 0; i < 60 * 8; i++) kitten.update(1 / 60, nothing);
    kitten.follow('balcony');
    let frames = 0;
    for (; frames < 60 * 8 && Math.abs(kitten.pos.x - roomX('balcony')) > 1; frames++) {
      kitten.update(1 / 60, nothing);
      kitten.hurry(roomX('balcony'), 2);
    }
    expect(frames).toBeLessThan(90);
    kitten.goUse('litter', 3);
    for (let i = 0; i < 60; i++) {
      kitten.update(1 / 60, nothing);
      kitten.hurry(roomX('balcony'), 2);
    }
    expect(kitten.pos.x).toBeGreaterThan(roomX('balcony') - 3);
  });
});
