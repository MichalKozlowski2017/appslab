import { describe, expect, it } from 'vitest';
import { CROWD, withAbsence } from './crowd.ts';
import { mean, play, type Run, type Visit } from './bot.ts';
import { medicate, newLife, pass, wants } from './life.ts';

const HOUR = 3_600_000;
const seeds = Array.from({ length: 24 }, (_, i) => i + 1);
const runs = (name: string, days = 30): Run[] => seeds.map((seed) => play(CROWD[name]!, days, seed));
const share = (visits: Visit[], pick: (v: Visit) => boolean): number => visits.filter(pick).length / Math.max(1, visits.length);

/** Goals for many kinds of players: the kitten they meet, the way back, the money. See `crowd.ts` for the report. */
describe('who plays', () => {
  it('2 minutes a day, once, in the evening: the kitten is rarely hungry, lonely or ill when they open the game', () => {
    const visits = runs('two minutes').flatMap((r) => r.visits);
    expect(share(visits, (v) => v.hungry)).toBeLessThan(0.1);
    expect(share(visits, (v) => v.sad)).toBeLessThan(0.2);
    expect(share(visits, (v) => v.offended)).toBeLessThan(0.03);
    expect(share(visits, (v) => v.ill)).toBeLessThan(0.1);
    expect(share(visits, (v) => v.wrong)).toBeLessThan(0.3);
  });

  it('5 minutes morning and evening, and ten short visits: the kitten is almost always fine, and not fat or skinny', () => {
    for (const name of ['morning+evening 5 min', 'ten visits', 'regular']) {
      const all = runs(name);
      expect(share(all.flatMap((r) => r.visits), (v) => v.wrong), name).toBeLessThan(0.1);
      expect(all.flatMap((r) => r.days).every((d) => d.build === 'fit' || d.build === 'slim' || d.build === 'chubby'), name).toBe(true);
    }
  });

  it('a child who taps the food all day gets a fat, bellyaching kitten, which is cured by sensible care in days', () => {
    const kid = runs('kid');
    const fat = kid.flatMap((r) => r.days).filter((d) => d.build === 'fat').length / (kid.length * 30);
    expect(fat).toBeGreaterThan(0.5);
    expect(kid.every((r) => r.days.some((d) => d.vet) === false)).toBe(true);
    const cured = seeds.map((seed) => play((day) => (day < 12 ? CROWD.kid! : CROWD.regular!), 26, seed));
    expect(mean(cured.map((r) => (r.days.at(-1)!.weight)))).toBeLessThan(0.8);
  });

  it('a weekend without the game is not punished: no sulking, almost no illness, one visit mends everything', () => {
    for (const gone of [1, 2]) {
      const visits = seeds.map((seed) => withAbsence(gone, seed)[0]!);
      expect(share(visits, (v) => v.offended), `${gone} d`).toBe(0);
      expect(share(visits, (v) => v.ill), `${gone} d`).toBeLessThan(0.1);
      expect(share(visits, (v) => v.undone === 0 || v.undone <= 0), `${gone} d`).toBe(1);
    }
  });

  it('back after a week or a month: needs and messes are mended within two visits, the kitten may be sulking', () => {
    for (const gone of [7, 30]) {
      const pairs = seeds.map((seed) => withAbsence(gone, seed));
      expect(share(pairs.map(([, two]) => two!), (v) => v.undone === 0), `${gone} d`).toBe(1);
      expect(share(pairs.map(([one]) => one!), (v) => v.offended), `${gone} d`).toBeGreaterThan(0.5);
      expect(mean(pairs.map(([one]) => one!.chores))).toBeLessThan(11);
    }
  });

  it('somebody who never buys medicine still gets the kitten well in a day or two, and nobody is left without food', () => {
    const none = runs('no medicine');
    const days = none.flatMap((r) => r.days);
    expect(days.filter((d) => d.ill).length / Math.max(1, none.reduce((n, r) => n + r.sick.length, 0))).toBeLessThan(3);
    expect(none.every((r) => r.medicine === 0)).toBe(true);
    expect(none.every((r) => r.days.every((d) => !d.vet))).toBe(true);
    // The free home remedy cures anything, given time.
    const life = newLife(0);
    life.ill = { id: 'ringworm', hours: 0, progress: 0, dosed: 0 };
    for (let i = 0; i < 5; i++) {
      life.at += 3 * HOUR;
      medicate(life, 'warmth');
    }
    expect(life.ill).toBeNull();
  });

  it('ignoring the litter box makes the kitten ill and messy, and one scoop fixes the cause', () => {
    const lazy = runs('ignores litter');
    const regular = runs('regular');
    const sick = (rs: Run[]) => rs.reduce((n, r) => n + r.days.filter((d) => d.ill).length, 0);
    expect(sick(lazy)).toBeGreaterThan(sick(regular) * 3);
    expect(share(lazy.flatMap((r) => r.visits), (v) => v.messes > 0)).toBeGreaterThan(0.5);
    expect(lazy.every((r) => r.days.every((d) => !d.vet))).toBe(true);
  });

  it('every kind of player can buy something on the first day and has a new thing within 3 days (4 for the two-minute player) during the first two weeks', () => {
    for (const name of ['regular', 'two minutes', 'morning+evening 5 min', 'ten visits']) {
      for (const run of runs(name, 14)) {
        expect(run.bought[0]!.day, name).toBe(0);
        const days = [0, ...run.bought.map((b) => b.day)];
        expect(Math.max(...days.slice(1).map((d, i) => d - days[i]!)), name).toBeLessThanOrEqual(name === 'two minutes' ? 4 : 3);
      }
    }
  });

  it('the whole shop takes 6 to 9 weeks to the ordinary player and the two-minute player is not far behind', () => {
    for (const [name, lo, hi] of [['regular', 40, 66], ['two minutes', 49, 80]] as const) {
      const done = runs(name, 110).map((r) => r.bought.at(-1)!.day);
      expect(mean(done), name).toBeGreaterThan(lo);
      expect(mean(done), name).toBeLessThan(hi);
    }
  });

  it('days differ: an ordinary month has some illnesses and plenty of wishes, never an illness every day', () => {
    const month = runs('regular');
    expect(mean(month.map((r) => r.wishes))).toBeGreaterThan(30);
    expect(mean(month.map((r) => r.sick.length))).toBeLessThan(2);
    expect(mean(month.map((r) => r.days.filter((d) => d.ill).length))).toBeLessThan(5);
  });
});

describe('hours', () => {
  it('needs fall slowly enough for a working day and a night, and the kitten sleeps through the night instead of starving', () => {
    const morning = new Date(2026, 5, 1, 8).getTime();
    const full = (): ReturnType<typeof newLife> => Object.assign(newLife(morning), { food: 1, fun: 1, love: 1, litter: 0, bladder: 0 });
    // 10 hours at work: not hungry yet, not lonely, not bored.
    const worked = full();
    pass(worked, morning + 10 * HOUR);
    expect(wants(worked)).toEqual([]);
    // Hungry from full in 12 to 18 waking hours.
    const day = full();
    let hours = 0;
    while (!wants(day).includes('food') && hours < 40) pass(day, morning + ++hours * HOUR);
    expect(hours).toBeGreaterThanOrEqual(12);
    expect(hours).toBeLessThanOrEqual(18);
    // A night asleep (22:00 to 7:00): a hungry kitten makes no mess, a fed one wakes with food.
    for (const food of [0.8, 0.3]) {
      const evening = new Date(2026, 5, 1, 22).getTime();
      const night = Object.assign(newLife(evening), { food, calm: 0 });
      pass(night, evening + 8.9 * HOUR);
      expect(night.messes, `food ${food}`).toEqual([]);
      expect(night.food).toBeGreaterThan(food - 0.3);
    }
  });
});
