import { describe, expect, it } from 'vitest';
import { Rng } from '@appslab/core';
import { type DictEntry, LetterIndex } from './dictionary.ts';
import { ghostActivityAt, ghostSheetAt, makeSheetGhost, planSheetGhost } from './ghost.ts';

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


describe('ghost activity', () => {
  const indexes = [0, 1].map(() => new LetterIndex('city', 'K', CITIES));
  const profile = { knows: 0.7, breadth: 4, think: [1, 3] as [number, number], speed: 4 };

  it('the plan gives the same stamps as makeSheetGhost, and its goes follow each other without gaps', () => {
    const { stamps, steps } = planSheetGhost(indexes, new Rng(9), profile, 30);
    // Pinned from the version before the plan existed: the same seed must give the same opponent (?seed= replays).
    expect(makeSheetGhost(indexes, new Rng(9), profile, 30).map((s) => `${s.column} ${s.answer.name} ${s.at.toFixed(3)}`)).toEqual([
      '0 Kraków 6.379',
      '1 Kalisz 10.468',
      '0 Kalisz 14.713',
      '1 Kutno 19.307',
      '0 Kutno 23.733',
    ]);
    expect(stamps).toEqual(makeSheetGhost(indexes, new Rng(9), profile, 30));
    expect(steps[0]!.from).toBe(0);
    for (let i = 1; i < steps.length; i++) expect(steps[i]!.from).toBeCloseTo(steps[i - 1]!.to);
    expect(steps.filter((s) => s.stamped)).toHaveLength(stamps.length);
    for (const s of steps.filter((x) => x.stamped)) expect(stamps.some((t) => t.at === s.to && t.answer === s.answer)).toBe(true);
  });

  it('thinks, then types letter by letter (the round letter first), and is idle after its last go', () => {
    const { steps } = planSheetGhost(indexes, new Rng(9), profile, 30);
    const typed = steps.find((s) => s.typeFrom !== null)!;
    expect(ghostActivityAt(steps, typed.from + 0.001)).toEqual({ kind: 'think', column: typed.column, since: typed.from });
    const start = ghostActivityAt(steps, typed.typeFrom! + 0.001);
    expect(start).toMatchObject({ kind: 'type', column: typed.column, typed: 1, letters: typed.answer!.name.length });
    const end = ghostActivityAt(steps, typed.to - 0.001);
    expect(end.kind === 'type' && end.typed).toBe(typed.answer!.name.length - 1);
    expect(ghostActivityAt(steps, steps.at(-1)!.to + 1)).toEqual({ kind: 'idle' });
  });
});
