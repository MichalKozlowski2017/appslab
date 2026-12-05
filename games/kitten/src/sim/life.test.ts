import { describe, expect, it } from 'vitest';
import { chores, keep, KEEPERS, mean, play, PLAYERS, SHOP_TOTAL } from './bot.ts';
import { ILLNESSES, REMEDIES, type Remedy, sign } from './health.ts';
import { isWet } from './weather.ts';
import { bite, build, buy, dry, EFFORT, exercise, FOODS, frolic, giveTreat, height, hush, LITTER_FULL, measure, medicate, mood, newLife, pass, payday, playful, relieve, reviveLife, ROUND, run, scoop, serve, STURDY_HOURS, tidy, wants, wash, willEat, wreck } from './life.ts';

const HOUR = 3_600_000;
const START = new Date(2026, 5, 1, 9).getTime();

/** Goals from docs/kotek.md ("Ekosystem kotka"), checked with the visit bot (event-level play). */
describe('balance goals', () => {
  const seeds = Array.from({ length: 20 }, (_, i) => i + 1);

  it('an ordinary player (2-3 visits, dry food, a minute or two of play) keeps the kitten fit, tidy and healthy', () => {
    for (const seed of seeds) {
      const run = play(PLAYERS.regular, 30, seed);
      expect(run.days.every((d) => d.build === 'fit')).toBe(true);
      // At most one mess in a few days, an illness no more than every 10 days, and never the vet.
      expect(run.days.reduce((sum, d) => sum + d.messes, 0)).toBeLessThanOrEqual(6);
      expect(run.sick.length).toBeLessThanOrEqual(3);
      expect(run.days.some((d) => d.vet)).toBe(false);
    }
  });

  it('every ordinary visit has something to do, and almost none is too much', () => {
    const visits = seeds.flatMap((seed) => play(PLAYERS.regular, 30, seed).visits);
    expect(visits.filter((v) => v.chores === 0).length / visits.length).toBeLessThan(0.06);
    expect(visits.filter((v) => v.chores >= 2 && v.chores <= 3).length / visits.length).toBeGreaterThan(0.6);
    expect(visits.filter((v) => v.chores >= 5).length / visits.length).toBeLessThan(0.1);
    expect(mean(visits.map((v) => v.chores))).toBeGreaterThan(1.9);
    expect(mean(visits.map((v) => v.chores))).toBeLessThan(3.4);
  });

  it('five meals and no play make a chubby kitten in two days and a fat one in about four', () => {
    const { days } = play(PLAYERS.spoiling, 6, 1);
    expect(days[0]!.build).toBe('fit');
    expect(days[1]!.build).toBe('chubby');
    expect(days[2]!.build).toBe('chubby');
    expect(days[3]!.build).toBe('fat');
  });

  it('slimming down takes four to six days of sensible care, not one long session', () => {
    const sensible = { ...PLAYERS.regular, visits: [8, 14, 20].map((at) => ({ at, chance: 1 })), minutes: [2, 2] as [number, number], toys: ['wand' as const] };
    let fatDay = -1;
    const { days } = play((day, life) => {
      if (fatDay < 0 && life.weight >= 1.2) fatDay = day;
      return fatDay >= 0 ? sensible : PLAYERS.spoiling;
    }, 16, 3);
    const top = days.reduce((best, d, i) => (d.weight > days[best]!.weight ? i : best), 0);
    const back = days.findIndex((d, i) => i > top && d.weight < 0.5);
    expect(back - top).toBeGreaterThanOrEqual(4);
    expect(back - top).toBeLessThanOrEqual(6);
  });

  it('a long session is worth it but tires the kitten out: it is not days of exercise in one go', () => {
    const fresh = newLife(START);
    const long = newLife(START);
    for (const life of [fresh, long]) life.weight = 1.6;
    const burst = (life: typeof fresh, minutes: number) => {
      for (let m = 0; m < minutes; m++) for (let i = 0; i < 10; i++) exercise(life, EFFORT.land), i < 6 && exercise(life, EFFORT.catch);
    };
    burst(fresh, 2);
    burst(long, 20);
    const twoMinutes = 1.6 - fresh.weight;
    const twentyMinutes = 1.6 - long.weight;
    expect(twentyMinutes).toBeGreaterThan(twoMinutes);
    // Ten times the time, not even four times the effect, and under two days of sensible slimming.
    expect(twentyMinutes).toBeLessThan(twoMinutes * 4);
    expect(twentyMinutes).toBeLessThan(0.5);
    expect(long.tired).toBeGreaterThan(0.9);
    // It no longer wants play at once, but not for three days either.
    pass(long, START + 20 * HOUR, false);
    expect(long.fun).toBeGreaterThan(0.28);
    pass(long, START + 3 * 24 * HOUR, false);
    expect(long.fun).toBeLessThan(0.28);
  });

  it('a careless keeper finds up to three messes and an offended kitten, and two visits mend it', () => {
    for (const seed of seeds) {
      const run = play(PLAYERS.careless, 30, seed);
      expect(Math.max(...run.days.map((d) => d.messes), run.life.messes.length)).toBeLessThanOrEqual(3);
      expect(run.days.some((d) => d.mood === 'offended')).toBe(true);
      expect(run.days.some((d) => d.vet)).toBe(false);
      const ordinary = { ...PLAYERS.regular, visits: [{ at: 7, chance: 1 }] };
      play(ordinary, 1, seed, run.life.at + 2 * HOUR, run.life);
      play(ordinary, 1, seed + 1, run.life.at + 12 * HOUR, run.life);
      expect(run.life.messes).toEqual([]);
      expect(wants(run.life)).toEqual([]);
    }
  });

  it('ten days away punish nothing: at most three messes, no vet, no hunger of the weight', () => {
    for (const seed of seeds) {
      const run = play(PLAYERS.regular, 7, seed);
      const gone = run.life.at + 10 * 24 * HOUR;
      pass(run.life, gone);
      expect(run.life.messes.length).toBeLessThanOrEqual(3);
      expect(run.life.vetUntil).toBeLessThanOrEqual(gone);
      expect(run.life.weight).toBeGreaterThan(-1.2);
    }
  });

  it('the first five minutes have something to do for each of the four needs, and an hour and a night change things', () => {
    const evening = new Date(2026, 5, 1, 19).getTime();
    const life = newLife(evening);
    const first = chores(life);
    expect([first.food, first.litter, first.fun, first.love]).toEqual([true, true, true, true]);
    expect(life.litter).toBeGreaterThanOrEqual(1);
    expect(life.litter).toBeLessThanOrEqual(2);
    serve(life, 'dry');
    bite(life, 1);
    while (life.litter > 0) scoop(life);
    exercise(life, EFFORT.catch);
    pass(life, evening + HOUR);
    // The kitten used the litter box in the meantime: something to see.
    expect(life.litter).toBeGreaterThan(0);
    pass(life, evening + 13 * HOUR);
    expect(chores(life).total).toBeGreaterThanOrEqual(3);
  });

  it('buttons: 3 to 10 in the morning, the first piece or collar in the first two days, the whole shop in nine to thirteen weeks', () => {
    const runs = seeds.map((seed) => play(PLAYERS.regular, 91, seed));
    for (const run of runs) {
      expect(Math.min(...run.pays)).toBeGreaterThanOrEqual(3);
      expect(Math.max(...run.pays)).toBeLessThanOrEqual(10);
      expect(run.bought[0]!.day).toBeLessThanOrEqual(2);
      expect(run.bought.length).toBeGreaterThan(30);
      const done = run.bought.at(-1)!.day;
      expect(done).toBeGreaterThanOrEqual(63);
      expect(done).toBeLessThanOrEqual(91);
      // Medicine comes from what is left over, so it does not hold the shop back by more than a few days.
      expect(run.medicine / 90).toBeLessThan(1);
    }
    const income = mean(runs.map((run) => run.earned / 90));
    expect(income).toBeGreaterThan(10);
    expect(income).toBeLessThan(24.5);
    expect(SHOP_TOTAL / income).toBeLessThan(91);
  });

  it('nobody is ever beyond help: dry food and the home remedy cost nothing', () => {
    expect(FOODS.dry.price).toBe(0);
    expect(REMEDIES.warmth.price).toBe(0);
    expect(REMEDIES.massage.price).toBe(0);
  });
});

describe('time', () => {
  it('changes nothing more after a long absence', () => {
    const week = newLife(START);
    const year = newLife(START);
    pass(week, START + 7 * 24 * HOUR);
    pass(year, START + 365 * 24 * HOUR);
    expect(year.messes).toEqual(week.messes);
    expect(year.messes.length).toBeLessThanOrEqual(3);
  });

  it('survives a clock set back', () => {
    const life = newLife(START);
    expect(pass(life, START - 48 * HOUR)).toEqual([]);
    expect(life.at).toBe(START - 48 * HOUR);
    expect(reviveLife({ at: START + 99 * HOUR }, START).at).toBe(START);
  });

  it('gives an old save the fields it does not have', () => {
    expect(reviveLife({ food: 0.2 }, START)).toMatchObject({ food: 0.2, fun: 0.5, messes: [] });
    expect(reviveLife(null, START).bowl.amount).toBe(0);
  });

  it('the kitten eats what was left for it', () => {
    const life = newLife(START);
    serve(life, 'dry');
    pass(life, START + 8 * HOUR);
    expect(life.bowl.amount).toBe(0);
    expect(life.food).toBeGreaterThan(0.4);
  });
});

describe('clock and pay', () => {
  it('a clock set back does not leave medicine, the vet or the cone stuck in the future', () => {
    const life = newLife(START);
    life.ill = { id: 'fleas', hours: 2, progress: 0, dosed: START + 5 * HOUR };
    life.vetUntil = START + 20 * HOUR;
    life.cone = START + 40 * HOUR;
    pass(life, START - 3 * 24 * HOUR);
    expect(life.ill.dosed).toBe(0);
    expect(life.vetUntil).toBeLessThanOrEqual(START - 3 * 24 * HOUR + 20 * HOUR);
    expect(life.cone).toBeLessThanOrEqual(START - 2 * 24 * HOUR);
    expect(medicate(life, 'warmth')).toBe('better');
  });

  it('the morning pay comes once a day, however the date is moved around', () => {
    const life = newLife(START);
    life.buttons = 0;
    life.good = 24;
    expect(payday(life, START)).toBe(10);
    expect(payday(life, START)).toBe(0);
    expect(payday(life, START - 2 * 24 * HOUR)).toBe(0);
    expect(payday(life, START + 24 * HOUR)).toBe(10);
    expect(payday(life, START)).toBe(0);
    expect(payday(life, START + 24 * HOUR)).toBe(0);
    expect(life.buttons).toBe(20);
  });

  it('a save from a clock that was ahead is mended when it is read', () => {
    const now = Date.UTC(2026, 5, 1);
    const ahead = now + 7 * 86_400_000;
    const saved = { ...newLife(ahead), cone: ahead, ill: { id: 'cold' as const, progress: 0, dosed: ahead } };
    const life = reviveLife(JSON.parse(JSON.stringify(saved)), now);
    expect(life.ill!.dosed).toBeLessThanOrEqual(now);
    expect(life.cone).toBeLessThanOrEqual(now + 86_400_000);
  });

  it('a clock that was a month ahead does not stop the pay', () => {
    const life = newLife(START);
    payday(life, START + 30 * 24 * HOUR);
    expect(payday(life, START)).toBe(0);
    expect(payday(life, START + 24 * HOUR)).toBeGreaterThan(0);
  });

  it('the kitten is left alone only after five minutes: seconds in the background do not empty the bowl', () => {
    const life = newLife(START);
    life.food = 0.2;
    serve(life, 'dry');
    pass(life, START + 2000);
    expect(life.bowl.amount).toBe(1);
    pass(life, START + 2000 + 10 * 60_000);
    expect(life.bowl.amount).toBeLessThan(1);
  });

  it('a full belly eats no more from the bowl', () => {
    const life = newLife(START);
    life.food = 1.3;
    serve(life, 'dry');
    bite(life, 1);
    expect(life.food).toBe(1.3);
    life.food = 1;
    bite(life, 1);
    expect(life.food).toBeLessThanOrEqual(1.3 + 1e-9);
  });
});

describe('food', () => {
  it('dry food never runs out, the rest is bought', () => {
    const life = newLife(START);
    life.stock = {};
    expect(serve(life, 'dry')).toBe(true);
    expect(serve(life, 'fish')).toBe(false);
    life.buttons = 4;
    expect(buy(life, 'fish')).toBe(true);
    expect(buy(life, 'fish')).toBe(false);
    expect(serve(life, 'fish')).toBe(true);
  });

  it('spoiled food poisons', () => {
    const life = newLife(START);
    life.bowl = { kind: 'fish', amount: 1, age: 30 };
    bite(life, 1);
    pass(life, life.at + HOUR);
    expect(life.ill?.id).toBe('poison');
  });

  it('treats spoil the kitten', () => {
    const life = newLife(START);
    life.stock.treat = 5;
    for (let i = 0; i < 5; i++) giveTreat(life);
    expect(life.spoiled).toBeGreaterThan(0.6);
    expect(giveTreat(life)).toBe(false);
  });
});

describe('feeder', () => {
  it('keeps a kitten fed over a weekend', () => {
    const after = (feeder: boolean) => {
      const life = newLife(START);
      if (feeder) life.decor.feeder = 'feeder';
      serve(life, 'dry');
      for (let h = 6; h <= 60; h += 6) pass(life, START + h * HOUR);
      return life;
    };
    // Without it, hunger tears the food bag open.
    expect(after(false).messes).toContain('torn-bag');
    expect(after(true).messes).not.toContain('torn-bag');
    expect(after(true).risk.poison ?? 0).toBe(0);
  });
});

describe('litter', () => {
  it('a full box sends the kitten to the flower pot', () => {
    const life = newLife(START);
    life.litter = LITTER_FULL;
    relieve(life);
    expect(life.messes).toContain('plant-poop');
    expect(wants(life)).toContain('litter');
  });
});

describe('health', () => {
  it('every illness has exactly one medicine, and the wrong one does nothing', () => {
    for (const id of ILLNESSES) {
      const cures = (Object.keys(REMEDIES) as Remedy[]).filter((r) => REMEDIES[r].cures === id);
      expect(cures).toHaveLength(1);
      const life = newLife(START);
      life.ill = { id, hours: 0, progress: 0, dosed: 0 };
      for (const r of Object.keys(REMEDIES) as Remedy[]) life.stock[r] = 9;
      const wrong = id === 'poison' ? 'drops' : 'charcoal';
      expect(medicate(life, wrong)).toBe('wrong');
      // The bottle stays full, the kitten only loses time.
      expect(life.stock[wrong]).toBe(9);
      expect(life.ill?.hours).toBeGreaterThan(0);
      if (REMEDIES[cures[0]!].doses > 1) {
        expect(medicate(life, cures[0]!)).toBe('better');
        expect(medicate(life, cures[0]!)).toBe('too-soon');
      } else expect(medicate(life, cures[0]!)).toBe('cured');
      for (let i = 0; i < 3 && life.ill; i++) {
        life.at += 8 * HOUR;
        medicate(life, cures[0]!);
      }
      expect(life.ill).toBeNull();
    }
  });

  it('on a rainy day a wet kitten catches a cold unless it is dried, and sneezes first; in fine weather it only sneezes', () => {
    let rain = START;
    let sun = START;
    while (!isWet(new Date(rain))) rain += 24 * HOUR;
    while (isWet(new Date(sun))) sun += 24 * HOUR;
    const wet = newLife(rain);
    const towelled = newLife(rain);
    const sunny = newLife(sun);
    wash(sunny, 1);
    pass(sunny, sun + 1.5 * HOUR);
    expect(sign(sunny.risk)).toBe('cold');
    pass(sunny, sun + 8 * HOUR);
    expect(sunny.ill).toBeNull();
    wash(wet, 1);
    wash(towelled, 1);
    dry(towelled, 1);
    pass(wet, rain + 0.75 * HOUR);
    expect(sign(wet.risk)).toBe('cold');
    pass(wet, rain + 1.5 * HOUR);
    pass(towelled, rain + 1.5 * HOUR);
    expect(wet.ill?.id).toBe('cold');
    expect(towelled.ill).toBeNull();
  });

  it('syrup helps with everything, next to the medicine and the blanket', () => {
    const life = newLife(START);
    life.ill = { id: 'ears', hours: 0, progress: 0, dosed: 0 };
    Object.assign(life.stock, { syrup: 2, swabs: 1 });
    expect(medicate(life, 'syrup')).toBe('better');
    expect(medicate(life, 'syrup')).toBe('too-soon');
    expect(medicate(life, 'warmth')).toBe('better');
    expect(medicate(life, 'swabs')).toBe('cured');
    expect(life.stock.syrup).toBe(1);
  });

  it('vitamins keep a healthy kitten healthy for three days, and are no medicine', () => {
    const life = newLife(START);
    life.stock.vitamins = 2;
    life.risk = { fleas: 1.2 };
    expect(medicate(life, 'vitamins')).toBe('hardy');
    expect(medicate(life, 'vitamins')).toBe('too-soon');
    expect(life.stock.vitamins).toBe(1);
    for (let h = 1; h < 70; h++) {
      life.risk.poison = 1.2;
      pass(life, START + h * HOUR);
      expect(life.ill).toBeNull();
    }
    life.ill = { id: 'cold', hours: 0, progress: 0, dosed: 0 };
    expect(medicate(life, 'vitamins')).toBe('wrong');
    expect(life.stock.vitamins).toBe(1);
  });

  it('an untreated lonely kitten goes to the vet and comes back well', () => {
    const life = newLife(START);
    life.ill = { id: 'ringworm', hours: 0, progress: 0, dosed: 0 };
    let now = START;
    let away = false;
    for (let i = 0; i < 30; i++) {
      now += 6 * HOUR;
      pass(life, now);
      life.love = 0.1;
      away ||= mood(life, now) === 'away';
    }
    expect(away).toBe(true);
    expect(life.ill?.id).not.toBe('ringworm');
  });

  it('nobody is ever beyond help', () => {
    for (const keeper of Object.values(KEEPERS)) {
      keep(keeper, 60, undefined, (life) => {
        for (const value of [life.food, life.fun, life.love, life.weight, life.dirt, life.coat]) expect(Number.isFinite(value)).toBe(true);
        expect(life.messes.length).toBeLessThanOrEqual(3);
        expect(build(life)).toBeTruthy();
      });
    }
  });
});

describe('after an illness', () => {
  it('has three healthy days, whatever the care is like', () => {
    const life = newLife(START);
    life.ill = { id: 'fleas', hours: 0, progress: 0.99, dosed: 0 };
    let now = START;
    const step = () => {
      now += HOUR / 4;
      Object.assign(life, { love: 1, dirt: 1 });
      pass(life, now);
    };
    while (life.ill) step();
    const cured = now;
    while (!life.ill && now < cured + 200 * HOUR) step();
    expect(life.ill).not.toBeNull();
    expect(now - cured).toBeGreaterThan(71 * HOUR);
  });
});

describe('a wild game', () => {
  it('breaks one thing, without a reproach, and nothing more for hours', () => {
    const life = Object.assign(newLife(START), { fun: 0.9, food: 0.9 });
    expect(wreck(life, 'pot')).toBe(true);
    expect([life.messes, life.frolic]).toEqual([['pot'], 'pot']);
    expect(wreck(life, 'books')).toBe(false);
    tidy(life, 'pot');
    expect(wreck(life, 'pot')).toBe(false);
    expect(life.sturdy).toBe(STURDY_HOURS);
    pass(life, START + STURDY_HOURS * HOUR);
    expect(life.sturdy).toBe(0);
  });
});

it('forgets a mess that the game no longer knows', () => {
  const old = { ...newLife(START), messes: ['curtain', 'pot'], frolic: 'curtain' } as unknown as ReturnType<typeof newLife>;
  const life = reviveLife(old, START);
  expect([life.messes, life.frolic]).toEqual([['pot'], null]);
});

describe('a frolic', () => {
  it('a happy kitten plays wildly on every other day alone, and nobody loses anything for it', () => {
    const life = newLife(START);
    serve(life, 'dry');
    life.litter = 0;
    let seen = 0;
    for (let visit = 1; visit <= 24; visit++) {
      pass(life, START + visit * 12 * HOUR);
      Object.assign(life, { food: 1, fun: 1, love: 1, litter: 0, coat: 1, dirt: 0, bladder: 0, ill: null });
      serve(life, 'dry');
      if (!life.frolic) continue;
      seen++;
      expect(life.messes).toEqual([life.frolic]);
      expect(life.good).toBeGreaterThan(12);
      tidy(life, life.frolic);
      expect(life.frolic).toBe(null);
    }
    expect(seen).toBeGreaterThanOrEqual(6);
    expect(seen).toBeLessThanOrEqual(12);
  });

  it('in front of the player it happens once a visit, and not at all to a kitten that misses something', () => {
    const life = Object.assign(newLife(START), { calm: 0, fun: 0.8, food: 0.8 });
    expect(playful({ ...life, food: 0.1 })).toBe(false);
    expect(playful({ ...life, ill: { id: 'cold', hours: 0, progress: 0, dosed: 0 } })).toBe(false);
    expect(playful(life)).toBe(true);
    frolic(life, 'pot');
    expect(life.messes).toEqual(['pot']);
    tidy(life, 'pot');
    // An hour with the player does not bring the next one, some hours alone do.
    for (let m = 1; m <= 60; m++) pass(life, START + (m * HOUR) / 60, false);
    expect(playful(life)).toBe(false);
    pass(life, START + 6 * HOUR);
    Object.assign(life, { fun: 0.8, food: 0.8, messes: [] });
    expect(playful(life)).toBe(true);
    hush(life);
    expect(playful(life)).toBe(false);
  });
});

describe('the running wheel', () => {
  it('takes a fat kitten back into shape in a few days, and never makes a slim one skinny', () => {
    const life = Object.assign(newLife(START), { weight: 2 });
    let rounds = 0;
    while (build(life) !== 'fit' && rounds < 99) {
      for (let m = 0; m < ROUND; m++) run(life, 1);
      life.tired = 0.1;
      rounds++;
    }
    expect(rounds).toBeGreaterThanOrEqual(5);
    expect(rounds).toBeLessThanOrEqual(14);
    const slim = Object.assign(newLife(START), { weight: 0 });
    for (let m = 0; m < ROUND; m++) run(slim, 1);
    expect(slim.weight).toBeGreaterThan(-0.06);
  });
});

it('tells about every centimetre once, and grows for four weeks', () => {
  const life = newLife(START);
  let news = 0;
  for (let day = 1; day <= 40; day++) {
    pass(life, START + day * 24 * HOUR);
    if (measure(life)) news++;
    expect(measure(life)).toBe(false);
  }
  expect(news).toBe(10);
  expect(height(life)).toBe(24);
});
