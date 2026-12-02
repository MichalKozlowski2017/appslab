/**
 * Shares of the common-noun lists from text frequency and of countries from hand tiers (2026-12-02): they change
 * scoring, while typing decisions (waiting for a longer word, typo dominance) keep using the tier alone.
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

  it('a country takes its hand tier, not its flat sitelinks (Dominika is rare on D)', () => {
    const index = new LetterIndex('country', 'D', [
      { n: 'Dania', p: 400, t: 3 },
      { n: 'Dominikana', p: 282, t: 2 },
      { n: 'Dominika', p: 268, t: 1 },
    ]);
    expect(index.lookup('Dominika')!.rarity).toBeGreaterThanOrEqual(3);
    expect(index.lookup('Dania')!.rarity).toBe(0);
  });

  it('a letter with few countries does not make an obscure one common (Oman alone on O)', () => {
    const index = new LetterIndex('country', 'O', [{ n: 'Oman', p: 298, t: 2 }]);
    expect(index.lookup('Oman')!.rarity).toBeGreaterThanOrEqual(2);
  });

  it('an alias on another letter is tier 1 unless listed (Persja for Iran, USA for the States)', () => {
    const entries: DictEntry[] = [
      { n: 'Iran', p: 378, t: 3, a: ['Persja'] },
      { n: 'Polska', p: 391, t: 3 },
      { n: 'Stany Zjednoczone', p: 427, t: 3, a: ['USA'], ta: { USA: 3 } },
      { n: 'Ukraina', p: 390, t: 3 },
    ];
    expect(new LetterIndex('country', 'P', entries).lookup('Persja')!.rarity).toBeGreaterThanOrEqual(3);
    const u = new LetterIndex('country', 'U', entries);
    expect(u.lookup('USA')!.share).toBeGreaterThan(u.lookup('Ukraina')!.share * 0.9);
  });

  it('country tiers do not change typing: the prefix wait still follows sitelinks', () => {
    const tiered = new LetterIndex('country', 'K', [
      { n: 'Kongo', p: 300, t: 2 },
      { n: 'Kongo Demokratyczne', p: 335, t: 1 },
    ]);
    const flat = new LetterIndex('country', 'K', [
      { n: 'Kongo', p: 300 },
      { n: 'Kongo Demokratyczne', p: 335 },
    ]);
    expect(tiered.hasLonger('Kongo')).toBe(flat.hasLonger('Kongo'));
  });
});
