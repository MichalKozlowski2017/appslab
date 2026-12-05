import { Rng } from '@appslab/core';
import { describe, expect, it } from 'vitest';
import { type Block, RubberBall, TOP_SPEED } from './ball.ts';

const ROOM = { low: [-1.4, 0, -1.9], high: [1.4, 3.9, 0.75] } as const;
const BLOCKS: Block[] = [
  { id: 'carton', low: [-1.6, 0, -0.98], high: [-0.72, 0.42, -0.26] },
  { id: 'table', low: [0.6, 0, -1.22], high: [1.38, 0.3, -0.74] },
  { id: 'plant', low: [-1.86, 0, -1.47], high: [-0.98, 1.15, -0.57] },
  { id: 'sofa', low: [-1.37, 0, -1.82], high: [0.13, 0.5, -1.1], bounce: 1.1 },
  { id: 'sofa', low: [-1.37, 0, -1.82], high: [0.13, 0.8, -1.54] },
  { id: 'cat-tree', low: [0.7, 0, -1.8], high: [1.6, 2.1, -1.2] },
  { id: 'lampion', low: [-0.67, 2.5, -1.26], high: [-0.05, 2.94, -0.64] },
];

describe('RubberBall', () => {
  it('bounces off the wall behind the furniture', () => {
    const ball = new RubberBall(0.13, ROOM, BLOCKS);
    Object.assign(ball, { x: 0.4, y: 1.5, z: 0.4 });
    ball.throw(0, 1, -5);
    const hits = [];
    for (let i = 0; i < 60; i++) hits.push(...ball.update(1 / 60));
    expect(hits.map((h) => h.what)).toContain('wall');
    expect(ball.vz).toBeGreaterThan(0);
  });

  it('stays in the room and comes to rest on the floor, wherever it is thrown', () => {
    const rng = new Rng(7);
    for (let n = 0; n < 200; n++) {
      const ball = new RubberBall(0.13, ROOM, BLOCKS);
      Object.assign(ball, { x: rng.range(-0.9, 0.9), y: rng.range(0.2, 1.6), z: 0.5 });
      ball.throw(rng.range(-8, 8), rng.range(-2, 8), rng.range(-8, 1));
      expect(ball.speed).toBeLessThan(TOP_SPEED + 0.001);
      for (let i = 0; i < 60 * 18; i++) {
        ball.update(1 / 60);
        expect(ball.x > ROOM.low[0] && ball.x < ROOM.high[0] && ball.y > 0 && ball.y < ROOM.high[1] && ball.z > ROOM.low[2] && ball.z < ROOM.high[2]).toBe(true);
      }
      expect(ball.y).toBeCloseTo(0.13, 1);
      expect(ball.speed).toBeLessThan(0.3);
      // Where the kitten can get it.
      expect(ball.z).toBeGreaterThan(-0.6);
    }
  });
});
