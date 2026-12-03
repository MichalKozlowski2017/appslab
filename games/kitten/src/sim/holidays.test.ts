import { expect, it } from 'vitest';
import { HOLIDAY_BUTTONS, holiday, unwrap } from './holidays.ts';
import { newLife } from './life.ts';

it('gives the santa hat on 6 December and buttons the year after', () => {
  const life = newLife(0);
  expect(holiday('2026-12-06', life, [])).toEqual({ id: 'mikolajki', key: '2026:mikolajki' });
  expect(holiday('2026-12-07', life, [])).toBeNull();
  expect(unwrap(life, 'mikolajki')).toMatchObject({ hat: 'santa', buttons: 0 });
  expect(life.decor.hat).toBe('santa');
  expect(unwrap(life, 'mikolajki').buttons).toBe(HOLIDAY_BUTTONS);
});

it('puts a tree up on Christmas Eve', () => {
  const life = newLife(0);
  unwrap(life, 'christmas');
  expect(life.decor.lamp).toBe('xmas-tree');
});

it('keeps a missed present for a few days, and only for a kitten that was there', () => {
  const life = newLife(0);
  life.at = life.born + 3 * 86_400_000;
  expect(holiday('2026-12-26', life, [])?.id).toBe('christmas');
  expect(holiday('2026-12-28', life, [])).toBeNull();
  expect(holiday('2027-01-01', life, ['2026:christmas'])?.id).toBe('new-year');
});

it('celebrates every month together once, however often the game is opened', () => {
  const life = newLife(0);
  const claimed: string[] = [];
  for (let hour = 0; hour < 95 * 24; hour += 12) {
    life.at = life.born + hour * 3_600_000;
    const due = holiday('2026-03-08', life, claimed);
    if (due) claimed.push(due.key);
  }
  expect(claimed).toEqual(['birthday:1', 'birthday:2', 'birthday:3']);
});
