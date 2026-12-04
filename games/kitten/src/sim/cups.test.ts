import { Rng } from '@appslab/core';
import { expect, it } from 'vitest';
import { Cups, CUPS } from './cups.ts';

/** Until the player has to choose or the game is over. */
function wait(cups: Cups): void {
  for (let i = 0; i < 3000 && cups.phase !== 'pick' && !cups.over; i++) cups.update(1 / 60);
}

it('who follows the mouse wins every round, and the cups stay on their three places', () => {
  const cups = new Cups(new Rng(4));
  for (let round = 1; round <= 15; round++) {
    wait(cups);
    expect(Array.from({ length: CUPS }, (_, i) => cups.at(i).x).sort((a, b) => a - b)).toEqual([-0.46, 0, 0.46]);
    expect(cups.pick(cups.mouse)).toBe(true);
    expect(cups.score).toBe(round);
  }
});

it('a cup never jumps: it moves the same way a hand would', () => {
  const cups = new Cups(new Rng(9));
  let last = [0, 1, 2].map((i) => cups.at(i).x);
  while (cups.phase !== 'pick') {
    cups.update(1 / 60);
    const now = [0, 1, 2].map((i) => cups.at(i).x);
    now.forEach((x, i) => expect(Math.abs(x - last[i]!)).toBeLessThan(0.12));
    last = now;
  }
});

it('one mistake is forgiven, the second ends the game, and the mouse is shown', () => {
  const cups = new Cups(new Rng(2));
  for (const last of [false, true]) {
    wait(cups);
    expect(cups.over).toBe(false);
    expect(cups.pick((cups.mouse + 1) % CUPS)).toBe(false);
    expect(cups.pick(cups.mouse)).toBe(false);
    for (let i = 0; i < 60; i++) cups.update(1 / 60);
    expect(cups.at(cups.mouse).up).toBe(1);
    wait(cups);
    expect(cups.over).toBe(last);
  }
  expect(cups.score).toBe(0);
});
