/**
 * Recipes and neighbours. A day starts with a choice: cook for a neighbour (their request is one recipe)
 * or for yourself (pick recipes from the cookbook). The shopping list is built from the chosen recipes.
 * Names and lines live in sim/locales: recipe_<id>, neighbor_<id>, request_<id>.
 */
import { product } from './catalog.ts';
import { price } from './prices.ts';

export interface Recipe {
  id: string;
  emoji: string;
  kind: 'cake' | 'dinner' | 'soup' | 'breakfast';
  /** Product id -> portions used (a pack holds `product.pack` portions). */
  ingredients: Record<string, number>;
}

export const RECIPES: readonly Recipe[] = [
  { id: 'applePie', emoji: '🥧', kind: 'cake', ingredients: { apples: 6, flour: 2, butter: 2, sugar: 1, eggs: 3, cinnamon: 1 } },
  { id: 'pancakes', emoji: '🥞', kind: 'breakfast', ingredients: { flour: 1, milk: 2, eggs: 2, quark: 2, sugar: 1 } },
  { id: 'tomatoSoup', emoji: '🍲', kind: 'soup', ingredients: { chicken: 1, carrots: 2, onions: 1, cannedTomatoes: 2, cream: 1, rice: 1 } },
  { id: 'spaghetti', emoji: '🍝', kind: 'dinner', ingredients: { pasta: 2, cannedTomatoes: 2, onions: 1, oil: 1, cheese: 1 } },
  { id: 'sandwiches', emoji: '🥪', kind: 'breakfast', ingredients: { bread: 2, butter: 1, cheese: 1, tomatoes: 2, cucumber: 1 } },
  { id: 'fruitSalad', emoji: '🥗', kind: 'breakfast', ingredients: { apples: 2, bananas: 2, honey: 1, yogurt: 2 } },
  { id: 'roastChicken', emoji: '🍗', kind: 'dinner', ingredients: { chicken: 2, potatoes: 3, carrots: 2, oil: 1, onions: 1 } },
  { id: 'potatoPancakes', emoji: '🥔', kind: 'dinner', ingredients: { potatoes: 4, onions: 1, eggs: 2, flour: 1, oil: 2, cream: 1 } },
  { id: 'brownie', emoji: '🍫', kind: 'cake', ingredients: { chocolate: 2, butter: 2, sugar: 1, eggs: 3, flour: 1 } },
  { id: 'scrambledEggs', emoji: '🍳', kind: 'breakfast', ingredients: { eggs: 3, butter: 1, bread: 1, tomatoes: 1 } },
];

export interface Neighbor {
  id: string;
  emoji: string;
  recipe: string;
}

export const NEIGHBORS: readonly Neighbor[] = [
  { id: 'halina', emoji: '👵', recipe: 'applePie' },
  { id: 'zenon', emoji: '👴', recipe: 'potatoPancakes' },
  { id: 'ola', emoji: '👩‍🎓', recipe: 'spaghetti' },
  { id: 'nowaks', emoji: '👨‍👩‍👧', recipe: 'pancakes' },
  { id: 'marek', emoji: '🧔', recipe: 'tomatoSoup' },
];

/** A neighbour's thank-you for the shopping and cooking (grosze), on top of what the promos saved. */
export const NEIGHBOR_TIP = 500;

/** Most recipes the player can pick for one trip (a bag and a 3x4 shelf must hold the list). */
export const MAX_RECIPES = 2;

const BY_ID = new Map(RECIPES.map((r) => [r.id, r]));

export function recipe(id: string): Recipe {
  const r = BY_ID.get(id);
  if (!r) throw new Error(`unknown recipe: ${id}`);
  return r;
}

/** Today's neighbour: they take turns, one per day. */
export const neighborOfDay = (day: number): Neighbor => NEIGHBORS[((day % NEIGHBORS.length) + NEIGHBORS.length) % NEIGHBORS.length]!;

/** Portions the recipes need together. */
export function needsOf(recipeIds: readonly string[]): Record<string, number> {
  const needs: Record<string, number> = {};
  for (const id of recipeIds) for (const [p, n] of Object.entries(recipe(id).ingredients)) needs[p] = (needs[p] ?? 0) + n;
  return needs;
}

/** Whole packs that cover some portions. */
export function packsFor(needs: Record<string, number>): Record<string, number> {
  return Object.fromEntries(Object.entries(needs).map(([id, n]) => [id, Math.ceil(n / product(id).pack)]));
}

/** Shopping list (packs) for recipes cooked from scratch, with an empty pantry. */
export function shoppingList(recipeIds: readonly string[]): Record<string, number> {
  return packsFor(needsOf(recipeIds));
}

/** What a list of packs costs at regular prices (grosze). */
export function listCost(list: Record<string, number>): number {
  return Object.entries(list).reduce((s, [id, n]) => s + price(id) * n, 0);
}

/** Every item to carry home, one entry per piece (for packing). */
export function listItems(list: Record<string, number>): string[] {
  return Object.entries(list).flatMap(([id, n]) => Array.from({ length: n }, () => product(id).id));
}

/** A day's plan: for whom and what. */
export interface Trip {
  kind: 'neighbor' | 'self';
  neighbor: string | null;
  recipes: string[];
  /** Packs to buy: the neighbour's exact list; for yourself only a guide (you decide, knowing your pantry). */
  list: Record<string, number>;
  /** Portions the recipes use. */
  needs: Record<string, number>;
  /** What the neighbour already has at home (left off the list on early levels). */
  has?: string[];
}

export function neighborTrip(n: Neighbor): Trip {
  return { kind: 'neighbor', neighbor: n.id, recipes: [n.recipe], list: shoppingList([n.recipe]), needs: needsOf([n.recipe]) };
}

export function selfTrip(recipeIds: string[]): Trip {
  return { kind: 'self', neighbor: null, recipes: [...recipeIds], list: shoppingList(recipeIds), needs: needsOf(recipeIds) };
}
