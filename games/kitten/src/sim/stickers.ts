import { HATS } from './decor.ts';
import { age, type Life } from './life.ts';

/** Things the player does that are worth counting. */
export type Deed = 'bath' | 'brush' | 'scoop' | 'tidy' | 'cure' | 'catch' | 'hide' | 'photo' | 'gift' | 'plant';

interface Goal { icon: string; target: number; reached(life: Life): number }

const deed = (id: Deed) => (life: Life) => life.deeds[id] ?? 0;
const bought = (life: Life, hats: boolean) => life.owned.filter((key) => key.startsWith('hat:') === hats).length;

/** Long goals, in the order most players reach them. */
export const STICKERS = {
  gift: { icon: 'basket', target: 1, reached: deed('gift') },
  bath: { icon: 'bathtub', target: 1, reached: deed('bath') },
  photo: { icon: 'camera', target: 3, reached: deed('photo') },
  hide: { icon: 'carton', target: 5, reached: deed('hide') },
  catch: { icon: 'wand', target: 30, reached: deed('catch') },
  scoop: { icon: 'litter-box', target: 25, reached: deed('scoop') },
  week: { icon: 'moon', target: 7, reached: age },
  brush: { icon: 'brush', target: 10, reached: deed('brush') },
  tricks: { icon: 'hoop', target: 9, reached: (life) => Object.values(life.tricks).reduce<number>((sum, skill) => sum + (skill ?? 0), 0) },
  cure: { icon: 'stethoscope', target: 1, reached: deed('cure') },
  wish: { icon: 'star', target: 20, reached: (life) => life.wish.done },
  garden: { icon: 'watering-can', target: 10, reached: deed('plant') },
  tidy: { icon: 'towel', target: 10, reached: deed('tidy') },
  treasures: { icon: 'ball', target: 14, reached: deed('gift') },
  hats: { icon: 'shop/hat-crown', target: Object.keys(HATS).length / 2, reached: (life) => bought(life, true) },
  month: { icon: 'heart', target: 30, reached: age },
  home: { icon: 'sofa', target: 12, reached: (life) => bought(life, false) },
} as const satisfies Record<string, Goal>;
export type StickerId = keyof typeof STICKERS;
export const STICKER_IDS = Object.keys(STICKERS) as StickerId[];
export const STICKER_PAY = 4;

export function count(life: Life, id: Deed): void {
  life.deeds[id] = (life.deeds[id] ?? 0) + 1;
}

/** How far a sticker is, 0..1. */
export const progress = (life: Life, id: StickerId): number => Math.min(1, STICKERS[id].reached(life) / STICKERS[id].target);

/** Gives the next sticker that is due, one at a time. */
export function award(life: Life): StickerId | null {
  const id = STICKER_IDS.find((s) => !life.stickers.includes(s) && progress(life, s) >= 1);
  if (!id) return null;
  life.stickers.push(id);
  life.buttons += STICKER_PAY;
  return id;
}
