import { afterEach, describe, expect, it } from 'vitest';
import { PRODUCT_IDS } from './catalog.ts';
import { dictionaries } from './i18n.ts';
import { applyPack, formatAmount, isPricePack, price, resetPrices } from './prices.ts';

afterEach(() => resetPrices());

describe('prices', () => {
  it('a pack overrides the bundled prices and ignores junk', () => {
    const before = price('milk');
    const n = applyPack({ version: 1, updated: '2026-10-31', source: 'GUS', prices: { milk: 400, unknown: 5, eggs: -3, butter: 1.5 } });
    expect(n).toBe(1);
    expect(price('milk')).toBe(400);
    expect(price('eggs')).toBeGreaterThan(0);
    resetPrices();
    expect(price('milk')).toBe(before);
  });

  it('the food index scales products the pack does not list', () => {
    const base = price('coffee');
    applyPack({ version: 1, updated: '2026-11', source: 'GUS, Eurostat', prices: { milk: 400 }, foodIndex: 1.1 });
    expect(price('milk')).toBe(400);
    expect(price('coffee')).toBeGreaterThan(base);
    expect(price('coffee') % 10).toBe(9);
  });

  it('recognises a pack', () => {
    expect(isPricePack({ version: 1, updated: 'x', source: 'y', prices: {} })).toBe(true);
    expect(isPricePack({ version: 2 })).toBe(false);
    expect(isPricePack(null)).toBe(false);
  });

  it('formats Polish amounts', () => {
    expect(formatAmount(429)).toBe('4,29');
    expect(formatAmount(5)).toBe('0,05');
    expect(formatAmount(12000)).toBe('120,00');
  });

  it('every product has a name and a price', () => {
    for (const id of PRODUCT_IDS) {
      expect(dictionaries.pl![id], id).toBeTruthy();
      expect(price(id)).toBeGreaterThan(0);
    }
  });
});
