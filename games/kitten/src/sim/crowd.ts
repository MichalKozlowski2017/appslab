import { mean, play, type Player, PLAYERS, quantile, type Run, SHOP_TOTAL, type Visit } from './bot.ts';
import { isNight, type Life, newLife, pass, wants } from './life.ts';

// node games/kitten/src/sim/crowd.ts [runs]   (many kinds of players: what the kitten looks like when they open the game)
const RUNS = Number(process.argv[2] ?? 150);
const HOUR = 3_600_000;
const f = (n: number, d = 1): string => n.toFixed(d);
const pct = (xs: boolean[]): string => f((xs.filter(Boolean).length / Math.max(1, xs.length)) * 100, 0);
const at = (...hours: number[]) => hours.map((h) => ({ at: h, chance: 1 }));

const base: Player = PLAYERS.regular;
/** Everyone who is not the ordinary player of the main report. Mondays are day 0. */
export const CROWD: Record<string, Player> = {
  regular: base,
  'two minutes': { ...base, name: 'two minutes', visits: at(19), minutes: [1, 1], petting: 20, grooms: 0.08 },
  'morning+evening 5 min': { ...base, name: 'morning+evening', visits: at(7.5, 20), minutes: [2, 2.5], petting: 30 },
  'ten visits': { ...base, name: 'ten visits', visits: at(8, 9.5, 11, 12.5, 14, 15.5, 17, 18.5, 20, 21.5), minutes: [0.3, 0.7], petting: 8, stocks: true },
  kid: {
    ...base, name: 'kid', visits: at(7.5, 15, 17, 19), minutes: [0, 0], toys: [], petting: 20, treats: 3, food: 'wet', feedBelow: 9, gorges: true,
    cleans: false, grooms: 0, shops: false, stocks: false, seeks: 1,
  },
  weekend: { ...base, name: 'weekend', visits: at(10, 14, 19), weekdays: [5, 6], minutes: [2, 4] },
  'ignores litter': { ...base, name: 'ignores litter', scoops: false },
  'no medicine': { ...base, name: 'no medicine', buysMedicine: false },
  careless: PLAYERS.careless,
};

/** People rather than ideals: they forget things, skip visits and guess at medicine. Used by the second report. */
const human: Player = { ...base, name: 'typical', visits: [{ at: 8, chance: 0.8 }, { at: 13, chance: 0.4 }, { at: 19.5, chance: 0.85 }], scoopChance: 0.75, tidyChance: 0.85, minutes: [1, 2], grooms: 0.15, dries: 0.65 };
export const HUMANS: Record<string, Player> = {
  flawless: { ...base, name: 'flawless', grooms: 1, dries: 1 },
  careful: { ...base, name: 'careful', grooms: 0.5, dries: 0.95 },
  regular: base,
  typical: human,
  'typical, guesses': { ...human, name: 'guesses', guesses: 0.5 },
  'ignores illness 3 d': { ...human, name: 'ignores 3', healsAfter: 3 },
  'ignores illness 5 d': { ...human, name: 'ignores 5', healsAfter: 5 },
  'ignores illness 7 d': { ...human, name: 'ignores 7', healsAfter: 7 },
  'every 2nd day': { ...human, name: 'every 2nd', every: 2, visits: at(19), scoopChance: 0.9 },
  'dry, no play': { ...human, name: 'dry, no play', minutes: [0, 0], toys: [], petting: 20 },
  'treat feeder': { ...human, name: 'treats', treats: 2, feedBelow: 9 },
};

export const away = (p: Player): Player => ({ ...p, visits: [] });
export const back = (p: Player): Player => ({ ...p, visits: at(8, 19.5) });

function visitsOf(runs: Run[]): Visit[] {
  return runs.flatMap((r) => r.visits);
}

/** Opening the game: how often something is wrong, in 30 days of one kind of player. */
function lifeReport(p: Player, days: number, runs: number): Record<string, string> {
  const all: Run[] = [];
  for (let seed = 1; seed <= runs; seed++) all.push(play(p, days, seed));
  const visits = visitsOf(all);
  // An illness is a run of days on which the kitten was ill when the player arrived.
  const episodes = (r: Run): number => r.days.filter((d, i) => d.ill && !(i > 0 && r.days[i - 1]!.ill)).length;
  const sick = all.map((r) => episodes(r) / (days / 10));
  const sickDays = all.map((r) => r.days.filter((d) => d.ill).length / Math.max(1, episodes(r)));
  const days_ = all.flatMap((r) => r.days);
  return {
    'visits/day': f(visits.length / runs / days, 1),
    'hungry %': pct(visits.map((v) => v.hungry)),
    'sad %': pct(visits.map((v) => v.sad)),
    'offended %': pct(visits.map((v) => v.offended)),
    'sick %': pct(visits.map((v) => v.ill)),
    'anything wrong %': pct(visits.map((v) => v.wrong)),
    'messes %': pct(visits.map((v) => v.messes > 0)),
    'fat days %': pct(days_.map((d) => d.build === 'fat')),
    'chubby+fat %': pct(days_.map((d) => d.build === 'fat' || d.build === 'chubby')),
    'skinny days %': pct(days_.map((d) => d.build === 'skinny')),
    'illnesses/10d': f(mean(sick), 2),
    'days ill per illness': f(mean(sickDays), 1),
    'vet runs %': pct(all.map((r) => r.days.some((d) => d.vet))),
    'min buttons': String(Math.min(...days_.map((d) => d.buttons))),
    'wishes/10d': f(mean(all.map((r) => r.wishes / (days / 10))), 1),
  };
}

/** Buttons and the shop, 120 days. */
function shopReport(p: Player, runs: number): Record<string, string> {
  const days = 120;
  const all: Run[] = [];
  for (let seed = 1; seed <= runs; seed++) all.push(play(p, days, seed));
  const first = all.map((r) => r.bought[0]?.day ?? 999);
  const gap14 = all.map((r) => {
    const d = [0, ...r.bought.filter((b) => b.day < 14).map((b) => b.day)];
    return Math.max(...d.slice(1).map((x, i) => x - d[i]!), 0);
  });
  const done = all.map((r) => (r.bought.length >= 40 && r.earned ? r.bought.at(-1)!.day : 999));
  const items = (n: number) => f(mean(all.map((r) => r.bought.filter((b) => b.day < n).length)), 0);
  const income = mean(all.map((r) => r.earned / days));
  return {
    'income/day': f(income, 1),
    'first purchase day': f(mean(first), 1),
    'longest gap, first 14 d': f(mean(gap14), 1),
    'items by day 3/7/14': [3, 7, 14].map(items).join('/'),
    'items by day 30/60/120': [30, 60, 120].map(items).join('/'),
    'shop weeks (income-based)': f(SHOP_TOTAL / Math.max(0.1, income) / 7, 1),
    'whole shop in 120 d %': pct(done.map((d) => d < 999)),
    'medicine/30d': f(mean(all.map((r) => (r.medicine / days) * 30)), 1),
  };
}


/** A week of ordinary care, `gone` whole days away, then the first two visits (8:00 and 19:30). */
export function withAbsence(gone: number, seed: number, p = base): [Visit, Visit] | [] {
  const run = play((day) => (day < 7 || day >= 7 + gone ? back(p) : away(p)), 7 + gone + 1, seed);
  const [one, two] = run.visits.filter((v) => v.day >= 7 + gone);
  return one && two ? [one, two] : [];
}

/** Back after `gone` days away. */
function returnReport(gone: number, runs: number, p = base): Record<string, string> {
  const pairs = Array.from({ length: runs }, (_, i) => withAbsence(gone, i + 1, p)).filter((v): v is [Visit, Visit] => v.length === 2);
  const first = pairs.map(([one]) => one);
  const second = pairs.map(([, two]) => two);
  return {
    'hungry on return %': pct(first.map((v) => v.hungry)), 'sad on return %': pct(first.map((v) => v.sad)),
    'offended on return %': pct(first.map((v) => v.offended)), 'sick on return %': pct(first.map((v) => v.ill)),
    'chores on return (mean)': f(mean(first.map((v) => v.chores)), 1),
    'all fine after visit 1 %': pct(first.map((v) => v.left === 0)), 'all fine after visit 2 %': pct(second.map((v) => v.left === 0)),
    'needs+messes done, visit 1 %': pct(first.map((v) => v.undone === 0)), 'needs+messes done, visit 2 %': pct(second.map((v) => v.undone === 0)),
  };
}

/** A night alone: 22:00 to 7:00 with the bowl empty. */
function nightReport(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [label, food] of [['fed 0.8', 0.8], ['hungry 0.3', 0.3], ['starving 0.1', 0.1]] as const) {
    const messes: number[] = [];
    const end: number[] = [];
    for (let d = 0; d < 20; d++) {
      const evening = new Date(2026, 0, 5 + d, 22).getTime();
      const life = newLife(evening);
      life.food = food;
      life.calm = 0;
      pass(life, evening + 9 * HOUR);
      messes.push(life.messes.length);
      end.push(life.food);
    }
    out[`night ${label}: food at 7:00 / messes`] = `${f(mean(end), 2)} / ${f(mean(messes), 1)}`;
  }
  return out;
}

/** Hours from full to the first complaint, awake and asleep: how fast the needs fall. */
function speeds(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [label, hour] of [['awake', 8], ['night', 23]] as const) {
    const t = new Date(2026, 0, 5, hour).getTime();
    const life: Life = newLife(t);
    Object.assign(life, { food: 1, fun: 1, love: 1, litter: 0, bladder: 0 });
    const first: Record<string, number> = {};
    for (let h = 0.25; h <= 48 && Object.keys(first).length < 3; h += 0.25) {
      pass(life, t + h * HOUR, false);
      for (const need of wants(life)) first[need] ??= h;
    }
    out[`${label}: hours to hungry / bored / lonely`] = ['food', 'fun', 'love'].map((n) => (first[n] ? f(first[n]!, 1) : '>48')).join(' / ');
  }
  // From the real clock: 22:00 to 7:00 is nine hours at a third of the pace.
  out['isNight 22:00, 6:59, 7:00'] = [22, 6.99, 7].map((h) => isNight(new Date(2026, 0, 5, Math.floor(h), (h % 1) * 60).getTime())).join(' ');
  return out;
}

/** What happens to a person who forgets things: how often something is wrong, and illness in detail. */
function humanReport(p: Player, days: number, runs: number): Record<string, string> {
  const all: Run[] = [];
  for (let seed = 1; seed <= runs; seed++) all.push(play(p, days, seed));
  const visits = visitsOf(all);
  const per = (n: number): string => f(n / runs / (days / 10), 2);
  const mess = visits.filter((v) => v.messes > 0).length;
  const sick = all.flatMap((r) => r.sick);
  const gaps = all.flatMap((r) => r.sick.slice(1).map((d, i) => d - r.sick[i]!));
  const days_ = all.flatMap((r) => r.days);
  const flips = all.map((r) => r.days.slice(1).filter((d, i) => d.build !== r.days[i]!.build).length / (days / 10));
  const things = visits.map((v) => v.chores);
  return {
    'visits/day': f(visits.length / runs / days, 1),
    'chores/visit': f(mean(things), 2),
    'chores 0 / 1-3 / 4+ %': [0, 1, 4].map((lo, i) => pct(things.map((c) => (i === 0 ? c === 0 : i === 1 ? c >= 1 && c <= 3 : c >= 4)))).join(' / '),
    'mess seen %': f((mess / visits.length) * 100, 0),
    'grubby fur seen %': pct(visits.map((v) => v.grubby)),
    'wish waiting %': pct(visits.map((v) => v.wish)),
    'ill when opened %': pct(visits.map((v) => v.ill)),
    'illnesses/10d': per(sick.length),
    'which (of all)': Object.entries(all.flatMap((r) => r.sickIds).reduce<Record<string, number>>((m, id) => ({ ...m, [id]: (m[id] ?? 0) + 1 }), {})).map(([k, n]) => `${k.slice(0, 4)}${f((n / Math.max(1, sick.length)) * 100, 0)}`).join(' '),
    'days between illnesses': gaps.length ? f(mean(gaps), 1) : '-',
    'runs with no illness %': pct(all.map((r) => r.sick.length === 0)),
    'vet runs %': pct(all.map((r) => r.days.some((d) => d.vet))),
    'vet visits/30d': f(all.reduce((n, r) => n + r.days.filter((d, i) => d.vet && !(i > 0 && r.days[i - 1]!.vet)).length, 0) / runs / (days / 30), 2),
    'wrong medicine/run': f(mean(all.map((r) => r.wrong)), 1),
    'build changes/10d': f(mean(flips), 1),
    'chubby+fat days %': pct(days_.map((d) => d.build === 'fat' || d.build === 'chubby')),
    'fat days %': pct(days_.map((d) => d.build === 'fat')),
    'skinny+slim days %': pct(days_.map((d) => d.build === 'skinny' || d.build === 'slim')),
    'income/day': f(mean(all.map((r) => r.earned / days)), 1),
    'stickers by day 7/14/30': [7, 14, 30].map((n) => f(mean(all.map((r) => r.stickers.filter((s) => s.day < n).length)), 1)).join(' / '),
    'stickers by day 90': f(mean(all.map((r) => r.stickers.length)), 1),
  };
}

/** The first days of an ordinary player: buttons, what was bought, stickers. */
function startReport(p: Player, runs: number): Record<string, string> {
  const all: Run[] = [];
  for (let seed = 1; seed <= runs; seed++) all.push(play(p, 30, seed));
  const row = (n: number): string => {
    const d = (r: Run) => r.days[n]!;
    return `${f(mean(all.map((r) => r.days.slice(0, n + 1).reduce((t, d) => t + d.income, 0))), 0)} earned, ${f(mean(all.map((r) => r.bought.filter((b) => b.day <= n).length)), 1)} items, ${f(mean(all.map((r) => r.stickers.filter((s) => s.day <= n).length)), 1)} stickers, ${f(mean(all.map((r) => d(r).buttons)), 0)} in hand`;
  };
  const out: Record<string, string> = {};
  for (const n of [0, 2, 6, 13, 29]) out[`day ${n + 1}`] = row(n);
  return out;
}

/** A trap and the way out: `bad` until the kitten is fat (or `limit` days), then sensible care until it is fit again. */
export function trapReport(bad: Player, runs: number, limit = 20): Record<string, string> {
  const sensible: Player = { ...HUMANS.careful!, visits: at(8, 14, 20), minutes: [2, 2], toys: ['wand'] };
  const chubby: number[] = [], fat: number[] = [], peak: number[] = [], back: number[] = [], sick: number[] = [], mess: number[] = [], offended: number[] = [];
  for (let seed = 1; seed <= runs; seed++) {
    let fatDay = -1;
    const run = play((day, life) => {
      if (fatDay < 0 && (life.weight >= 1.2 || day >= limit)) fatDay = day;
      return fatDay >= 0 ? sensible : bad;
    }, limit + 25, seed);
    const c = run.days.findIndex((d) => d.build === 'chubby' || d.build === 'fat');
    const g = run.days.findIndex((d) => d.build === 'fat');
    const top = run.days.reduce((m, d, i) => (d.weight > run.days[m]!.weight ? i : m), 0);
    const fit = run.days.findIndex((d, i) => i > top && d.weight < 0.5);
    chubby.push(c < 0 ? 99 : c + 1);
    fat.push(g < 0 ? 99 : g + 1);
    peak.push(run.days[top]!.weight);
    back.push(fit < 0 ? 99 : fit - top);
    sick.push(run.sick.filter((d) => d <= (fatDay < 0 ? limit : fatDay)).length);
    mess.push(run.days.filter((d, i) => i < (fatDay < 0 ? limit : fatDay) && d.messes > 0).length);
    offended.push(run.days.filter((d) => d.mood === 'offended').length);
  }
  const q = (xs: number[]): string => `${f(quantile(xs, 0.1), 0)}..${f(quantile(xs, 0.9), 0)}`;
  return {
    'chubby after day (mean)': f(mean(chubby), 1),
    'fat after day (mean)': f(mean(fat), 1),
    'fat after day p10..p90': q(fat),
    'peak weight (mean)': f(mean(peak), 2),
    'days back to fit (mean)': f(mean(back), 1),
    'days back p10..p90': q(back),
    'illnesses on the way in (mean)': f(mean(sick), 2),
    'days with a mess on the way in': f(mean(mess), 1),
    'offended days (mean)': f(mean(offended), 1),
  };
}

export function crowdReport(runs = RUNS): void {
  const table: Record<string, Record<string, string>> = {};
  const shops: Record<string, Record<string, string>> = {};
  for (const [name, p] of Object.entries(CROWD)) {
    table[name] = lifeReport(p, 30, runs);
    shops[name] = shopReport(p, Math.max(30, runs / 3 | 0));
  }
  const rows = (t: Record<string, Record<string, string>>): void => {
    const keys = Object.keys(Object.values(t)[0]!);
    for (const k of keys) console.log(`${k.padEnd(26)}| ${Object.values(t).map((r) => String(r[k]).padStart(9)).join(' ')}`);
  };
  console.log(`\nPlayers: ${Object.keys(CROWD).map((n) => n.slice(0, 9).padStart(9)).join(' ')}`);
  console.log('\n== 30 days, state on opening the game ==');
  rows(table);
  console.log('\n== shop, 120 days ==');
  rows(shops);
  const back_: Record<string, Record<string, string>> = {};
  for (const gone of [1, 2, 3, 7, 30]) back_[`away ${gone} d`] = returnReport(gone, runs);
  back_['away 7 d, 2 min'] = returnReport(7, runs, CROWD['two minutes']!);
  back_['away 30 d, 2 min'] = returnReport(30, runs, CROWD['two minutes']!);
  console.log('\n== back after an absence (two visits: 8:00 and 19:30) ==');
  const keys = Object.keys(Object.values(back_)[0]!);
  console.log(`${''.padEnd(26)}| ${Object.keys(back_).map((n) => n.padStart(16)).join(' ')}`);
  for (const k of keys) console.log(`${k.padEnd(26)}| ${Object.values(back_).map((r) => String(r[k]).padStart(16)).join(' ')}`);
  const humans: Record<string, Record<string, string>> = {};
  for (const [name, p] of Object.entries(HUMANS)) humans[name] = humanReport(p, 60, runs);
  console.log('\n== people, 60 days ==');
  rows(humans);
  console.log(`\n== the first month of the typical player (${Object.keys(HUMANS).length} kinds above) ==`);
  console.table(startReport(HUMANS.typical!, runs));
  const traps: Record<string, Record<string, string>> = {
    'treats and wet food (kid)': trapReport(CROWD.kid!, runs),
    'spoiling 5x/day': trapReport(PLAYERS.spoiling, runs),
    'dry, no play': trapReport(HUMANS['dry, no play']!, runs),
    'treats 2 per visit': trapReport(HUMANS['treat feeder']!, runs),
  };
  console.log('\n== two traps and the way out ==');
  rows(traps);
  console.log('\n== night and speed ==');
  console.table({ ...nightReport(), ...speeds() });
}

if (import.meta.url === `file://${globalThis.process?.argv?.[1]}`) crowdReport();
