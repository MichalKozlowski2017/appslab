import { describe, expect, it } from 'vitest';
import { Rng } from '@appslab/core';
import { type DictEntry, LetterIndex } from './dictionary.ts';
import { ghostScore, ghostVariantOf, makeGhost } from './ghost.ts';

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
  });

  it('the test variant rotates A, B, C day by day', () => {
    const v = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map(ghostVariantOf);
    expect(new Set(v.slice(0, 3)).size).toBe(3);
    expect(v[3]).toBe(v[0]);
  });
});
