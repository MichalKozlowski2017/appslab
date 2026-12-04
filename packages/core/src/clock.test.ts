import { expect, it } from 'vitest';
import { moments } from './clock.ts';

it('finds every moment of a save, also in lists and as text', () => {
  const at = Date.UTC(2026, 5, 10);
  expect(moments({ coins: 900, name: 'Mia', seen: at, wish: null, days: [{ day: '2026-06-10' }] })).toEqual([['save.seen', at], ['save.days.0.day', at]]);
});
