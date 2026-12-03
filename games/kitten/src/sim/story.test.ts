import { describe, expect, it } from 'vitest';
import { dayKey, NEW_SAVE, Story } from './story.ts';
import { GIFTS } from './things.ts';

const at = (day: number, hour = 8) => new Date(2026, 11, day, hour);
const fresh = () => new Story(structuredClone(NEW_SAVE));

describe('kitten story', () => {
  it('starts a day at four in the morning', () => {
    expect(dayKey(at(5, 2))).toBe('2026-12-04');
    expect(dayKey(at(5, 4))).toBe('2026-12-05');
    expect(dayKey(new Date(2026, 11, 31, 12), 1)).toBe('2027-01-01');
  });

  it('brings one new thing a day', () => {
    const story = fresh();
    GIFTS.forEach((gift, i) => {
      expect(story.visit(at(3 + i))).toBe(true);
      expect(story.visit(at(3 + i, 20))).toBe(false);
      expect(story.today?.gift).toBe(gift);
    });
    expect(story.save.basket).toHaveLength(GIFTS.length - 5);
    story.visit(at(20));
    expect(story.today?.gift).toBe(GIFTS[0]);
  });

  it('grows its character out of the first answer, from the next day on', () => {
    for (const [reaction, wild] of [['play', 1], ['cuddle', 0]] as const) {
      const story = fresh();
      story.visit(at(3));
      expect(story.react(reaction)).toBe(true);
      expect(story.react('take')).toBe(false);
      expect(story.wild).toBe(0.5);
      story.visit(at(4));
      expect(story.wild).toBe(wild);
    }
  });

  it('takes a thing out of the basket once, then brings a new one', () => {
    const story = fresh();
    story.visit(at(3));
    story.react('take');
    story.save.basket.push('sock');
    story.visit(at(4));
    expect(story.today?.gift).toBe('sock');
    expect(story.today?.stolenBack).toBe(true);
    expect(story.save.basket).toEqual([]);
    story.react('take');
    story.save.basket.push('sock');
    story.visit(at(5));
    expect(story.today?.gift).toBe('duck');
  });

  it('keeps bringing things after the clock was set back', () => {
    const story = fresh();
    story.visit(at(9));
    expect(story.visit(at(3))).toBe(true);
    expect(story.visit(at(4))).toBe(true);
  });

  it('notes a visit once, not every time the app comes to the front', () => {
    const story = fresh();
    story.visit(new Date(2026, 11, 3, 8, 0));
    story.visit(new Date(2026, 11, 3, 8, 4));
    story.visit(new Date(2026, 11, 3, 9, 0));
    expect(story.save.opened).toHaveLength(2);
  });
});
