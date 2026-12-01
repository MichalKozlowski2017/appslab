import { describe, expect, it } from 'vitest';
import { Rng } from '@appslab/core';
import { type DictEntry, LetterIndex } from './dictionary.ts';
import { ghostSheetAt, makeSheetGhost } from './ghost.ts';

const CITIES: DictEntry[] = [
  { n: 'Kraków', p: 370 },
  { n: 'Kalisz', p: 150 },
  { n: 'Kutno', p: 150 },
  { n: 'Koło', p: 80 },
];

describe('ghost', () => {
  it('on the open sheet: one word per column first, then extras, never twice, in time order within the minute', () => {
    const indexes = [0, 1, 2].map(() => new LetterIndex('city', 'K', CITIES));
    const stamps = makeSheetGhost(indexes, new Rng(5), { knows: 1, breadth: 4, think: [1, 2], speed: 5 }, 60);
    expect(stamps.slice(0, 3).map((s) => s.column)).toEqual([0, 1, 2]);
    const times = stamps.map((s) => s.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(Math.max(...times)).toBeLessThanOrEqual(60);
    for (let c = 0; c < 3; c++) {
      const words = stamps.filter((s) => s.column === c).map((s) => s.answer.name);
      expect(new Set(words).size).toBe(words.length);
      // Breadth 4 and four cities: it runs out of known words before the minute is over.
      expect(words.length).toBe(4);
    }
    expect(makeSheetGhost(indexes, new Rng(5), { knows: 1, breadth: 4, think: [1, 2], speed: 5 }, 60)).toEqual(stamps);
    const half = ghostSheetAt(stamps, 3, stamps[4]!.at);
    expect(half.flat()).toHaveLength(5);
  });
});

