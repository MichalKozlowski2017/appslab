import { Rng } from '@appslab/core';
import { describe, expect, it } from 'vitest';
import { Mind, type MindEvent, ROOM, type Senses } from './mind.ts';

const nothing: Senses = { touch: null, stroke: 0, toy: null };

function live(mind: Mind, seconds: number, senses: Senses = nothing): void {
  for (let t = 0; t < seconds; t += 1 / 60) mind.update(1 / 60, senses);
}

describe('kitten mind', () => {
  it('runs to the bowl and empties it', () => {
    const events: MindEvent[] = [];
    const mind = new Mind(new Rng(1), (e) => events.push(e));
    mind.fillBowl();
    live(mind, 12);
    expect(mind.food).toBe(0);
    expect(events.filter((e) => e === 'munch').length).toBeGreaterThan(8);
    expect(events).toContain('finished-food');
  });

  it('washes after a meal, and facing the player again after it ran round its tail', () => {
    const mind = new Mind(new Rng(1));
    mind.fillBowl();
    const seen = new Set<string>();
    for (let t = 0; t < 40; t += 1 / 60) {
      mind.update(1 / 60, nothing);
      seen.add(mind.activity);
    }
    expect(seen).toContain('wash');
    mind.activity = 'whirl';
    mind.time = 0;
    live(mind, 6);
    expect(mind.activity).not.toBe('whirl');
    expect(Math.abs(Math.atan2(Math.sin(mind.heading), Math.cos(mind.heading)))).toBeLessThan(1.6);
  });

  it('likes having its head stroked more than its tail', () => {
    const head = new Mind(new Rng(1));
    const tail = new Mind(new Rng(1));
    live(head, 2, { touch: 'head', stroke: 0.6, toy: null });
    live(tail, 2, { touch: 'tail', stroke: 0.6, toy: null });
    expect(head.bliss).toBeGreaterThan(0.6);
    expect(tail.bliss).toBe(0);
  });

  it('catches a toy that is held still', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const events: MindEvent[] = [];
      const mind = new Mind(new Rng(seed), (e) => events.push(e));
      live(mind, 8, { touch: null, stroke: 0, toy: { x: 0.4, y: 0.4, z: 0.45, speed: 0.1 } });
      expect(events).toContain('catch');
    }
  });

  it('falls asleep when left alone, wakes up when touched', () => {
    const mind = new Mind(new Rng(3));
    live(mind, 90);
    expect(mind.asleep).toBe(true);
    live(mind, 0.1, { touch: 'head', stroke: 0, toy: null });
    expect(mind.activity).toBe('enjoy');
  });

  it('stays in the room and above the floor', () => {
    const mind = new Mind(new Rng(9));
    for (let i = 0; i < 60 * 240; i++) {
      const toy = i % 1200 < 500 ? { x: Math.sin(i / 40) * 2, y: 0.5 + Math.cos(i / 23) * 0.5, z: 0.45, speed: 1 } : null;
      if (i % 1700 === 0) mind.fillBowl();
      mind.update(1 / 60, { touch: null, stroke: 0, toy });
      expect(Math.abs(mind.pos.x)).toBeLessThanOrEqual(ROOM.x + 0.26);
      expect(mind.pos.y).toBeGreaterThanOrEqual(0);
    }
  });
});
