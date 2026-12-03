import { Rng } from '@appslab/core';
import { expect, test } from 'vitest';
import { newLife } from './life.ts';
import { choices, dream, fulfil, WISH_PAY } from './wishes.ts';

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
