import { Rng } from '@funfactory/core';
import { describe, expect, it } from 'vitest';
import { tempoReport } from './bot.ts';
import { Hunt, HUNT_SECONDS, LIST_SIZE, OFFER_EVERY, OFFER_SECONDS, promoPrice, TEMPOS, TRIP_FIRST_OFFER } from './hunt.ts';
import { price } from './prices.ts';

const run = (hunt: Hunt, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) hunt.step(1 / 60);
};

describe('promo hour', () => {
  it('starts with a list of shelf products', () => {
    const hunt = new Hunt(new Rng(1), { startLevel: 1, autoRamp: false });
    expect(hunt.list).toHaveLength(LIST_SIZE);
    for (const id of hunt.list) expect(hunt.slots.some((s) => s.product === id)).toBe(true);
  });

  it('a grabbed promo is saved and replaced on the list', () => {
    const hunt = new Hunt(new Rng(2), { startLevel: 0, autoRamp: false });
    let grabbed = false;
    for (let i = 0; i < 600 && !grabbed; i++) {
      hunt.step(1 / 60);
      const slot = hunt.slots.find((s) => s.deal && hunt.list.includes(s.product));
      if (!slot) continue;
      const product = slot.product;
      const ev = hunt.tap(slot.index);
      expect(ev.type).toBe('grab');
      expect(hunt.list).not.toContain(product);
      expect(hunt.list).toHaveLength(LIST_SIZE);
      grabbed = true;
    }
    expect(grabbed).toBe(true);
    const r = hunt.receipt();
    expect(r.lines).toHaveLength(1);
    expect(r.saved).toBe(r.lines[0]!.regular - r.lines[0]!.paid);
    expect(r.saved).toBeGreaterThan(0);
  });

  it('a temptation does not count and breaks the combo', () => {
    const hunt = new Hunt(new Rng(3), { startLevel: 0, autoRamp: false });
    for (let i = 0; i < 3000; i++) {
      hunt.step(1 / 60);
      const slot = hunt.slots.find((s) => s.deal && !hunt.list.includes(s.product));
      if (slot) {
        expect(hunt.tap(slot.index).type).toBe('notOnList');
        expect(hunt.receipt().lines).toHaveLength(0);
        return;
      }
    }
    throw new Error('no temptation appeared');
  });

  it('never speeds up without a yes', () => {
    const hunt = new Hunt(new Rng(4), { startLevel: 0, autoRamp: false });
    run(hunt, OFFER_EVERY + 0.1);
    expect(hunt.offerLeft).toBeGreaterThan(0);
    run(hunt, OFFER_SECONDS + 0.1);
    expect(hunt.level).toBe(0);
    run(hunt, OFFER_EVERY + 0.1);
    hunt.acceptOffer();
    expect(hunt.level).toBe(1);
    hunt.brake();
    expect(hunt.level).toBe(0);
  });

  it('auto ramp speeds up on its own and the brake still works', () => {
    const hunt = new Hunt(new Rng(5), { startLevel: 1, autoRamp: true });
    run(hunt, OFFER_EVERY + 0.1);
    expect(hunt.level).toBe(2);
    hunt.brake();
    expect(hunt.level).toBe(1);
  });

  it('ends after the time and shows the other shoppers first', () => {
    const hunt = new Hunt(new Rng(6), { startLevel: 2, autoRamp: false });
    const seen: string[] = [];
    for (let t = 0; t < HUNT_SECONDS + 1; t += 1 / 60) {
      hunt.step(1 / 60);
      for (const ev of hunt.drain()) seen.push(ev.type === 'rivalTook' || ev.type === 'rivalComing' ? `${ev.type}:${ev.slot}` : ev.type);
    }
    expect(hunt.ended).toBe(true);
    const took = seen.filter((s) => s.startsWith('rivalTook'));
    expect(took.length).toBeGreaterThan(0);
    for (const t of took) expect(seen.indexOf(t.replace('rivalTook', 'rivalComing'))).toBeGreaterThanOrEqual(0);
  });

  it('the first trip: no promos, no clock, no speed-up; it ends when the list is done', () => {
    const hunt = new Hunt(new Rng(7), { startLevel: 0, autoRamp: false, list: { milk: 1, eggs: 1 }, promos: false, timed: false, speedUps: false });
    run(hunt, 120);
    expect(hunt.ended).toBe(false);
    expect(hunt.slots.some((s) => s.deal)).toBe(false);
    expect(hunt.offerLeft).toBe(0);
    for (const id of ['milk', 'eggs']) hunt.tap(hunt.slots.findIndex((s) => s.product === id));
    expect(hunt.ended).toBe(true);
    expect(hunt.receipt().saved).toBe(0);
  });

  it('on a trip the first speed-up question comes early', () => {
    const hunt = new Hunt(new Rng(8), { startLevel: 0, autoRamp: false, list: { milk: 2, flour: 1, apples: 1 } });
    run(hunt, TRIP_FIRST_OFFER - 0.5);
    expect(hunt.offerLeft).toBe(0);
    run(hunt, 0.6);
    expect(hunt.offerLeft).toBeGreaterThan(0);
  });

  it('promo prices round to the grosz', () => {
    expect(promoPrice(429, 0.3)).toBe(300);
    expect(promoPrice(price('milk'), 0)).toBe(price('milk'));
  });

  it('tempos get harder for a human-paced bot', () => {
    const r = [0, 1, 2].map((l) => tempoReport(l, 40).grabbed);
    expect(r[0]).toBeGreaterThan(0.9);
    expect(r[2]).toBeLessThan(r[0]!);
    expect(r[2]).toBeGreaterThan(0.5);
    expect(TEMPOS).toHaveLength(4);
  });
});
