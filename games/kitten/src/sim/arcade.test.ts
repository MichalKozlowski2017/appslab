import { expect, it } from 'vitest';
import { MOST_BUTTONS, reward } from './arcade.ts';
import { newLife, payday, reviveLife } from './life.ts';

const DAY = 24 * 3_600_000;
const NOW = new Date(2026, 11, 4, 12).getTime();

it('pays only so much until the next payday and keeps a record for each game', () => {
  const life = newLife(NOW);
  payday(life, NOW);
  const { buttons } = life;
  expect(reward(life, 'fish', 25)).toEqual({ buttons: 2, best: 25, record: true });
  expect(reward(life, 'fish', 13)).toEqual({ buttons: 1, best: 25, record: false });
  expect(reward(life, 'cups', 8)).toEqual({ buttons: 1, best: 8, record: true });
  expect(life.buttons).toBe(buttons + MOST_BUTTONS);
  // The clock put back does not help.
  payday(life, NOW - DAY);
  expect(reward(life, 'fish', 12).buttons).toBe(0);
  payday(life, NOW + DAY);
  expect(reward(life, 'fish', 12).buttons).toBe(1);
});

it('takes nothing back from a save over the limit', () => {
  const life = newLife(NOW);
  life.arcade.paid = MOST_BUTTONS + 2;
  expect(reward(life, 'fish', 36).buttons).toBe(0);
});

it('an old save has no record yet', () => {
  const old = { ...newLife(NOW), arcade: undefined };
  expect(reward(reviveLife(old, NOW), 'fish', 12).record).toBe(true);
});
