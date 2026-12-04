import { expect, it } from 'vitest';
import { play } from './bot.ts';
import { type Call, CALLS, plan } from './calls.ts';
import { CROWD, HUMANS } from './crowd.ts';
import { newLife, pass, wants } from './life.ts';
import { dayKey } from './story.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const MORNING = new Date(2026, 0, 5, 8).getTime();
const planned = (life: Parameters<typeof plan>[0]): Call[] => plan(life, life.at, dayKey(new Date(life.at)));

const states = Object.entries({ ...CROWD, ...HUMANS }).flatMap(([name, player]) => [2, 5, 9, 16].map((days) => ({ name: `${name}, day ${days}`, life: play(player, days, days).life })));

it.each(states)('calls come in daylight, ever more rarely, and stop after about a week: $name', ({ life }) => {
  const calls = planned(life);
  expect(calls.length).toBeGreaterThan(2);
  let last = life.at;
  for (const { at, id } of calls) {
    const hour = new Date(at).getHours();
    expect(hour).toBeGreaterThanOrEqual(9);
    expect(hour).toBeLessThan(21);
    // Only an illness does not wait.
    if (id !== 'ill') expect(at - last).toBeGreaterThanOrEqual(4 * HOUR);
    last = at;
  }
  expect(calls.filter((c) => c.at < life.at + DAY && c.id !== 'ill').length).toBeLessThanOrEqual(2);
  expect(last - life.at).toBeLessThan(10 * DAY);
  expect(new Set(calls.map((c) => c.id)).size).toBeGreaterThan(2);
});

it.each(states)('the kitten really needs what it calls for: $name', ({ life }) => {
  for (const { at, id } of planned(life)) {
    const then = structuredClone(life);
    pass(then, at);
    expect(then.vetUntil).toBeLessThanOrEqual(at);
    if (id === 'food' || id === 'litter' || id === 'love' || id === 'fun') expect(wants(then)).toContain(id);
    if (id === 'fun' || id === 'wish') expect(then.ill).toBeNull();
    if (id === 'ill') expect(then.ill).not.toBeNull();
    if (id === 'mess') expect(then.messes.length).toBeGreaterThan(life.messes.length);
  }
});

it.each([1, 3, 7, 15, 30])('an illness is called at once, or in the morning: %i h after the player left', (hours) => {
  // Fed, so that nothing else is wrong, and ill as soon as the last medicine stops protecting it.
  const life = { ...newLife(MORNING + 2 * HOUR), risk: { cold: 1.9 }, hardy: hours };
  const call = planned(life).find((c) => c.id === 'ill')!;
  const well = structuredClone(life);
  pass(well, call.at - HOUR);
  const then = structuredClone(life);
  pass(then, call.at);
  expect(then.ill?.id).toBe('cold');
  const morning = new Date(call.at).getHours() === 9;
  expect(well.ill === null || morning).toBe(true);
});

it('says nothing while the kitten is at the vet, then that it is back', () => {
  const life = { ...newLife(MORNING), vetUntil: MORNING + 20 * HOUR };
  const [first] = planned(life);
  expect(first!.id).toBe('home');
  expect(first!.at).toBeGreaterThanOrEqual(life.vetUntil);
});

it('the morning gift counts only on a new day', () => {
  const calls = planned({ ...newLife(MORNING + 12 * HOUR), food: 1, fun: 1, love: 1, litter: 0 });
  for (const call of calls.filter((c) => c.id === 'gift')) expect(dayKey(new Date(call.at))).not.toBe(dayKey(new Date(MORNING)));
  expect(calls.some((c) => c.id === 'gift')).toBe(true);
});

it('planning changes nothing in the life of the kitten, and every reason is listed once', () => {
  const life = newLife(MORNING);
  const before = structuredClone(life);
  planned(life);
  expect(life).toEqual(before);
  expect(new Set(CALLS).size).toBe(CALLS.length);
});
