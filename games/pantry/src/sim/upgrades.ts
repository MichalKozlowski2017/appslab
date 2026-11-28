/**
 * Home upgrades bought with the piggy bank. The game starts with a bare pantry (no cooling): dairy and meat
 * go off within a day or two, so a fridge is the first big goal. Good housekeeping (promos, remembering the
 * pantry, no waste) fills the piggy bank faster; wasted food is taken out of it.
 */
import { product } from './catalog.ts';
import type { Stock } from './pantry.ts';

export interface Upgrade {
  id: 'breadBox' | 'fridge' | 'board' | 'freezer';
  emoji: string;
  /** Grosze. */
  price: number;
  /** Must be owned first. */
  needs: Upgrade['id'] | null;
}

export const UPGRADES: readonly Upgrade[] = [
  { id: 'breadBox', emoji: '🧺', price: 1500, needs: null },
  { id: 'fridge', emoji: '🧊', price: 4000, needs: null },
  { id: 'board', emoji: '📋', price: 3000, needs: null },
  { id: 'freezer', emoji: '❄️', price: 9000, needs: 'fridge' },
];

export type Owned = readonly string[];

/** Without a fridge chilled food keeps about a quarter as long (at least a day). */
const roomDays = (keeps: number) => Math.max(1, Math.round(keeps / 4));
const BREAD_BOX_DAYS = 2;
const FROZEN_DAYS = 30;
const freezable = (id: string) => ['meat', 'bakery'].includes(product(id).category);

/** Days a product keeps at home with these upgrades. */
export function keepsFor(id: string, owned: Owned): number {
  const p = product(id);
  if (owned.includes('freezer') && freezable(id)) return FROZEN_DAYS;
  let days = p.chilled && !owned.includes('fridge') ? roomDays(p.keeps) : p.keeps;
  if (p.category === 'bakery' && owned.includes('breadBox')) days += BREAD_BOX_DAYS;
  return days;
}

/** How long a call home from the shop shows the pantry (s); the board by the fridge doubles it. */
export const peekSeconds = (owned: Owned): number => (owned.includes('board') ? 5 : 2.5);

export function upgrade(id: string): Upgrade {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u) throw new Error(`unknown upgrade: ${id}`);
  return u;
}

export type BuyState = 'owned' | 'locked' | 'short' | 'ready';

export function buyState(id: string, owned: Owned, piggy: number): BuyState {
  const u = upgrade(id);
  if (owned.includes(id)) return 'owned';
  if (u.needs && !owned.includes(u.needs)) return 'locked';
  return piggy >= u.price ? 'ready' : 'short';
}

/**
 * Things already at home move into the new appliance: their best-before day moves by the difference
 * the upgrade makes (milk bought yesterday keeps longer once it is in the fridge).
 */
export function applyUpgrade(stock: readonly Stock[], before: Owned, after: Owned, day: number): Stock[] {
  return stock.map((s) => {
    const delta = keepsFor(s.product, after) - keepsFor(s.product, before);
    return delta > 0 && s.expires >= day ? { ...s, expires: s.expires + delta } : { ...s };
  });
}
