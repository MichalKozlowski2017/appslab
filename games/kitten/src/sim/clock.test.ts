import { moments, Rng } from '@appslab/core';
import { expect, it } from 'vitest';
import { age, height, newLife, pass, payday, reviveLife } from './life.ts';
import { dream, fulfil } from './wishes.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = new Date(2026, 5, 10, 9).getTime();

/** A day of play while the clock was wrong. */
function played(at: number) {
  const life = newLife(at);
  payday(life, at);
  fulfil(life, dream(life, at, new Rng(1))!, at);
  Object.assign(life, { vetUntil: at + 20 * HOUR, cone: at + 44 * HOUR, petals: at + DAY, bye: at, ill: { id: 'fleas', hours: 2, progress: 0, dosed: at, warmed: at } });
  return life;
}

// A day, a month or years ahead, then back to the real time: in the open game, and after a restart.
for (const ahead of [DAY, 30 * DAY, 900 * DAY]) {
  for (const restart of [false, true]) {
    it(`no date of the save stays in the future: ${ahead / DAY} days ahead${restart ? ', after a restart' : ''}`, () => {
      let life = played(NOW + ahead);
      if (restart) life = reviveLife(JSON.parse(JSON.stringify(life)), NOW);
      pass(life, NOW);
      expect(moments(life).filter(([, at]) => at > NOW + DAY)).toEqual([]);
      expect(age(life)).toBeGreaterThanOrEqual(0);
      expect(height(life)).toBeGreaterThan(0);

      // The game asks for the pay whenever it is opened.
      payday(life, NOW);
      const later = NOW + 2 * DAY;
      pass(life, later);
      expect(payday(life, later)).toBeGreaterThan(0);
      Object.assign(life, { ill: null, vetUntil: 0 });
      expect(dream(life, later, new Rng(2))).not.toBeNull();
    });
  }
}
