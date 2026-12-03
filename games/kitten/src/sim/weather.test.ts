import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { skyAt, VIEWS } from './weather.ts';

test('a winter afternoon gets dark long before a summer one', () => {
  expect(skyAt(new Date(2026, 11, 15, 18)).view).toBe('snow-night');
  expect(skyAt(new Date(2026, 5, 15, 18)).day).toBe(1);
});

test('the weather holds all day and snow falls only in winter', () => {
  for (let i = 0; i < 365; i++) {
    const morning = skyAt(new Date(2026, 0, 1 + i, 10)).view;
    expect(skyAt(new Date(2026, 0, 1 + i, 13)).view).toBe(morning);
    if (morning === 'garden-snow') expect([0, 1, 11]).toContain(new Date(2026, 0, 1 + i).getMonth());
  }
});

test('the drawn weather stays the same for a given day', () => {
  const views = Array.from({ length: 8 }, (_, i) => skyAt(new Date(2026, 11, 1 + i, 11)).view);
  expect(views.map((v) => v === 'garden-snow')).toEqual([true, false, true, true, true, true, false, false]);
});

test('there is a picture for every view', () => {
  for (const view of VIEWS) expect(existsSync(new URL(`../../public/art/${view}.webp`, import.meta.url)), view).toBe(true);
});
