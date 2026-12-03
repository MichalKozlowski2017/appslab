import { expect, it } from 'vitest';
import { newLife, reviveLife } from './life.ts';
import { award, count, progress, STICKER_PAY } from './stickers.ts';

const NOW = Date.UTC(2026, 11, 4, 12);

it('a sticker is given and paid once', () => {
  const life = newLife(NOW);
  expect(award(life)).toBeNull();
  count(life, 'bath');
  const { buttons } = life;
  expect(award(life)).toBe('bath');
  expect(award(life)).toBeNull();
  expect(life.buttons).toBe(buttons + STICKER_PAY);
});

it('an old save catches up one sticker at a time', () => {
  const life = reviveLife({ born: NOW - 8 * 86_400_000, at: NOW, tricks: { paw: 3, spin: 3, jump: 3 } }, NOW);
  expect([award(life), award(life), award(life)]).toEqual(['week', 'tricks', null]);
  expect(progress(life, 'month')).toBeCloseTo(8 / 30);
});
