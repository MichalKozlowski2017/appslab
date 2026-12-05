import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { type Guide, type GuideId, GUIDES } from './guides.ts';
import { COAT_IDS } from './kitten/coats.ts';
import { tx } from './locales/index.ts';

const art = resolve(import.meta.dirname, '../public/art/icons');

it('has the kitten in every coat', () => {
  const poses = COAT_IDS.flatMap((coat) => [`front-${coat}`, `leap-${coat}`]);
  expect(poses.filter((pose) => !existsSync(`${art}/../coats/${pose}.webp`))).toEqual([]);
});

describe.each(Object.entries(GUIDES) as [GuideId, Guide][])('instruction: %s', (id, { icons, cast }) => {
  it('has a picture for every line', () => {
    expect(tx.guides[id].length - 1).toBe(icons.length);
  });

  it('has all its pictures', () => {
    const names = [...icons, ...cast.map(({ what }) => what).filter((what) => !what.startsWith('@'))];
    expect(names.filter((name) => !existsSync(`${art}/${name}.webp`))).toEqual([]);
  });

  it('has time for the ring around every press', () => {
    const presses = cast.filter(({ what }) => what === '@hand').flatMap(({ way }) => way.filter((step, i) => i > 0 && (step[3] ?? 1) < 0.85 && (way[i - 1]![3] ?? 1) >= 0.85));
    expect(presses.filter(([at]) => at > 0.95)).toEqual([]);
  });

  it('plays from the beginning to the end and starts again without a jump', () => {
    for (const { what, way, steady } of cast) {
      const times = way.map(([at]) => at);
      expect(times, what).toEqual([...times].sort((a, b) => a - b));
      expect([times[0], times.at(-1)], what).toEqual([0, 1]);
      const [first, last] = [way[0]!, way.at(-1)!];
      // Out of the picture or out of sight it may go back unseen.
      const unseen = (step: typeof first) => (step[5] ?? 1) === 0 || Math.abs(step[1]) > 160 || Math.abs(step[2]) > 95;
      if (!steady && !(unseen(first) || unseen(last))) expect(first.slice(1), what).toEqual(last.slice(1));
    }
  });
});
