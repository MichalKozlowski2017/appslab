import { Rng } from '@appslab/core';
import { describe, expect, it } from 'vitest';
import { Resident } from './resident.ts';

const still = { touch: null, stroke: 0, toy: null };
const soil = { x: 0.1, z: 0.1, r: 0.45 };

function kitten(seed: number): Resident {
  const mind = new Resident(new Rng(seed));
  mind.shun = [soil];
  return mind;
}
const gap = (m: Resident) => Math.hypot(m.pos.x - soil.x, m.pos.z - soil.z);

describe('a mess on the floor', () => {
  it('is left alone by a kitten that wanders about', () => {
    for (let seed = 1; seed < 12; seed++) {
      const mind = kitten(seed);
      mind.wild = (seed % 5) / 4;
      Object.assign(mind.pos, { x: -0.5, z: -0.3 });
      let inside = 0;
      for (let i = 0; i < 60 * 120; i++) {
        mind.update(1 / 60, still);
        if (gap(mind) < soil.r - 0.12 && mind.pos.y === 0) inside++;
      }
      expect(inside / (60 * 120), `seed ${seed}`).toBeLessThan(0.02);
    }
  });

  it('is free while the player cleans up', () => {
    for (let seed = 1; seed < 12; seed++) {
      const mind = kitten(seed);
      mind.mood = (['happy', 'sick', 'offended', 'hungry', 'sleepy'] as const)[seed % 5]!;
      Object.assign(mind.pos, { x: soil.x, z: soil.z });
      for (let i = 0; i < seed * 100; i++) mind.update(1 / 60, still);
      Object.assign(mind, { heavy: true });
      mind.stepAside({ x: -0.05, z: -0.76 });
      for (let i = 0; i < 60 * 4; i++) mind.update(1 / 60, still);
      for (let i = 0; i < 60 * 30; i++) {
        mind.update(1 / 60, still);
        if (mind.ground === 0 && mind.activity !== 'leap') expect(gap(mind), `seed ${seed}, ${mind.activity}`).toBeGreaterThan(soil.r - 0.1);
      }
    }
  });
});
