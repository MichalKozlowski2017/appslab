/**
 * Anonymous statistics of the kitten (owner, 2026-12-05: variant A as in the letters game and Bystrzakowo, on by default,
 * a switch in the settings, numbers public on mkdev.com.pl/apps/kitten/stats).
 * No install, session or device id, and never the kitten's name or anything else the player typed.
 * The context is coarse on purpose: days since install go in ranges, so events can't be chained into one player.
 * Only the daily `active` event has the exact day, and only on the days returns are counted for (1, 3, 7, 14, 30).
 *
 * Events (service kitten-stats, /api/events):
 * - launch, active, visit, error: from the shared queue (@appslab/core Stats);
 * - return: the game came back to the screen (cold: started anew): how long it was away (range), the mood, at the vet,
 *   ill, new messes. Not on the very first start of a new kitten;
 * - use: a tool from the bar, or why the kitten would not (away, mood, busy);
 * - round: a game with a result ended (fishing, cups, hurdles): score, played to the end, a record;
 * - feed, buy, cure, wish: care and the button shop;
 * - funnel: naming the kitten, the shop, the packs (sheet, grown-up question, purchase, restore, confirmed later);
 * - setting: music, sounds, reminders, statistics.
 */
import { Stats, range } from '@appslab/core';
import { lang } from './locales/index.ts';
import { dayKey, type Save } from './sim/story.ts';

const DAY_RANGES = [0, 1, 3, 6, 13, 29, 89, 179];
const HOUR_RANGES = [0, 1, 3, 7, 12, 24, 48, 96];
/** Days after install the summary counts returns for: the only exact days ever sent. */
export const RETURN_DAYS = [1, 3, 7, 14, 30];
export const STATS_URL = 'https://kitten-stats.vercel.app/api/events';

let save: Save | null = null;

const dayNumber = (key: string): number => Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10))) / 86_400_000;
/** Kitten days (from 4 in the morning) since it came home. */
const daysSinceInstall = (): number => {
  const born = save?.life?.born;
  return born ? Math.max(0, Math.round(dayNumber(dayKey(new Date())) - dayNumber(dayKey(new Date(born))))) : 0;
};

const stats = new Stats({
  url: STATS_URL,
  queueKey: 'kitten.statsQueue',
  build: import.meta.env.VITE_APP_VERSION ?? 'dev',
  on: () => save?.stats !== false,
  context: () => ({
    days: range(daysSinceInstall(), DAY_RANGES),
    ...(save?.life?.packs.length ? { paid: true } : {}),
  }),
  lang: () => lang,
  today: () => dayKey(new Date()),
  activeData: () => (RETURN_DAYS.includes(daysSinceInstall()) ? { day: daysSinceInstall() } : {}),
  dev: Boolean(import.meta.env.DEV || import.meta.env.VITE_TEST),
});

/** At startup, after loading the save. `first`: the very first launch (no kitten yet). */
export function startStats(saved: Save, first: boolean): void {
  save = saved;
  remember(saved.stats);
  stats.start(first ? { first: true } : {});
}

/** The player switched statistics on or off (off clears the waiting events). */
export function setStatsOn(on: boolean): void {
  remember(on);
  if (!on) stats.cleared();
  else track('setting', { k: 'stats', on: true });
}

/** The boot guard in index.html runs before the save is read: it finds the switch here. */
function remember(on: boolean): void {
  try {
    if (on) localStorage.removeItem('kitten.statsOff');
    else localStorage.setItem('kitten.statsOff', '1');
  } catch {
    /* no storage: the guard may send one boot error */
  }
}

export const pendingStats = (): number => stats.pending;

export function track(name: string, data: Record<string, unknown> = {}): void {
  stats.track(name, data);
}

/** The game is on the screen again after `hours` away. */
export function trackReturn(hours: number, data: { mood: string; away: boolean; ill: boolean; news: number; cold?: boolean }): void {
  track('return', { gone: range(Math.floor(hours), HOUR_RANGES), ...data });
}
