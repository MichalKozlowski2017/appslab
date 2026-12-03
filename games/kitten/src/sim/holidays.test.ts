import { expect, it } from 'vitest';
import { HOLIDAY_BUTTONS, holiday, unwrap } from './holidays.ts';
import { newLife } from './life.ts';

it('gives the santa hat on 6 December and buttons the year after', () => {
  const life = newLife(0);
  expect(holiday('2026-12-06', life)).toBe('mikolajki');
  expect(holiday('2026-12-07', life)).toBeNull();
  expect(unwrap(life, 'mikolajki')).toMatchObject({ hat: 'santa', buttons: 0 });
  expect(life.decor.hat).toBe('santa');
  expect(unwrap(life, 'mikolajki').buttons).toBe(HOLIDAY_BUTTONS);
});

it('puts a tree up on Christmas Eve', () => {
  const life = newLife(0);
  unwrap(life, 'christmas');
  expect(life.decor.lamp).toBe('xmas-tree');
});
