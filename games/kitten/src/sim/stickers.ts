import { age, type Life } from './life.ts';

/** Things the player does that are worth counting. */
export type Deed = 'bath' | 'brush' | 'scoop' | 'tidy' | 'cure' | 'catch' | 'hide' | 'photo' | 'gift' | 'plant' | 'fish';

/** A goal with several targets is a sticker that gets a star for each. */
interface Goal { icon: string; targets: readonly number[]; reached(life: Life): number }

const deed = (id: Deed) => (life: Life) => life.deeds[id] ?? 0;
const bought = (life: Life, costumes: boolean) => life.owned.filter((key) => /^(hat|back):/.test(key) === costumes).length;

/** Long goals, in the order most players reach them. */
export const STICKERS = {
  gift: { icon: 'basket', targets: [1], reached: deed('gift') },
  bath: { icon: 'bathtub', targets: [1, 10, 30], reached: deed('bath') },
  photo: { icon: 'camera', targets: [3, 12, 30], reached: deed('photo') },
  hide: { icon: 'carton', targets: [5, 35, 120], reached: deed('hide') },
  catch: { icon: 'wand', targets: [30, 200, 800], reached: deed('catch') },
  fish: { icon: 'fish', targets: [50, 400, 1500], reached: deed('fish') },
  scoop: { icon: 'litter-box', targets: [25, 70, 200], reached: deed('scoop') },
  week: { icon: 'moon', targets: [7], reached: age },
  brush: { icon: 'brush', targets: [10, 30, 80], reached: deed('brush') },
  tricks: { icon: 'hoop', targets: [9], reached: (life) => Object.values(life.tricks).reduce<number>((sum, skill) => sum + (skill ?? 0), 0) },
  cure: { icon: 'stethoscope', targets: [1], reached: deed('cure') },
  wish: { icon: 'star', targets: [20, 50, 120], reached: (life) => life.wish.done },
  garden: { icon: 'watering-can', targets: [10, 30, 80], reached: deed('plant') },
  tidy: { icon: 'towel', targets: [10, 30, 80], reached: deed('tidy') },
  treasures: { icon: 'ball', targets: [14, 28, 60], reached: deed('gift') },
  hats: { icon: 'shop/hat-crown', targets: [4, 8], reached: (life) => bought(life, true) },
  month: { icon: 'heart', targets: [30, 90, 180], reached: age },
  home: { icon: 'sofa', targets: [8, 16, 28], reached: (life) => bought(life, false) },
} as const satisfies Record<string, Goal>;
export type StickerId = keyof typeof STICKERS;
export const STICKER_IDS = Object.keys(STICKERS) as StickerId[];
export const STAR_COUNT = STICKER_IDS.reduce((sum, id) => sum + STICKERS[id].targets.length, 0);
/** Buttons for the first star. The second pays twice as much. */
export const STICKER_PAY = 4;

export function count(life: Life, id: Deed, much = 1): void {
  life.deeds[id] = (life.deeds[id] ?? 0) + much;
}

/** Stars of a sticker. `stickers` holds its id once for each. */
export const stars = (life: Life, id: StickerId): number => life.stickers.filter((s) => s === id).length;

/** What the next star asks for, or the last one when all are there. */
export function target(life: Life, id: StickerId): number {
  const { targets } = STICKERS[id] as Goal;
  return targets[Math.min(stars(life, id), targets.length - 1)]!;
}

/** How far the next star is, 0..1. */
export const progress = (life: Life, id: StickerId): number => Math.min(1, STICKERS[id].reached(life) / target(life, id));

/** Gives the next star that is due, one at a time, and the buttons for it. */
export function award(life: Life): { id: StickerId; pay: number } | null {
  const id = STICKER_IDS.find((s) => stars(life, s) < STICKERS[s].targets.length && progress(life, s) >= 1);
  if (!id) return null;
  life.stickers.push(id);
  const pay = STICKER_PAY * stars(life, id);
  life.buttons += pay;
  return { id, pay };
}
