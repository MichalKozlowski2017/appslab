import { moments } from '@appslab/core';
import { expect, it } from 'vitest';
import { newSave, visit } from './save.ts';

const DAY = 86_400_000;
const NOW = new Date(2026, 5, 10, 9).getTime();

/** A day of play while the clock was wrong. Do here everything that writes a date into the save. */
function played(at: number) {
  const save = newSave(at);
  visit(save, at);
  return save;
}

// A day, a month or years ahead, then back to the real time: in the open game, and after a restart.
for (const ahead of [DAY, 30 * DAY, 900 * DAY]) {
  for (const restart of [false, true]) {
    it(`no date of the save stays in the future: ${ahead / DAY} days ahead${restart ? ', after a restart' : ''}`, () => {
      let save = played(NOW + ahead);
      if (restart) save = JSON.parse(JSON.stringify(save));
      visit(save, NOW);
      expect(moments(save).filter(([, at]) => at > NOW)).toEqual([]);
    });
  }
}
