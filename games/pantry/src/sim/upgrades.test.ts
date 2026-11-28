import { describe, expect, it } from 'vitest';
import { product } from './catalog.ts';
import { addPacks, spoil } from './pantry.ts';
import { applyUpgrade, buyState, keepsFor, peekSeconds, UPGRADES } from './upgrades.ts';
import { dictionaries } from './i18n.ts';

describe('home upgrades', () => {
  it('a fridge makes chilled food keep', () => {
    expect(keepsFor('milk', [])).toBe(1);
    expect(keepsFor('milk', ['fridge'])).toBe(product('milk').keeps);
    expect(keepsFor('flour', [])).toBe(keepsFor('flour', ['fridge']));
  });

  it('the bread box and the freezer help bread and meat', () => {
    expect(keepsFor('bread', ['breadBox'])).toBe(keepsFor('bread', []) + 2);
    expect(keepsFor('chicken', ['fridge', 'freezer'])).toBe(30);
    expect(keepsFor('milk', ['fridge', 'freezer'])).toBe(product('milk').keeps);
  });

  it('the board makes the call home longer', () => {
    expect(peekSeconds(['board'])).toBeGreaterThan(peekSeconds([]));
  });

  it('buying needs money and, for the freezer, a fridge', () => {
    expect(buyState('fridge', [], 0)).toBe('short');
    expect(buyState('fridge', [], 100_000)).toBe('ready');
    expect(buyState('fridge', ['fridge'], 100_000)).toBe('owned');
    expect(buyState('freezer', [], 100_000)).toBe('locked');
    expect(buyState('freezer', ['fridge'], 100_000)).toBe('ready');
  });

  it('what is at home moves into the new fridge', () => {
    const stock = addPacks([], ['milk', 'flour'], 3, []);
    const moved = applyUpgrade(stock, [], ['fridge'], 3);
    expect(moved[0]!.expires).toBe(3 + product('milk').keeps);
    expect(moved[1]!.expires).toBe(stock[1]!.expires);
    expect(spoil(moved, 5).spoiled).toEqual([]);
    expect(spoil(stock, 5).spoiled.map((s) => s.product)).toEqual(['milk']);
  });

  it('every upgrade has a name and a description', () => {
    for (const u of UPGRADES) {
      expect(dictionaries.pl![`up_${u.id}`], u.id).toBeTruthy();
      expect(dictionaries.pl![`upDesc_${u.id}`], u.id).toBeTruthy();
    }
  });
});
