import type { Rng } from '@appslab/core';
import { type RoomId, stationOf, type StationId } from './home.ts';
import { build, FOODS, type Life, LITTER_FULL, wants } from './life.ts';

type Play = 'wand' | 'laser' | 'ball' | 'mouse' | 'hide' | 'brush' | 'trick' | 'treat' | 'wet' | 'photo' | 'bubbles' | 'fish' | 'cups' | 'easel' | 'hurdles';
type Seat = Extract<StationId, 'sofa' | 'tree-top' | 'carton' | 'bed' | 'washer-top' | 'fridge' | 'wardrobe' | 'piano' | 'aquarium' | 'tunnel' | 'cat-shelf' | 'window-seat' | 'hammock'>;
export type WishId = Play | Seat;

const PLAYS: Record<Play, RoomId> = { wand: 'living', laser: 'living', ball: 'living', mouse: 'bedroom', hide: 'bedroom', brush: 'bath', trick: 'kitchen', treat: 'kitchen', wet: 'kitchen', photo: 'living', bubbles: 'balcony', fish: 'kitchen', cups: 'bedroom', easel: 'living', hurdles: 'balcony' };
const SEATS: readonly Seat[] = ['sofa', 'tree-top', 'carton', 'bed', 'washer-top', 'fridge', 'wardrobe', 'piano', 'aquarium', 'tunnel', 'cat-shelf', 'window-seat', 'hammock'];
export const WISH_PAY = 2;
/** The first visit of the day has two wishes, the second soon after the first: nobody waits for minutes. A later visit has the third. */
const NEXT_AFTER = [45_000, 3 * 3_600_000, 12 * 3_600_000] as const;

export const wishRoom = (id: WishId): RoomId => (id in PLAYS ? PLAYS[id as Play] : stationOf(id as Seat).room);

/** Things it could ask for with what there is in the flat. */
export function choices(life: Life): WishId[] {
  const heavy = build(life) === 'fat';
  const up = Object.values(life.decor);
  return [
    ...(Object.keys(PLAYS) as Play[]).filter((id) => (id !== 'treat' && id !== 'wet') || (life.stock[id] && life.food < 0.9 && !heavy)),
    ...SEATS.filter((id) => {
      const { needs, behind, y, tight } = stationOf(id);
      return (!needs || up.includes(needs)) && !(behind && up.includes(behind)) && !(heavy && (y > 0.6 || tight));
    }),
  ];
}

/** Comes up with a wish when it is time. Never the same one twice in a row. */
export function dream(life: Life, now: number, rng: Rng): WishId | null {
  const { wish } = life;
  // The piece is gone, or it is too fat for it by now.
  if (wish.id && !(wish.id in PLAYS) && !choices(life).includes(wish.id)) wish.id = null;
  if (wish.next > now + NEXT_AFTER[2]) wish.next = now;
  if (wish.id || now < wish.next || life.ill || life.vetUntil > now) return null;
  wish.id = rng.pick(choices(life).filter((id) => id !== wish.last));
  return wish.id;
}

/** The wish that a dandelion makes come true: what it dreams of, or else something it thinks of at once. */
export function wishNow(life: Life, now: number, rng: Rng): WishId | null {
  if (!life.wish.id) life.wish.next = Math.min(life.wish.next, now);
  return life.wish.id ?? dream(life, now, rng);
}

/** The player did it. True when that was the wish. */
export function fulfil(life: Life, id: WishId, now: number): boolean {
  const { wish } = life;
  if (wish.id !== id) return false;
  const gap = NEXT_AFTER[wish.done % NEXT_AFTER.length]!;
  life.wish = { id: null, last: id, done: wish.done + 1, next: now + gap };
  life.buttons += WISH_PAY;
  life.love = Math.min(1, life.love + 0.06);
  return true;
}

/** An illness this near would come while the kitten is alone. Below it, hours pass before anything happens. */
const BREWING = 0.9;

/** Nothing is left to do, and nothing that would make the kitten ill once it is alone: the next wish is far away too. */
export function settled(life: Life, now: number): boolean {
  const { wish, food, bowl, fun, love, litter, dirt, wet, coat } = life;
  const fresh = bowl.amount < 0.02 || bowl.age < FOODS[bowl.kind].spoils / 2;
  return !life.ill && life.vetUntil <= now && !life.messes.length && !wants(life).length
    && Object.values(life.risk).every((risk) => risk < BREWING)
    && litter < LITTER_FULL - 1 && dirt < 0.6 && wet <= 0 && coat > 0.3 && fresh
    && !wish.id && wish.next > now + 600_000 && food + bowl.amount > 0.5 && fun > 0.45 && love > 0.45;
}
