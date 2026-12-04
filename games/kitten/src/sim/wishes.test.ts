import { Rng } from '@appslab/core';
import { expect, test } from 'vitest';
import { LITTER_FULL, newLife } from './life.ts';
import { choices, dream, fulfil, settled, WISH_PAY, wishNow } from './wishes.ts';

const START = new Date(2026, 5, 1, 9).getTime();
const HOUR = 3_600_000;

test('one wish at a time, three a day, each paid once', () => {
  const life = newLife(START);
  const rng = new Rng(3);
  let granted = 0;
  for (let t = START; t < START + 12 * HOUR; t += 5 * 60_000) {
    const id = dream(life, t, rng);
    if (!id) continue;
    expect(dream(life, t, rng)).toBeNull();
    expect(fulfil(life, id, t)).toBe(true);
    expect(fulfil(life, id, t)).toBe(false);
    granted++;
  }
  expect(granted).toBe(3);
  expect(life.buttons).toBe(10 + 3 * WISH_PAY);
});

test('asks only for what is possible', () => {
  const life = newLife(START);
  expect(choices(life)).not.toContain('piano');
  life.decor.aquarium = 'piano';
  expect(choices(life)).toContain('piano');
  expect(choices(life)).not.toContain('aquarium');
  life.weight = 2;
  for (const high of ['tree-top', 'fridge', 'tunnel', 'treat'] as const) expect(choices(life)).not.toContain(high);
  life.ill = { id: 'cold' } as typeof life.ill;
  expect(dream(life, START, new Rng(1))).toBeNull();
});

test('a clock set back does not stop the wishes', () => {
  const life = newLife(START);
  life.wish.next = START + 40 * 24 * HOUR;
  expect(dream(life, START, new Rng(1))).not.toBeNull();
});

test('a wish that became impossible makes room for another', () => {
  const life = newLife(START);
  life.decor.aquarium = 'aquarium';
  life.wish.id = 'aquarium';
  expect(dream(life, START, new Rng(1))).toBeNull();
  life.decor.aquarium = 'piano';
  expect(dream(life, START, new Rng(1))).not.toBeNull();
  expect(life.wish.id).not.toBe('aquarium');
});

test('a goodbye only when nothing is left to do', () => {
  const life = newLife(START);
  Object.assign(life, { food: 1, fun: 0.8, love: 0.8, litter: 0 });
  // Two wishes wait in the first visit.
  expect(settled(life, START)).toBe(false);
  for (let i = 0; i < 2; i++) fulfil(life, dream(life, START + i * HOUR, new Rng(i))!, START + i * HOUR);
  expect(settled(life, START + HOUR)).toBe(true);
  expect(settled({ ...life, food: 0.2 }, START + HOUR)).toBe(false);
  expect(settled({ ...life, messes: ['paper'] }, START + HOUR)).toBe(false);
});

test('no goodbye while something would make it ill', () => {
  const life = newLife(START);
  Object.assign(life, { food: 1, fun: 0.8, love: 0.8, litter: 0 });
  life.wish.next = START + 24 * HOUR;
  expect(settled(life, START)).toBe(true);
  expect(settled({ ...life, bowl: { kind: 'wet', amount: 0.6, age: 13 } }, START)).toBe(false);
  expect(settled({ ...life, bowl: { kind: 'wet', amount: 0.6, age: 1 } }, START)).toBe(true);
  expect(settled({ ...life, wet: 0.4 }, START)).toBe(false);
  expect(settled({ ...life, dirt: 0.7 }, START)).toBe(false);
  expect(settled({ ...life, coat: 0.1 }, START)).toBe(false);
  expect(settled({ ...life, litter: LITTER_FULL - 1 }, START)).toBe(false);
  expect(settled({ ...life, risk: { cold: 0.95 } }, START)).toBe(false);
});

test('a dandelion always makes a wish come true, also two in a row and when the next wish is due or far away', () => {
  for (const next of [-5, 0, 11 * 3_600_000]) {
    const life = newLife(0);
    life.wish.next = next;
    const before = life.buttons;
    for (let i = 0; i < 2; i++) expect(fulfil(life, wishNow(life, 0, new Rng(i))!, 0)).toBe(true);
    expect(life.buttons).toBe(before + 2 * WISH_PAY);
  }
});
