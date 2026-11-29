/**
 * What the player has unlocked so far. The game teaches by playing: the first day is one neighbour and a calm
 * shop, later days add cooking for yourself with the pantry and the home. (Redesign v2.0: the shop has no
 * clock and no promo hour; the leaflet with its finds comes on the second day once it is built.)
 * One-time introductions are remembered as "seen" flags in the save.
 */
import { UPGRADES } from './upgrades.ts';

/** The day (0-based) each feature first shows up. */
export const UNLOCK_DAY = {
  forMe: 2,
} as const;

export interface Features {
  /** Shopping for yourself from the cookbook, with the pantry at home. */
  forMe: boolean;
  /** Home upgrades (and the practice corner there). */
  home: boolean;
}

export interface ProgressState {
  day: number;
  piggy: number;
  upgrades: readonly string[];
  seen: readonly string[];
}

const cheapest = Math.min(...UPGRADES.map((u) => u.price));

export function features(s: ProgressState): Features {
  const forMe = s.day >= UNLOCK_DAY.forMe;
  return {
    forMe,
    // Home opens once the piggy bank can afford something (and stays open), at the earliest the day after the
    // cookbook, so two new things never come at once.
    home: s.day > UNLOCK_DAY.forMe && (s.seen.includes('home') || s.upgrades.length > 0 || s.piggy >= cheapest),
  };
}

/** One-time introductions, in the order the player meets them. */
export type Intro = 'firstTrip' | 'cookbook' | 'home' | 'pack' | 'fragile';

export const isNew = (seen: readonly string[], intro: Intro): boolean => !seen.includes(intro);

export function markSeen(seen: readonly string[], intro: Intro): string[] {
  return seen.includes(intro) ? [...seen] : [...seen, intro];
}
