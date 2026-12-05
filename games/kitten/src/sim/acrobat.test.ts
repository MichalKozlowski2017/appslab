import { Rng } from '@appslab/core';
import { describe, expect, it } from 'vitest';
import type { Leg } from './acrobat.ts';
import { type MindEvent, ROOM } from './mind.ts';
import { Resident } from './resident.ts';

const CALM = { touch: null, stroke: 0, toy: null };
const start = () => {
  const events: MindEvent[] = [];
  const mind = new Resident(new Rng(3), (event) => events.push(event));
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) mind.update(1 / 60, CALM);
  };
  return { mind, events, run };
};
const toSofa = (then?: () => void): Leg => ({ x: -0.6, y: 0.42, z: -1.2, height: 0.3, seconds: 0.6, turns: 1, ...(then && { then }) });

describe('Acrobat', () => {
  it('flies from one thing to the next and ends on its feet', () => {
    const { mind, events, run } = start();
    let bounced = 0;
    mind.stunt(toSofa(() => bounced++), mind.down(-1));
    run(0.7);
    expect([bounced, mind.flying, mind.busy]).toEqual([1, true, true]);
    run(1);
    expect(mind.flying).toBe(false);
    expect([mind.pos.y, mind.ground, mind.roll]).toEqual([0, 0, 0]);
    expect(events.filter((e) => e === 'stunt')).toHaveLength(1);
    expect(Math.abs(mind.pos.x)).toBeLessThanOrEqual(ROOM.x);
  });

  it('hangs in the air until somebody lets go', () => {
    const { mind, run } = start();
    mind.stunt({ ...toSofa(), y: 1.5, then: () => mind.hang('dangle', { ...mind.pos, heading: Math.PI }) });
    run(5);
    expect([mind.hung, mind.activity, mind.pos.y]).toEqual([true, 'dangle', 1.5]);
    mind.release();
    run(1);
    expect([mind.hung, mind.flying, mind.pos.y]).toEqual([false, false, 0]);
  });

  it('comes down to the floor whenever the game is put away', () => {
    for (let after = 0; after < 1.6; after += 0.05) {
      const { mind, run } = start();
      mind.stunt({ ...toSofa(), y: 1.4 }, { ...toSofa(), then: () => mind.hang('dangle', { ...mind.pos }) });
      run(after);
      mind.release();
      run(2);
      expect([mind.hung, mind.flying, mind.pos.y, mind.roll], `after ${after}`).toEqual([false, false, 0, 0]);
    }
  });

  it('skids in the turns and stays in the room', () => {
    const { mind } = start();
    let drift = 0;
    for (let i = 0; i < 900; i++) {
      const x = i % 120 < 60 ? -0.9 : 0.9;
      mind.update(1 / 60, { ...CALM, toy: { x, y: 0.02, z: 0.4, speed: 2, floor: true, pace: 2, slip: true } });
      drift = Math.max(drift, mind.drift);
      expect(Math.abs(mind.pos.x)).toBeLessThanOrEqual(ROOM.x + 0.301);
    }
    expect(drift).toBeGreaterThan(0.8);
  });

  it('comes out from the wall without a jump when it skids', () => {
    const { mind } = start();
    Object.assign(mind.pos, { x: 0.3, z: -1.2 });
    let z = mind.pos.z;
    for (let i = 0; i < 300; i++) {
      mind.update(1 / 60, { ...CALM, toy: { x: -0.6, y: 0.12, z: 0.3, speed: 2, floor: true, pace: 2.2, slip: true } });
      expect(Math.abs(mind.pos.z - z)).toBeLessThan(0.1);
      z = mind.pos.z;
    }
    expect(z).toBeGreaterThan(-0.5);
  });

  it('catches what lies still, wherever that is', () => {
    for (const [x, z] of [[0, 0.5], [0.9, 0.1], [-0.9, -0.5], [0.4, -0.6], [-0.3, 0.65]] as const) {
      const { mind, events } = start();
      for (let i = 0; i < 900 && !mind.holding; i++) mind.update(1 / 60, { ...CALM, toy: { x, y: 0.12, z, speed: 0, floor: true, pace: 2.2, slip: true } });
      expect(events, `${x} ${z}`).toContain('catch');
    }
  });

  it('is put somewhere else in the middle of a leap', () => {
    const { mind, run } = start();
    mind.stunt(toSofa(), mind.down());
    run(0.3);
    mind.carry(0.2, 0, 0.1);
    expect([mind.flying, mind.roll]).toEqual([false, 0]);
  });
});
