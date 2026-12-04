import { describe, expect, it } from 'vitest';
import { Quality } from './quality.ts';

const play = (quality: Quality, seconds: number, dt: (ratio: number) => number) => {
  for (let t = 0; t < seconds; ) {
    const step = dt(quality.ratio);
    quality.frame(step);
    t += step;
  }
  return quality.ratio;
};

describe('quality', () => {
  it('stays sharp when frames are on time', () => {
    expect(play(new Quality(2), 60, () => 1 / 60)).toBe(2);
  });

  it('goes down until frames are on time', () => {
    expect(play(new Quality(2), 60, (ratio) => (ratio > 1.5 ? ratio / 80 : 1 / 60))).toBe(1.5);
  });

  it('forgives a hitch', () => {
    const quality = new Quality(2);
    for (let i = 0; i < 3; i++) quality.frame(0.2);
    expect(play(quality, 60, () => 1 / 60)).toBe(2);
  });

  it('never goes below the least', () => {
    expect(play(new Quality(2), 120, (ratio) => ratio / 20)).toBe(1.25);
  });

  it('gives the resolution back when it is not the cause', () => {
    expect(play(new Quality(2), 60, () => 1 / 30)).toBe(2);
  });
});
