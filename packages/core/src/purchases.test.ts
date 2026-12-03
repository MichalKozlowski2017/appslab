import { describe, expect, it } from 'vitest';
import { isCancelled } from './purchases.ts';

describe('isCancelled', () => {
  it('recognizes a closed store window on both platforms', () => {
    expect(isCancelled({ message: 'User cancelled' })).toBe(true);
    expect(isCancelled({ message: 'Purchase is not purchased', code: 'USER_CANCELED' })).toBe(true);
  });

  it('leaves store errors and waiting purchases alone', () => {
    expect(isCancelled({ message: 'Purchase is not purchased', code: 'ITEM_ALREADY_OWNED' })).toBe(false);
    expect(isCancelled({ message: 'Transaction pending' })).toBe(false);
    expect(isCancelled(undefined)).toBe(false);
  });
});
