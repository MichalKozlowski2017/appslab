/**
 * What each product is made of, for the touch feel (kit2d MATERIALS) and the sounds it makes.
 * Kept here without Pixi so tests can check every product has one.
 */
export type MaterialId = 'soft' | 'sack' | 'springy' | 'hard' | 'liquid' | 'fragile';

export const MATERIAL_OF: Record<string, MaterialId> = {
  milk: 'liquid',
  eggs: 'fragile',
  butter: 'hard',
  cheese: 'hard',
  yogurt: 'liquid',
  quark: 'soft',
  cream: 'liquid',
  bread: 'soft',
  baguette: 'soft',
  croissant: 'soft',
  potatoes: 'sack',
  apples: 'springy',
  tomatoes: 'springy',
  bananas: 'springy',
  carrots: 'springy',
  cucumber: 'springy',
  onions: 'springy',
  watermelon: 'springy',
  flour: 'sack',
  sugar: 'sack',
  rice: 'sack',
  pasta: 'sack',
  oil: 'liquid',
  cannedTomatoes: 'hard',
  cinnamon: 'hard',
  honey: 'fragile',
  coffee: 'hard',
  tea: 'hard',
  juice: 'liquid',
  water: 'liquid',
  chicken: 'soft',
  chocolate: 'hard',
  popcorn: 'soft',
};

export const materialOf = (product: string): MaterialId => MATERIAL_OF[product] ?? 'hard';
