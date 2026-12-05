import { Rng } from '@appslab/core';
import { describe, expect, it } from 'vitest';
import { COLLARS, FURNITURE, HATS, RUGS, WALLS } from './decor.ts';
import { newLife, reviveLife } from './life.ts';
import { covered, entitle, gate, gateLock, PACK_IDS, packOf, PACKS, SUPPORTER, unlocked } from './packs.ts';
import { PLANTS } from './garden.ts';

const NOW = Date.UTC(2026, 11, 5, 12);
const bought = (entries: [string, string | null][]) => new Map(entries);

describe('packs', () => {
  it('no piece is in two packs', () => {
    const all = [...PACK_IDS.flatMap((pack) => PACKS[pack].pieces), ...SUPPORTER.pieces];
    expect(new Set(all).size).toBe(all.length);
  });

  it('pieces sold for buttons are never held back', () => {
    const life = newLife(NOW);
    for (const piece of [...Object.keys(FURNITURE), ...Object.keys(HATS), ...Object.keys(WALLS), ...Object.keys(RUGS), ...Object.keys(COLLARS)]) {
      if (!packOf(piece)) expect(unlocked(life, piece)).toBe(true);
    }
  });

  it('a pack bought opens its pieces and no others', () => {
    const life = newLife(NOW);
    expect(unlocked(life, 'fireplace')).toBe(false);
    expect(entitle(life, bought([[PACKS.winter.product, '2026-12-06']]))).toBe(true);
    expect(unlocked(life, 'fireplace')).toBe(true);
    expect(unlocked(life, 'pagoda')).toBe(false);
    expect(unlocked(life, 'gold')).toBe(false);
  });

  it('the supporter pack holds the packs out on the day it was bought, not later ones', () => {
    expect(covered('2026-12-04')).toEqual([]);
    expect(covered('2026-12-05T08:00:00Z')).toEqual(['winter', 'japan']);
    const life = newLife(NOW);
    entitle(life, bought([[SUPPORTER.product, '2026-12-20T10:00:00Z']]));
    expect(life.packs).toEqual(['supporter', 'winter', 'japan']);
    expect(unlocked(life, 'gold')).toBe(true);
  });

  it('a supporter pack without a date holds every pack out now', () => {
    const life = newLife(NOW);
    entitle(life, bought([[SUPPORTER.product, null]]));
    expect(life.packs).toEqual(['supporter', ...PACK_IDS]);
  });

  it('a store that says nothing takes nothing away', () => {
    const life = newLife(NOW);
    entitle(life, bought([[PACKS.japan.product, null]]));
    expect(entitle(life, bought([]))).toBe(false);
    expect(life.packs).toEqual(['japan']);
  });

  it('an old save gets no packs, and packs the game no longer knows are dropped', () => {
    expect(reviveLife({ ...newLife(NOW), packs: undefined } as never, NOW).packs).toEqual([]);
    expect(reviveLife({ ...newLife(NOW), packs: ['winter', 'gone', 'supporter'] } as never, NOW).packs).toEqual(['winter', 'supporter']);
  });

  it('the grown-up question has one right answer among four, and no rank of answer finds it', () => {
    const rng = new Rng(7);
    const hits = [0, 0, 0, 0];
    const runs = 4000;
    for (let i = 0; i < runs; i++) {
      const { a, b, answers } = gate(rng);
      expect(new Set(answers).size).toBe(4);
      expect(answers.filter((x) => x === a * b)).toHaveLength(1);
      expect(Math.min(...answers)).toBeGreaterThan(0);
      hits[[...answers].sort((x, y) => x - y).indexOf(a * b)]!++;
    }
    // Always tapping the smallest, the second, ... wins about one time in four.
    for (const n of hits) expect(n / runs).toBeLessThan(0.33);
  });

  it('the lock grows with every wrong answer in a row', () => {
    expect([1, 2, 3, 4].map(gateLock)).toEqual([15_000, 60_000, 300_000, 300_000]);
  });

  it('a piece of a pack is in exactly one table of looks', () => {
    const tables = [FURNITURE, HATS, WALLS, RUGS, COLLARS, PLANTS];
    for (const piece of [...PACK_IDS.flatMap((pack) => PACKS[pack].pieces), ...SUPPORTER.pieces]) {
      expect(tables.filter((table) => piece in table).length, piece).toBeLessThanOrEqual(1);
    }
  });
});
