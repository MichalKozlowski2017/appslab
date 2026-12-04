import { expect, it } from 'vitest';
import { furnish, party, PARTY } from './decor.ts';
import { newLife } from './life.ts';

it('a rug bought once fits every room, and the bedroom shows it instead of the cat rug', () => {
  const life = newLife(0);
  life.buttons = 20;
  expect(furnish(life, 'rug-cat', 'rug-cat', 10)).toBe(true);
  expect(furnish(life, 'rug-living', 'honey', 9, 'rug')).toBe(true);
  expect(furnish(life, 'rug-bedroom', 'honey', 9, 'rug')).toBe(true);
  expect(life.buttons).toBe(1);
  expect(life.decor).toEqual({ 'rug-living': 'honey', 'rug-bedroom': 'honey' });
  expect(furnish(life, 'rug-cat', 'rug-cat', 10)).toBe(true);
  expect(furnish(life, 'rug-kitchen', 'sky', 9, 'rug')).toBe(false);
});

it('a party costs buttons every time and nothing without them', () => {
  const life = newLife(0);
  life.buttons = PARTY.balloons * 2 + 1;
  expect([party(life, 'balloons'), party(life, 'balloons'), party(life, 'balloons')]).toEqual([true, true, false]);
  expect(life.buttons).toBe(1);
});
