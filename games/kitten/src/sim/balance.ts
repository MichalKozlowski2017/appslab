import { PLANT_IDS } from './garden.ts';
import { chores, mean, play, type Player, PLAYERS, quantile, type Run, SHOP_TOTAL, type Visit } from './bot.ts';
import { bite, EFFORT, exercise, type Life, mood, newLife, pass, scoop, serve, wants } from './life.ts';

// node games/kitten/src/sim/balance.ts [runs]   (the report behind the numbers in docs/kotek.md)
const RUNS = Number(process.argv[2] ?? 150);
const HOUR = 3_600_000;
const START = new Date(2026, 0, 5, 7).getTime();
const f = (n: number, d = 1): string => n.toFixed(d);

/** The same plant in all three pots: how it changes the shop. */
export function gardenReport(days = 100, runs = RUNS): Record<string, string> {
  return Object.fromEntries(PLANT_IDS.map((grows) => {
    const all = Array.from({ length: runs }, (_, i) => play({ ...PLAYERS.regular, grows }, days, i + 1));
    const picked = mean(all.map((r) => r.life.deeds.plant ?? 0)) / days;
    const income = mean(all.flatMap((r) => r.days.slice(1).map((d) => d.income)));
    return [grows, `${f(picked)} picked a day, ${f(income)} buttons a day, whole shop on day ${f(mean(all.map((r) => r.bought.at(-1)?.day ?? 99)), 0)}`];
  }));
}

/** The ordinary player run for `days` many times. */
export function regularReport(days = 30, runs = RUNS): Record<string, number | string> {
  const all: Run[] = [];
  for (let seed = 1; seed <= runs; seed++) all.push(play(PLAYERS.regular, days, seed));
  const visits = all.flatMap((r) => r.visits);
  const bucket = (lo: number, hi: number): number => visits.filter((v) => v.chores >= lo && v.chores <= hi).length / visits.length;
  const fitDays = all.map((r) => r.days.filter((d) => d.build === 'fit').length / days);
  const messes = all.map((r) => r.days.reduce((s, d) => s + d.messes, 0) / (days / 5));
  const sick = all.map((r) => r.sick.length / (days / 10));
  const vet = all.filter((r) => r.days.some((d) => d.vet)).length / runs;
  return {
    'visits/day': f(visits.length / runs / days, 2),
    'fit days, mean %': f(mean(fitDays) * 100, 0),
    'fit days p10 %': f(quantile(fitDays, 0.1) * 100, 0),
    'worst weight |w|': f(Math.max(...all.map((r) => Math.max(...r.days.map((d) => Math.abs(d.weight))))), 2),
    'messes / 5 days (mean)': f(mean(messes), 2),
    'messes / 5 days (p90)': f(quantile(messes, 0.9), 2),
    'joyful messes per visit: found / seen / stopped': (['found', 'seen', 'stopped'] as const).map((k) => f(all.reduce((s, r) => s + r.joys[k], 0) / visits.length, 2)).join(' / '),
    'illnesses / 10 days (mean)': f(mean(sick), 2),
    'illnesses / 10 days (p90)': f(quantile(sick, 0.9), 2),
    'runs with a vet visit %': f(vet * 100, 0),
    'visit chores 0 %': f(bucket(0, 0) * 100, 0),
    'visit chores 1 %': f(bucket(1, 1) * 100, 0),
    'visit chores 2-3 %': f(bucket(2, 3) * 100, 0),
    'visit chores 4+ %': f(bucket(4, 99) * 100, 0),
    'chores per visit (mean)': f(mean(visits.map((v) => v.chores)), 2),
    'minutes per visit (mean)': f(mean(visits.map((v) => v.minutes)), 1),
  };
}

/** Spoiling for a few days, then reasonable care until it is fit again. */
export function spoilReport(runs = RUNS): Record<string, number | string> {
  const sensible: Player = { ...PLAYERS.regular, visits: [8, 14, 20].map((at) => ({ at, chance: 1 })), minutes: [2, 2], toys: ['wand'] };
  const chubby: number[] = [];
  const fat: number[] = [];
  const back: number[] = [];
  const backDays: number[] = [];
  for (let seed = 1; seed <= runs; seed++) {
    let fatDay = -1;
    const run = play((day, life) => {
      if (fatDay < 0 && life.weight >= 1.2) fatDay = day;
      return fatDay >= 0 ? sensible : PLAYERS.spoiling;
    }, 16, seed);
    const c = run.days.findIndex((d) => d.build === 'chubby' || d.build === 'fat');
    const g = run.days.findIndex((d) => d.build === 'fat');
    const worst = run.days.reduce((m, d) => Math.max(m, d.weight), 0);
    chubby.push(c + 1);
    fat.push(g + 1);
    // Days from the fattest point to fit again.
    const top = run.days.findIndex((d) => d.weight === worst);
    const fit = run.days.findIndex((d, i) => i > top && d.weight < 0.5);
    back.push(fit < 0 ? 99 : fit - top);
    backDays.push(worst);
  }
  return {
    'chubby after day (mean)': f(mean(chubby), 1),
    'fat after day (mean)': f(mean(fat), 1),
    'fat after day (p10..p90)': `${f(quantile(fat, 0.1), 0)}..${f(quantile(fat, 0.9), 0)}`,
    'peak weight (mean)': f(mean(backDays), 2),
    'days back to fit (mean)': f(mean(back), 1),
    'days back to fit (p10..p90)': `${f(quantile(back, 0.1), 0)}..${f(quantile(back, 0.9), 0)}`,
  };
}

/** What is still wrong: messes and needs that are unmet. */
const outstanding = (life: Life): number => life.messes.length + wants(life).length + (life.ill ? 1 : 0);

/** Two ordinary visits (an evening, a morning) from the state `life` is in. */
function comeBack(life: Life, seed: number): { first: Visit | undefined; left1: number; left2: number } {
  const ordinary = { ...PLAYERS.regular, visits: [{ at: 7, chance: 1 }], every: 1 };
  const first = play(ordinary, 1, seed + 1000, life.at + 2 * HOUR, life);
  const left1 = outstanding(life);
  play(ordinary, 1, seed + 2000, life.at + 12 * HOUR, life);
  return { first: first.visits[0], left1, left2: outstanding(life) };
}

/** Every other day, little done; then two ordinary visits. And a long holiday. */
export function carelessReport(runs = RUNS): Record<string, number | string> {
  const peak: number[] = [];
  const offended: number[] = [];
  const first: number[] = [];
  const left1: number[] = [];
  const left2: number[] = [];
  const sick: number[] = [];
  const vet: number[] = [];
  const holiday = { messes: [] as number[], away: [] as number[], left2: [] as number[], offended: [] as number[], weight: [] as number[] };
  for (let seed = 1; seed <= runs; seed++) {
    const run = play(PLAYERS.careless, 30, seed);
    peak.push(Math.max(...run.days.map((d) => d.messes), run.life.messes.length));
    offended.push(run.days.filter((d) => d.mood === 'offended').length);
    sick.push(run.sick.length);
    vet.push(run.days.some((d) => d.vet) ? 1 : 0);
    const back = comeBack(run.life, seed);
    first.push(back.first?.chores ?? 0);
    left1.push(back.left1);
    left2.push(back.left2);
    // Ten days away after a week of ordinary care.
    const week = play(PLAYERS.regular, 7, seed);
    const gone = week.life.at + 10 * 24 * HOUR;
    holiday.messes.push(pass(week.life, gone).length);
    holiday.away.push(week.life.vetUntil > gone ? 1 : 0);
    holiday.offended.push(mood(week.life, gone) === 'offended' ? 1 : 0);
    holiday.weight.push(week.life.weight);
    holiday.left2.push(comeBack(week.life, seed).left2);
  }
  return {
    'careless 30 d: most messes at once (max)': Math.max(...peak),
    'careless 30 d: offended days (mean)': f(mean(offended), 1),
    'careless 30 d: illnesses (mean)': f(mean(sick), 2),
    'careless 30 d: runs with a vet visit %': f(mean(vet) * 100, 0),
    'back: chores on the first visit (mean)': f(mean(first), 1),
    'back: still wrong after visit 1 (mean)': f(mean(left1), 2),
    'back: still wrong after visit 2 (max)': Math.max(...left2),
    'holiday 10 d: messes waiting (max)': Math.max(...holiday.messes),
    'holiday 10 d: kitten offended %': f(mean(holiday.offended) * 100, 0),
    'holiday 10 d: at the vet %': f(mean(holiday.away) * 100, 0),
    'holiday 10 d: weight (mean)': f(mean(holiday.weight), 2),
    'holiday 10 d: still wrong after visit 2 (max)': Math.max(...holiday.left2),
  };
}

/** A new player: what there is to do in the first 5 minutes, after an hour, after the first night. */
export function firstDayReport(): Record<string, number | string> {
  const EVENING = new Date(2026, 0, 5, 19).getTime();
  const life = newLife(EVENING);
  const start = chores(life);
  const out: Record<string, number | string> = {
    'minute 0: food/litter/fun/love': [start.food, start.litter, start.fun, start.love].map(Number).join('/'),
    'minute 0: chores': start.total,
  };
  // The first visit does the lot, then the player leaves.
  serve(life, 'dry');
  bite(life, 1);
  while (life.litter > 0) scoop(life);
  for (let i = 0; i < 6; i++) exercise(life, EFFORT.catch);
  const snapshot = (l: Life) => [l.food, l.fun, l.love, l.litter].map((n) => f(n, 2)).join(' ');
  out['after the first visit: food fun love litter'] = snapshot(life);
  pass(life, EVENING + 1 * HOUR);
  out['after 1 h: food fun love litter'] = snapshot(life);
  pass(life, EVENING + 13 * HOUR);
  out['next morning (7 h in bed): food fun love litter'] = snapshot(life);
  out['next morning: chores'] = chores(life).total;
  out['next morning: messes'] = life.messes.length;
  return out;
}

/** 20 minutes in one go with a fat kitten. */
export function longSession(): Record<string, number | string> {
  const life = newLife(START);
  life.weight = 1.6;
  life.fun = 0.2;
  life.love = 0.3;
  const before = { weight: life.weight, fun: life.fun, love: life.love };
  const log: Record<string, number | string> = {};
  let clock = START;
  for (let minute = 1; minute <= 20; minute++) {
    for (let i = 0; i < 10; i++) exercise(life, EFFORT.land);
    for (let i = 0; i < 6; i++) exercise(life, EFFORT.catch);
    clock += 60_000;
    pass(life, clock, false);
    if (minute === 2 || minute === 5 || minute === 20) log[`weight after ${minute} min`] = f(life.weight, 2);
  }
  log['weight before'] = f(before.weight, 2);
  log['tired after 20 min'] = f(life.tired, 2);
  log['fun after'] = f(life.fun, 2);
  // How long until it wants play again if left alone.
  let hours = 0;
  while (life.fun >= 0.28 && hours < 200) {
    hours++;
    pass(life, clock + hours * HOUR);
  }
  log['hours until it wants play again'] = hours;
  return log;
}

/** Buttons: income, first purchase, the whole shop. */
export function economyReport(days = 90, runs = RUNS): Record<string, number | string> {
  const all: Run[] = [];
  for (let seed = 1; seed <= runs; seed++) all.push(play(PLAYERS.regular, days, seed));
  const income = all.map((r) => r.days.slice(1).map((d) => d.income));
  const daily = income.flatMap((i) => i);
  const first = all.map((r) => r.bought[0]?.day ?? 99);
  const furniture = all.map((r) => r.bought.find((b) => !b.item.startsWith('collar') && !b.item.startsWith('wall'))?.day ?? 99);
  const gaps = all.flatMap((r) => r.bought.slice(1).map((b, i) => b.day - r.bought[i]!.day)).filter((g) => g >= 0);
  const doneDay = all.map((r) => (r.bought.length ? r.bought.at(-1)!.day : 99));
  const big = (id: string): number => mean(all.map((r) => r.bought.find((b) => b.item.endsWith(id))?.day ?? 99));
  const pieces = all.flatMap((r) => r.bought.filter((b) => !b.item.startsWith('collar') && !b.item.startsWith('wall')));
  const pieceGaps = all.flatMap((r) => {
    const days = r.bought.filter((b) => !b.item.startsWith('collar') && !b.item.startsWith('wall')).map((b) => b.day);
    return days.slice(1).map((d, i) => d - days[i]!);
  });
  const wishes = all.map((r) => r.bought.length);
  const count = Math.max(...wishes);
  const complete = all.filter((r) => r.bought.length === count).map((r) => r.bought.at(-1)!.day);
  const week = (n: number): number => mean(all.map((r) => r.bought.filter((b) => b.day < n * 7).length));
  return {
    'morning pay (min..mean..max)': `${Math.min(...all.flatMap((r) => r.pays))}..${f(mean(all.flatMap((r) => r.pays)), 1)}..${Math.max(...all.flatMap((r) => r.pays))}`,
    'found per day (mean)': f(mean(all.map((r) => r.found / days)), 1),
    'income per day (mean)': f(mean(daily), 1),
    'income per day (p10..p90)': `${f(quantile(daily, 0.1), 0)}..${f(quantile(daily, 0.9), 0)}`,
    'first purchase day (mean)': f(mean(first), 1),
    'first furniture day (mean)': f(mean(furniture), 1),
    'days between purchases (mean)': f(mean(gaps), 1),
    'days between purchases (p90)': f(quantile(gaps, 0.9), 0),
    'new furniture every N days (mean)': f(mean(pieceGaps), 1),
    'furniture pieces bought by day 90': f(pieces.length / runs, 1),
    'piano bought on day (mean)': f(big('piano'), 0),
    'mushroom house bought on day (mean)': f(big('mushroom-house'), 0),
    'medicine spent per 30 days (mean)': f(mean(all.map((r) => (r.medicine / days) * 30)), 1),
    'shop total (buttons)': SHOP_TOTAL,
    'whole shop bought on day (mean)': f(mean(complete), 0),
    'whole shop in weeks': f(mean(complete) / 7, 1),
    'items bought by week 1/2/4/6': [1, 2, 4, 6].map((w) => f(week(w), 0)).join('/'),
    'last item day (mean over all)': f(mean(doneDay), 0),
    'stickers by day 7/14/30/90': [7, 14, 30, 90].map((n) => f(mean(all.map((r) => r.stickers.filter((x) => x.day < n).length)), 1)).join('/'),
  };
}

if (import.meta.url === `file://${globalThis.process?.argv?.[1]}`) {
  for (const [title, report] of [
    ['1. regular player, 30 days', regularReport()],
    ['2. spoiling, then sensible care', spoilReport()],
    ['3. careless', carelessReport()],
    ['4. first day', firstDayReport()],
    ['5. economy, regular player, 90 days', economyReport()],
    ['6. long session', longSession()],
    ['7. garden', gardenReport()],
  ] as const) {
    console.log(`\n${title}`);
    console.table(report);
  }
}
