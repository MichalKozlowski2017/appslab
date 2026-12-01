import { describe, expect, it } from 'vitest';
import { type Answer, type DictEntry, LetterIndex } from './dictionary.ts';
import { SHEET_RULES, SheetRound, sheetScore, wordPoints } from './sheet.ts';

const CITIES: DictEntry[] = [
  { n: 'Kraków', p: 370 },
  { n: 'Kalisz', p: 150, a: ['Kalis'] },
  { n: 'Kutno', p: 150 },
  { n: 'Koło', p: 80 },
  { n: 'Kołobrzeg', p: 120 },
];
const NAMES: DictEntry[] = [
  { n: 'Krzysztof', p: 900 },
  { n: 'Kamil', p: 400 },
  { n: 'Kasia', p: 300 },
];
const COUNTRIES: DictEntry[] = [
  { n: 'Kanada', p: 50 },
  { n: 'Kenia', p: 40 },
];
const ANIMALS: DictEntry[] = [
  { n: 'Kot', p: 90 },
  { n: 'Koń', p: 80 },
];

function sheet() {
  const r = new SheetRound('K', [
    new LetterIndex('city', 'K', CITIES),
    new LetterIndex('name', 'K', NAMES),
    new LetterIndex('country', 'K', COUNTRIES),
    new LetterIndex('animal', 'K', ANIMALS),
  ]);
  r.start();
  return r;
}

/** Types letters 0.12 s apart (a fast player). */
function typeFast(r: SheetRound, text: string) {
  const events = [];
  for (const ch of text) {
    events.push(...r.type(ch));
    events.push(...r.tick(0.12));
  }
  return events;
}

const names = (r: SheetRound) => r.columns.map((c) => c.words.map((w) => w.answer.name));

describe('open sheet', () => {
  it('the first word of a column moves on to the next empty column, also without a pause', () => {
    const r = sheet();
    typeFast(r, 'raków');
    typeFast(r, 'rzysztof');
    expect(names(r)).toEqual([['Kraków'], ['Krzysztof'], [], []]);
    expect(r.active).toBe(2);
  });

  it('a full sheet keeps the cursor: further words go to the same column, worth less each time, with the bonus', () => {
    const r = sheet();
    for (const w of ['raków', 'rzysztof', 'anada', 'ot']) typeFast(r, w);
    expect(r.full).toBe(true);
    expect(r.active).toBe(3);
    typeFast(r, 'oń');
    r.select(0);
    typeFast(r, 'utno');
    r.tick(1);
    expect(names(r)).toEqual([['Kraków', 'Kutno'], ['Krzysztof'], ['Kanada'], ['Kot', 'Koń']]);
    // Firsts by their rarity (50 + 10 r), the extras 20 + 5 r, the bonus 100: written out, not recomputed.
    const firsts = r.columns.map((c) => 50 + 10 * c.words[0]!.answer.rarity);
    const extras = [r.columns[0]!.words[1]!, r.columns[3]!.words[1]!].map((w) => 20 + 5 * w.answer.rarity);
    expect(r.score).toBe(firsts.reduce((a, b) => a + b, 0) + extras.reduce((a, b) => a + b, 0) + 100);
    expect(sheetScore(r.rules, r.columns.map((c) => c.words.map((w) => w.answer)))).toBe(r.score);
  });

  it('the bonus event comes once, when the last column gets its first word', () => {
    const r = sheet();
    const events = [...typeFast(r, 'raków'), ...typeFast(r, 'rzysztof'), ...typeFast(r, 'anada'), ...typeFast(r, 'ot')];
    expect(events.filter((e) => e.type === 'full')).toHaveLength(1);
    expect(typeFast(r, 'oń').some((e) => e.type === 'full')).toBe(false);
  });

  it('keys that finish the stamped name through a shorter alias stay with it (Kalis|z), the next word moves on', () => {
    const r = sheet();
    typeFast(r, 'alisz');
    typeFast(r, 'amil');
    expect(names(r)).toEqual([['Kalisz'], ['Kamil'], [], []]);
  });

  it('a pause after a prefix stamps it; the next key may still carry it on to a longer word (Koło|brzeg)', () => {
    const r = sheet();
    typeFast(r, 'oło');
    r.tick(0.7);
    expect(names(r)[0]).toEqual(['Koło']);
    typeFast(r, 'brzeg');
    r.tick(0.7);
    expect(names(r)[0]).toEqual(['Kołobrzeg']);
    typeFast(r, 'amil');
    expect(names(r)[1]).toEqual(['Kamil']);
  });

  it('Done ends the word and moves on after a first word; a tap on a column stamps a valid word left there', () => {
    const r = sheet();
    typeFast(r, 'oło');
    r.done();
    expect(r.active).toBe(1);
    typeFast(r, 'asia');
    expect(r.active).toBe(2);
    r.select(0);
    typeFast(r, 'utn');
    r.type('o');
    r.select(3);
    expect(names(r)[0]).toEqual(['Koło', 'Kutno']);
  });

  it('a word already in the column does not count twice', () => {
    const r = sheet();
    for (const w of ['raków', 'rzysztof', 'anada', 'ot']) typeFast(r, w);
    r.select(0);
    const events = typeFast(r, 'raków');
    expect(events.some((e) => e.type === 'duplicate')).toBe(true);
    expect(names(r)[0]).toEqual(['Kraków']);
  });

  it('always runs the whole minute: one warning, one end, a valid word still waiting at the buzzer counts', () => {
    const r = sheet();
    for (const w of ['raków', 'rzysztof', 'anada', 'ot']) typeFast(r, w);
    const events = [];
    for (let t = 0; t < 70; t++) {
      if (t === 55) {
        r.select(0);
        events.push(...typeFast(r, 'oło'));
      }
      events.push(...r.tick(1));
    }
    expect(events.filter((e) => e.type === 'warning')).toHaveLength(1);
    expect(events.filter((e) => e.type === 'end')).toHaveLength(1);
    expect(r.ended && r.endReason).toBe('time');
    expect(names(r)[0]).toEqual(['Kraków', 'Koło']);
  });

  it('the bonus moment comes once a round, also when a carried word empties a column for a moment, and before the end', () => {
    const s2 = sheet();
    const ev: string[] = [];
    const log = (es: { type: string }[]) => es.forEach((e) => ev.push(e.type));
    log(s2.select(1));
    log(typeFast(s2, 'rzysztof'));
    log(typeFast(s2, 'anada'));
    log(typeFast(s2, 'ot'));
    log(s2.select(0));
    log(typeFast(s2, 'oło'));
    log(s2.tick(0.7));
    log(typeFast(s2, 'brzeg'));
    log(s2.tick(0.7));
    expect(ev.filter((t) => t === 'full')).toHaveLength(1);
    expect(ev).toContain('unstamp');
    // The last column's word still waits for the pause (Koło may be Kołobrzeg) when Finish settles it.
    const s3 = sheet();
    s3.select(1);
    for (const w of ['rzysztof', 'anada', 'ot']) typeFast(s3, w);
    expect(s3.active).toBe(0);
    s3.type('o');
    s3.type('ł');
    s3.type('o');
    const end = s3.quit().map((e) => e.type);
    expect(end.indexOf('full')).toBeGreaterThanOrEqual(0);
    expect(end.indexOf('full')).toBeLessThan(end.indexOf('end'));
  });

  it('a tap on the column the cursor moved to makes the word before final: held keys go nowhere', () => {
    const r = sheet();
    typeFast(r, 'alisz');
    expect(names(r)[0]).toEqual(['Kalisz']);
    r.select(r.active);
    typeFast(r, 'amil');
    expect(names(r)).toEqual([['Kalisz'], ['Kamil'], [], []]);
  });

  it('extra words are worth less in a crowded column, never below the floor', () => {
    const a = { name: 'X', rarity: 0, share: 0.2, tail: false } as Answer;
    const pts = [0, 1, 2, 3, 4, 5, 9].map((n) => wordPoints(SHEET_RULES, a, n));
    expect(pts).toEqual([50, 20, 16, 12, 8, 8, 8]);
  });
});
