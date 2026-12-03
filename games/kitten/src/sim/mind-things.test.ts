import { Rng } from '@appslab/core';
import { describe, expect, it } from 'vitest';
import { Mind, type MindEvent, type Senses } from './mind.ts';
import { TABLE } from './home.ts';
import { createThing, fall, GIFTS, nudge, type Thing } from './things.ts';

const nothing: Senses = { touch: null, stroke: 0, toy: null };

interface Life { mind: Mind; events: MindEvent[]; things: Thing[]; live(seconds: number, senses?: Senses | (() => Senses)): void }

function life(wild: number, seed = 1, ids: readonly (typeof GIFTS)[number][] = GIFTS): Life {
  const events: MindEvent[] = [];
  const mind = new Mind(new Rng(seed), (e) => events.push(e));
  const things = [...ids.map((id) => createThing(id)), createThing('mug', 'table')];
  mind.wild = wild;
  mind.things = things;
  const live: Life['live'] = (seconds, senses = nothing) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      mind.update(1 / 60, typeof senses === 'function' ? senses() : senses);
      for (const thing of things) {
        fall(thing, 1 / 60);
        if (mind.ground === 0) nudge(thing, mind.pos.x, mind.pos.z);
      }
    }
  };
  return { mind, events, things, live };
}

describe('kitten and its things', () => {
  it('runs in with the gift and shows it', () => {
    const { mind, events, things, live } = life(0.5);
    mind.arrive(things[0]!);
    live(5);
    expect(events.filter((e) => e === 'offer')).toHaveLength(1);
    expect(mind.activity).toBe('offer');
    live(3, { touch: 'head', stroke: 0.6, toy: null });
    expect(mind.mouth?.id).toBe('sock');
    live(64);
    expect(things[0]!.place).toBe('floor');
    live(20);
    expect(mind.mouth?.id, 'asks again later').toBe('sock');
  });

  it('greets in the morning whatever it did in the evening', () => {
    const evenings: ((l: Life) => void)[] = [
      (l) => { l.mind.fillBowl(); l.live(3); },
      (l) => l.live(2, { touch: 'belly', stroke: 1, toy: null }),
      (l) => l.live(3, { touch: null, stroke: 0, toy: { x: 0.3, y: 0.4, z: 0.6, speed: 0 } }),
      (l) => l.live(120),
      ...Array.from({ length: 40 }, (_, i) => (l: Life) => { l.mind.boop(); l.live(8 + i * 0.7); }),
    ];
    evenings.forEach((evening, i) => {
      const l = life(1, 11 + i);
      evening(l);
      l.events.length = 0;
      l.mind.arrive(l.things[1]!);
      l.live(4);
      expect(l.events, `evening ${i}`).toContain('offer');
      expect(l.mind.mouth?.id).toBe('duck');
      expect(l.mind.pos.y).toBe(0);
    });
  });

  it('shows the gift again after a meal', () => {
    const { mind, things, events, live } = life(0.5);
    mind.arrive(things[0]!);
    live(4);
    events.length = 0;
    mind.fillBowl();
    live(20);
    expect(events).toContain('offer');
    expect(mind.mouth?.id).toBe('sock');
  });

  it('does not count games as pranks', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { mind, things, events, live } = life(1, seed);
      Object.assign(things[0]!, { y: 0.5, vx: 1 });
      mind.chase(things[0]!);
      for (let t = 0; t < 10 && !events.includes('drop'); t++) live(0.5);
      expect(events.filter((e) => e === 'escaped' || e === 'steal' || e === 'caught')).toEqual([]);
    }
  });

  it('fetches whatever is thrown, wherever it lands', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { mind, events, things, live } = life(0.2, seed);
      const rng = new Rng(seed);
      for (const thing of things.slice(0, 5)) {
        Object.assign(thing, { y: 0.6, vx: rng.range(-2, 2), vy: 1, vz: rng.range(-2, 1) });
        mind.chase(thing);
        live(11);
        expect(events.splice(0), `${thing.id}, seed ${seed}`).toContain('fetched');
        mind.drop();
        mind.lose();
      }
    }
  });

  it('pushes the mug off the table when nobody stops it, and comes down again', () => {
    const { mind, events, things, live } = life(1, 4, []);
    let stay = 0;
    while (!events.includes('topple') && stay++ < 120) {
      mind.boop();
      live(1);
    }
    live(8);
    expect(events).toContain('topple');
    expect(things[0]!.place).toBe('floor');
    expect(things[0]!.z).toBeGreaterThan(-0.75);
    expect(mind.ground).toBe(0);
    expect(mind.pos.y).toBe(0);
  });

  it('leaves the mug alone when touched in time', () => {
    const { mind, events, things, live } = life(1, 4, []);
    for (let i = 0; i < 600 && mind.activity !== 'push'; i++) {
      mind.boop();
      live(0.2);
    }
    live(0.3, { touch: 'head', stroke: 0, toy: null });
    live(8);
    expect(events).toContain('stopped');
    expect(events).not.toContain('topple');
    expect(things[0]!.place).toBe('table');
  });

  it('a rascal steals things and runs, a cuddler brings them', () => {
    const count = (wild: number) => {
      const all: MindEvent[] = [];
      for (let seed = 1; seed <= 10; seed++) {
        const { mind, events, live } = life(wild, seed);
        for (let i = 0; i < 12; i++) {
          mind.boop();
          live(15);
        }
        all.push(...events);
      }
      return { pranks: all.filter((e) => e === 'steal' || e === 'topple').length, offers: all.filter((e) => e === 'offer').length };
    };
    const rascal = count(1);
    const cuddler = count(0);
    expect(rascal.pranks).toBeGreaterThan(30);
    expect(cuddler.pranks).toBe(0);
    expect(cuddler.offers).toBeGreaterThan(10);
  });

  it('gives a stolen thing back when caught', () => {
    const { mind, events, live } = life(1, 2, ['sock', 'duck']);
    for (let i = 0; i < 900 && !events.includes('steal'); i++) {
      mind.boop();
      live(0.2);
    }
    expect(events).toContain('steal');
    live(0.5, { touch: 'back', stroke: 0, toy: null });
    expect(events).toContain('dodge');
    expect(events, 'it gets a head start').not.toContain('caught');
    live(1, { touch: 'back', stroke: 0, toy: null });
    expect(events).toContain('caught');
    expect(mind.mouth).not.toBeNull();
    live(4);
    expect(mind.activity).toBe('offer');
  });

  it('survives an hour of everything at once', () => {
    for (const wild of [0, 0.5, 1]) {
      const { mind, things, live } = life(wild, 7);
      const rng = new Rng(99);
      let senses: Senses = nothing;
      for (let i = 0; i < 1200; i++) {
        const roll = rng.next();
        senses = roll < 0.25 ? { touch: rng.pick(['head', 'belly', 'tail', 'back'] as const), stroke: 0.5, toy: null }
          : roll < 0.4 ? { touch: null, stroke: 0, toy: { x: rng.range(-0.8, 0.8), y: rng.range(0.1, 1.2), z: 0.6, speed: rng.range(0, 2) } } : nothing;
        if (roll > 0.95) mind.fillBowl();
        if (roll > 0.85 && roll < 0.95) {
          const thing = things[rng.int(0, 4)]!;
          if (thing === mind.mouth) mind.lose();
          Object.assign(thing, { place: 'floor', vy: 2, vx: rng.range(-3, 3) });
          mind.chase(thing);
        }
        live(3, senses);
        expect(Math.abs(mind.pos.x)).toBeLessThan(TABLE.x + 0.21);
        expect(mind.pos.y).toBeGreaterThanOrEqual(0);
        expect(things.filter((t) => t.place === 'mouth')).toEqual(mind.mouth ? [mind.mouth] : []);
      }
    }
  });
});
