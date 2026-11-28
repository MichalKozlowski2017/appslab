/**
 * Product catalog: one list feeds packing, promo hunting and (later) recipes and the weekly leaflet.
 * Names live in sim/locales (key = product id). Prices are in grosze (1/100 PLN) and are only the bundled
 * fallback: the live price pack from the server overrides them (sim/prices.ts).
 */
import type { Shape } from './shape.ts';

export type Category = 'dairy' | 'bakery' | 'produce' | 'pantry' | 'meat' | 'drinks' | 'sweets';

export interface Product {
  id: string;
  /** Placeholder art for the grey prototype. */
  emoji: string;
  category: Category;
  /** Cells in the bag grid, [x, y] with y pointing down. */
  shape: Shape;
  /** 1 light, 2 medium, 3 heavy. */
  weight: 1 | 2 | 3;
  /** Gets crushed under a heavy load. */
  fragile: boolean;
  /** Bundled fallback price in grosze (one pack). */
  price: number;
  /** Portions in one pack (recipes count in portions: 10 eggs, 4 x 250 g of flour). */
  pack: number;
  /** Days the product keeps in good conditions (chilled ones: in a fridge). */
  keeps: number;
  /** Needs cooling: without a fridge it goes off much sooner. */
  chilled: boolean;
}

const I: Shape = [[0, 0]];
const H2: Shape = [[0, 0], [1, 0]];
const V2: Shape = [[0, 0], [0, 1]];
const H3: Shape = [[0, 0], [1, 0], [2, 0]];
const SQ: Shape = [[0, 0], [1, 0], [0, 1], [1, 1]];
const L3: Shape = [[0, 0], [0, 1], [1, 1]];

export const PRODUCTS: readonly Product[] = [
  { id: 'milk', emoji: '🥛', category: 'dairy', shape: V2, weight: 2, fragile: false, price: 429, pack: 4, keeps: 4, chilled: true },
  { id: 'eggs', emoji: '🥚', category: 'dairy', shape: H2, weight: 1, fragile: true, price: 1299, pack: 10, keeps: 10, chilled: true },
  { id: 'butter', emoji: '🧈', category: 'dairy', shape: I, weight: 1, fragile: false, price: 749, pack: 4, keeps: 10, chilled: true },
  { id: 'cheese', emoji: '🧀', category: 'dairy', shape: I, weight: 1, fragile: false, price: 699, pack: 4, keeps: 8, chilled: true },
  { id: 'yogurt', emoji: '🥣', category: 'dairy', shape: I, weight: 1, fragile: false, price: 249, pack: 1, keeps: 5, chilled: true },
  { id: 'quark', emoji: '🍥', category: 'dairy', shape: I, weight: 1, fragile: false, price: 529, pack: 2, keeps: 4, chilled: true },
  { id: 'cream', emoji: '🥄', category: 'dairy', shape: I, weight: 1, fragile: false, price: 349, pack: 2, keeps: 5, chilled: true },
  { id: 'bread', emoji: '🍞', category: 'bakery', shape: H2, weight: 1, fragile: true, price: 549, pack: 4, keeps: 3, chilled: false },
  { id: 'baguette', emoji: '🥖', category: 'bakery', shape: H3, weight: 1, fragile: true, price: 399, pack: 2, keeps: 1, chilled: false },
  { id: 'croissant', emoji: '🥐', category: 'bakery', shape: I, weight: 1, fragile: true, price: 299, pack: 1, keeps: 1, chilled: false },
  { id: 'potatoes', emoji: '🥔', category: 'produce', shape: SQ, weight: 3, fragile: false, price: 699, pack: 4, keeps: 14, chilled: false },
  { id: 'apples', emoji: '🍎', category: 'produce', shape: H2, weight: 2, fragile: false, price: 399, pack: 4, keeps: 10, chilled: false },
  { id: 'tomatoes', emoji: '🍅', category: 'produce', shape: I, weight: 1, fragile: true, price: 649, pack: 4, keeps: 4, chilled: false },
  { id: 'bananas', emoji: '🍌', category: 'produce', shape: L3, weight: 1, fragile: true, price: 599, pack: 4, keeps: 4, chilled: false },
  { id: 'carrots', emoji: '🥕', category: 'produce', shape: V2, weight: 1, fragile: false, price: 349, pack: 4, keeps: 10, chilled: false },
  { id: 'cucumber', emoji: '🥒', category: 'produce', shape: V2, weight: 1, fragile: false, price: 399, pack: 2, keeps: 5, chilled: false },
  { id: 'onions', emoji: '🧅', category: 'produce', shape: I, weight: 1, fragile: false, price: 329, pack: 4, keeps: 20, chilled: false },
  { id: 'watermelon', emoji: '🍉', category: 'produce', shape: SQ, weight: 3, fragile: false, price: 1499, pack: 6, keeps: 4, chilled: false },
  { id: 'flour', emoji: '🌾', category: 'pantry', shape: V2, weight: 3, fragile: false, price: 329, pack: 4, keeps: 60, chilled: false },
  { id: 'sugar', emoji: '🍬', category: 'pantry', shape: V2, weight: 3, fragile: false, price: 379, pack: 4, keeps: 365, chilled: false },
  { id: 'rice', emoji: '🍚', category: 'pantry', shape: H2, weight: 2, fragile: false, price: 649, pack: 4, keeps: 120, chilled: false },
  { id: 'pasta', emoji: '🍝', category: 'pantry', shape: H2, weight: 1, fragile: false, price: 499, pack: 4, keeps: 120, chilled: false },
  { id: 'oil', emoji: '🫒', category: 'pantry', shape: V2, weight: 2, fragile: false, price: 999, pack: 6, keeps: 120, chilled: false },
  { id: 'cannedTomatoes', emoji: '🥫', category: 'pantry', shape: I, weight: 2, fragile: false, price: 399, pack: 1, keeps: 365, chilled: false },
  { id: 'cinnamon', emoji: '🧂', category: 'pantry', shape: I, weight: 1, fragile: false, price: 299, pack: 6, keeps: 365, chilled: false },
  { id: 'honey', emoji: '🍯', category: 'pantry', shape: I, weight: 2, fragile: false, price: 2199, pack: 6, keeps: 365, chilled: false },
  { id: 'coffee', emoji: '☕', category: 'drinks', shape: I, weight: 1, fragile: false, price: 1999, pack: 10, keeps: 90, chilled: false },
  { id: 'tea', emoji: '🍵', category: 'drinks', shape: I, weight: 1, fragile: false, price: 699, pack: 10, keeps: 180, chilled: false },
  { id: 'juice', emoji: '🧃', category: 'drinks', shape: V2, weight: 2, fragile: false, price: 599, pack: 4, keeps: 30, chilled: false },
  { id: 'water', emoji: '💧', category: 'drinks', shape: V2, weight: 3, fragile: false, price: 229, pack: 4, keeps: 365, chilled: false },
  { id: 'chicken', emoji: '🍗', category: 'meat', shape: H2, weight: 2, fragile: false, price: 1239, pack: 2, keeps: 2, chilled: true },
  { id: 'chocolate', emoji: '🍫', category: 'sweets', shape: H2, weight: 1, fragile: false, price: 549, pack: 2, keeps: 60, chilled: false },
  { id: 'popcorn', emoji: '🍿', category: 'sweets', shape: SQ, weight: 1, fragile: true, price: 699, pack: 3, keeps: 30, chilled: false },
];

const BY_ID = new Map(PRODUCTS.map((p) => [p.id, p]));

export function product(id: string): Product {
  const p = BY_ID.get(id);
  if (!p) throw new Error(`unknown product: ${id}`);
  return p;
}

export const PRODUCT_IDS: readonly string[] = PRODUCTS.map((p) => p.id);
