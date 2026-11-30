/**
 * Props that fill the shop around the products: jars, tins, heaps of fruit, hanging herbs, a sleeping cat.
 * They react to touch but are not for sale, so the scene is rich without making every object a purchase.
 * Art: ho2/<id> (assets-raw/pantry/ho2). Zones say where a prop looks natural; size is relative to a product.
 */
import type { MaterialId } from './materials.ts';
import type { Zone } from './scene.ts';

export interface Decor {
  id: string;
  zones: readonly Zone[];
  size: number;
  /** Hangs from a hook (anchored at its top). */
  hangs?: boolean;
  /** At most this many in one scene (a register or a cat is enough once). */
  max?: number;
  /** How it answers a touch. */
  material: MaterialId;
}

export const DECOR: readonly Decor[] = [
  { id: 'jarJam', zones: ['shelf', 'counter'], size: 0.8, material: 'fragile' },
  { id: 'jarPickles', zones: ['shelf', 'counter'], size: 0.95, material: 'fragile' },
  { id: 'bottleSyrup', zones: ['shelf'], size: 0.9, material: 'liquid' },
  { id: 'tinBiscuits', zones: ['shelf', 'counter'], size: 0.85, material: 'hard' },
  { id: 'boxCereal', zones: ['shelf'], size: 0.95, material: 'hard' },
  { id: 'sackPotatoes', zones: ['floor', 'counter'], size: 1.15, material: 'sack' },
  { id: 'canStack', zones: ['shelf', 'counter'], size: 0.95, material: 'hard' },
  { id: 'cheeseWheel', zones: ['shelf', 'counter'], size: 0.9, material: 'hard' },
  { id: 'orangeHeap', zones: ['crate', 'basket', 'counter'], size: 1, material: 'springy' },
  { id: 'lemonHeap', zones: ['crate', 'basket', 'counter'], size: 0.9, material: 'springy' },
  { id: 'pearHeap', zones: ['crate', 'basket', 'counter'], size: 0.95, material: 'springy' },
  { id: 'flowerBucket', zones: ['floor', 'counter'], size: 1.15, max: 1, material: 'springy' },
  { id: 'basilPot', zones: ['shelf', 'counter'], size: 0.8, material: 'springy' },
  { id: 'breadBasket', zones: ['counter', 'shelf'], size: 1, max: 2, material: 'soft' },
  { id: 'register', zones: ['counter'], size: 1.35, max: 1, material: 'hard' },
  { id: 'cat', zones: ['counter', 'floor'], size: 1.2, max: 1, material: 'soft' },
  { id: 'garlicBraid', zones: ['hook'], size: 1, hangs: true, material: 'soft' },
  { id: 'herbBundle', zones: ['hook'], size: 0.9, hangs: true, material: 'soft' },
  { id: 'copperPan', zones: ['hook'], size: 0.85, hangs: true, material: 'hard' },
];

export const decor = (id: string): Decor => DECOR.find((d) => d.id === id) ?? DECOR[0]!;
