import { ripe } from './garden.ts';
import { cureOf, dueAt } from './health.ts';
import { type Life, pass, wants } from './life.ts';
import { dayKey } from './story.ts';

/** What the kitten calls the player back for, the most urgent first. */
export const CALLS = ['home', 'ill', 'mess', 'food', 'litter', 'love', 'fun', 'gift', 'ripe', 'wish'] as const;
export type CallId = (typeof CALLS)[number];
export interface Call { at: number; id: CallId }

const HOUR = 3_600_000;
/** Nobody is woken up. */
const MORNING = 9;
const EVENING = 20.5;
/** Hours of silence before each call. They grow, and after about a week the kitten waits quietly. */
const GAPS = [4, 5, 16, 30, 24, 48] as const;
const DAY = 24 * HOUR;

const waking = (time: number): boolean => {
  const d = new Date(time);
  const hour = d.getHours() + d.getMinutes() / 60;
  return hour >= MORNING && hour < EVENING;
};

/** When the kitten can say that it has just fallen ill, if it does within a week. */
function falling(left: Life, now: number, today: string, skip: number): number | null {
  const ailing = (at: number): boolean => {
    const life = structuredClone(left);
    pass(life, at);
    return life.ill !== null;
  };
  if (left.ill) return null;
  // Every illness lasts longer than half a day, so a look every half a day finds it, and then the hour.
  let at = now;
  while (!ailing(at + DAY / 2)) if ((at += DAY / 2) > now + 7 * DAY) return null;
  for (const end = at + 2 * DAY; at < end; ) {
    at += HOUR / 2;
    if (waking(at) && reasons(left, at, today, skip).includes('ill')) return at;
  }
  return null;
}

/** What is true at that moment if nobody opens the game before it. `today` is the day of the latest gift. */
function reasons(left: Life, at: number, today: string, skip: number): CallId[] {
  const life = structuredClone(left);
  pass(life, at);
  if (life.vetUntil > at) return [];
  const needs = wants(life);
  const { ill, wish } = life;
  const valid: Record<CallId, boolean> = {
    home: life.cone > left.cone && life.cone > at,
    ill: !!ill && at >= dueAt(ill, cureOf(ill)),
    mess: life.messes.length > left.messes.length,
    food: needs.includes('food'),
    litter: needs.includes('litter'),
    love: needs.includes('love'),
    // A sick kitten does not play.
    fun: !ill && needs.includes('fun'),
    gift: dayKey(new Date(at), skip) !== today,
    ripe: life.garden.some(ripe),
    // The one it already has is known.
    wish: !ill && wish.id === null && wish.next <= at,
  };
  return CALLS.filter((id) => valid[id]);
}

/** The calls for the coming week, as if the player left now and did not come back. The least used reason goes first, only an illness does not wait for its turn. */
export function plan(life: Life, now: number, today: string, skip = 0): Call[] {
  const calls: Call[] = [];
  const used = (id: CallId): number => calls.filter((c) => c.id === id).length;
  let at = now;
  let ill = falling(life, now, today, skip);
  for (const gap of GAPS) {
    at += gap * HOUR;
    for (let tries = 0; tries < 48; tries++, at += HOUR / 2) {
      const [id] = waking(at) ? reasons(life, at, today, skip).sort((a, b) => used(a) - used(b)) : [];
      if (ill && at >= ill) {
        at = ill;
        ill = null;
        calls.push({ at, id: 'ill' });
        break;
      }
      if (!id) continue;
      calls.push({ at, id });
      break;
    }
  }
  return calls;
}
