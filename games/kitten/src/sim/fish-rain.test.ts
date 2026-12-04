import { Rng } from '@appslab/core';
import { describe, expect, it } from 'vitest';
import { FishRain, MOST_BUTTONS, reward, ROUND } from './fish-rain.ts';
import { newLife, reviveLife } from './life.ts';

const NOW = new Date(2026, 11, 4, 12).getTime();

/** Runs like the kitten does, towards the lowest thing worth having. */
function round(seed: number, speed: number): number {
  const rain = new FishRain(new Rng(seed));
  let x = 0;
  while (!rain.over) {
    const prey = rain.drops.filter((d) => d.kind !== 'cucumber').sort((a, b) => a.y - b.y)[0];
    if (prey) x += Math.max(-speed / 60, Math.min(speed / 60, prey.x - x));
    rain.update(1 / 60, x);
    expect(rain.time).toBeLessThan(ROUND + 5);
  }
  return rain.score;
}
const mean = (speed: number) => Array.from({ length: 20 }, (_, i) => round(i + 1, speed)).reduce((a, b) => a + b, 0) / 20;

describe('fish rain', () => {
  it('rewards running: standing still brings little, a quick kitten gets nearly everything', () => {
    expect(mean(0)).toBeLessThan(mean(1) * 0.6);
    expect(mean(2)).toBeGreaterThan(40);
  });

  it('pays only so much in a day and keeps the record', () => {
    const life = newLife(NOW);
    const { buttons } = life;
    expect(reward(life, 37, NOW)).toEqual({ buttons: 3, record: true });
    expect(reward(life, 30, NOW)).toEqual({ buttons: 2, record: false });
    expect(reward(life, 60, NOW)).toEqual({ buttons: 0, record: true });
    expect(life.buttons).toBe(buttons + MOST_BUTTONS);
    expect(reward(life, 12, NOW + 24 * 3_600_000).buttons).toBe(1);
  });

  it('an old save has no record yet', () => {
    const old = { ...newLife(NOW), rain: undefined };
    expect(reward(reviveLife(old, NOW), 12, NOW).record).toBe(true);
  });
});
