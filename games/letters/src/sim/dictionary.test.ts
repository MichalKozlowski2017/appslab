/**
 * Shares of the common-noun lists from text frequency (2026-12-02): frequency splits a tier for scoring, while
 * typing decisions (waiting for a longer word, typo dominance) keep using the tier alone.
 */
import { describe, expect, it } from 'vitest';
import { type DictEntry, LetterIndex } from './dictionary.ts';

const shares = (index: LetterIndex) => Object.fromEntries(index.answers.map((a) => [a.name, a.share]));

describe('frequency-based shares', () => {
  it('frequency orders words of one tier', () => {
    const index = new LetterIndex('animal', 'K', [
      { n: 'Kalmar', p: 3, z: 2 },
      { n: 'Kot', p: 3, z: 5 },
    ]);
    expect(index.answers.map((a) => a.name)).toEqual(['Kot', 'Kalmar']);
  });

  it('a word without z counts as its tier, a z below the wordfreq floor counts as the floor', () => {
    const base: DictEntry[] = [{ n: 'Kot', p: 3, z: 4 }];
    const noZ = shares(new LetterIndex('animal', 'K', [...base, { n: 'Kret', p: 2 }]));
    const tierZ = shares(new LetterIndex('animal', 'K', [...base, { n: 'Kret', p: 2, z: 2.6 }]));
    expect(noZ['Kret']).toBeCloseTo(tierZ['Kret']!, 10);
    const zero = shares(new LetterIndex('animal', 'K', [...base, { n: 'Kret', p: 2, z: 0 }]));
    const floor = shares(new LetterIndex('animal', 'K', [...base, { n: 'Kret', p: 2, z: 1 }]));
    expect(zero['Kret']).toBeCloseTo(floor['Kret']!, 10);
  });

  it('car brands ignore frequency', () => {
    const plain = shares(new LetterIndex('carbrand', 'S', [{ n: 'Seat', p: 3 }, { n: 'Skoda', p: 3 }]));
    const withZ = shares(new LetterIndex('carbrand', 'S', [{ n: 'Seat', p: 3, z: 5 }, { n: 'Skoda', p: 3, z: 1 }]));
    expect(withZ).toEqual(plain);
  });

  it('a frequent word still waits for a longer one of a close tier (Mysz / Myszolow)', () => {
    const index = new LetterIndex('animal', 'M', [
      { n: 'Mysz', p: 3, z: 5 },
      { n: 'Myszołów', p: 2, z: 1 },
    ]);
    expect(index.answers[1]!.share).toBeLessThan(index.answers[0]!.share * 0.1);
    expect(index.hasLonger('Mysz')).toBe(true);
  });

  it('typo dominance follows the tier, not frequency (Mrynarz is Marynarz)', () => {
    const index = new LetterIndex('job', 'M', [
      { n: 'Marynarz', p: 3, z: 3 },
      { n: 'Młynarz', p: 1, z: 4 },
    ]);
    expect(index.closest('Mrynarz')?.name).toBe('Marynarz');
  });
});
