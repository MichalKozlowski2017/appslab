import { expect, it } from 'vitest';
import { MOST_BUTTONS, reward } from './arcade.ts';
import { newLife, reviveLife } from './life.ts';

const NOW = new Date(2026, 11, 4, 12).getTime();

it('pays only so much in a day and keeps a record for each game', () => {
  const life = newLife(NOW);
  const { buttons } = life;
  expect(reward(life, 'fish', 37, NOW)).toEqual({ buttons: 3, best: 37, record: true });
  expect(reward(life, 'fish', 30, NOW)).toEqual({ buttons: 2, best: 37, record: false });
  expect(reward(life, 'cups', 8, NOW)).toEqual({ buttons: 1, best: 8, record: true });
  expect(life.buttons).toBe(buttons + MOST_BUTTONS);
  expect(reward(life, 'fish', 12, NOW + 24 * 3_600_000).buttons).toBe(1);
});

it('an old save has no record yet', () => {
  const old = { ...newLife(NOW), arcade: undefined };
  expect(reward(reviveLife(old, NOW), 'fish', 12, NOW).record).toBe(true);
});
