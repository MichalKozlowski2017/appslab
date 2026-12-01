import { describe, expect, it } from 'vitest';
import { Rng } from '@appslab/core';
import { type DictEntry, LetterIndex } from './dictionary.ts';
import { ghostScore, ghostSheetAt, makeGhost, makeSheetGhost } from './ghost.ts';

const CITIES: DictEntry[] = [
  { n: 'Kraków', p: 370 },
  { n: 'Kalisz', p: 150 },
  { n: 'Kutno', p: 150 },
  { n: 'Koło', p: 80 },
];

describe('ghost', () => {
  it('stamps columns one after another within the round, popular answers first', () => {
    const indexes = [0, 1, 2, 3].map(() => new LetterIndex('city', 'K', CITIES));
    const ghost = makeGhost(indexes, new Rng(7), { knows: 1, breadth: 4, think: [2, 2], speed: 4 });
    const times = ghost.columns.map((c) => c.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(ghost.columns.every((c) => c.answer)).toBe(true);
    expect(ghost.filledAt).toBe(times[3]);
    expect(ghost.filledAt).toBeLessThan(60);
  });

  it('a ghost that does not know a column leaves it empty and never fills the sheet', () => {
    const indexes = [0, 1].map(() => new LetterIndex('city', 'K', CITIES));
    const ghost = makeGhost(indexes, new Rng(1), { knows: 0, breadth: 4, think: [2, 2], speed: 4 });
    expect(ghost.columns.every((c) => c.answer === null && c.at === Infinity)).toBe(true);
    expect(ghost.filledAt).toBe(Infinity);
    expect(ghostScore(ghost, () => 50, 60, true)).toBe(0);
  });

  it('is the same for the same seed (repeatable playtests)', () => {
    const indexes = [0, 1, 2].map(() => new LetterIndex('city', 'K', CITIES));
    expect(makeGhost(indexes, new Rng(3))).toEqual(makeGhost(indexes, new Rng(3)));
  });

  it('scores like the player, with the speed bonus of a full sheet', () => {
    const indexes = [0, 1].map(() => new LetterIndex('city', 'K', CITIES));
    const ghost = makeGhost(indexes, new Rng(2), { knows: 1, breadth: 1, think: [5, 5], speed: 5 });
    expect(ghostScore(ghost, () => 60, 60, true)).toBe(120 + Math.floor(60 - ghost.filledAt));
    expect(ghostScore(ghost, () => 60, 60, false)).toBe(120);
    // The round ended before its second stamp: one stamp, no bonus.
    const first = ghost.columns[0]!.at;
    expect(ghostScore(ghost, () => 60, 60, true, first + 0.01)).toBe(60);
  });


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

