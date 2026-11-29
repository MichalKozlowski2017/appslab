import { describe, expect, it } from 'vitest';
import { PRODUCT_IDS } from './catalog.ts';
import { MATERIAL_OF } from './materials.ts';

describe('materials', () => {
  it('every product has a material', () => {
    expect(PRODUCT_IDS.filter((id) => !MATERIAL_OF[id])).toEqual([]);
  });

  it('fragile products in the catalog never squish like rubber', () => {
    // Eggs and jars tremble; soft bakery and fruit may give a little.
    expect(MATERIAL_OF.eggs).toBe('fragile');
    expect(MATERIAL_OF.honey).toBe('fragile');
  });
});
