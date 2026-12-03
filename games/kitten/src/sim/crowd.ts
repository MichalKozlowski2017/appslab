import { mean, play, type Player, PLAYERS, type Run, SHOP_TOTAL, type Visit } from './bot.ts';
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
  console.log('\n== night and speed ==');
  console.table({ ...nightReport(), ...speeds() });
}

if (import.meta.url === `file://${globalThis.process?.argv?.[1]}`) crowdReport();
