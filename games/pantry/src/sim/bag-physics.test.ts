import { describe, expect, it } from 'vitest';
import { CRUSH_SECONDS, PhysicsBag, physicsStars } from './bag-physics.ts';

const run = (bag: PhysicsBag, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) bag.step(1 / 60);
};

describe('physical bag', () => {
  it('a dropped item falls to the floor and settles inside', () => {
    const bag = new PhysicsBag(4, 5);
    bag.add(1, 'milk', 0, 1, -1);
    run(bag, 2);
    expect(bag.settled()).toBe(true);
    expect(bag.inside(1)).toBe(true);
    const y = bag.items.get(1)!.body.getPosition().y;
    expect(y).toBeGreaterThan(3.8); // a 1x2 carton resting on the floor at y = 5
  });

  it('items stack', () => {
    const bag = new PhysicsBag(4, 5);
    bag.add(1, 'potatoes', 0, 1, 3);
    run(bag, 1.5);
    bag.add(2, 'butter', 0, 1, -1);
    run(bag, 2);
    expect(bag.items.get(2)!.body.getPosition().y).toBeLessThan(bag.items.get(1)!.body.getPosition().y);
    expect(bag.loads().get(1)).toBe(1);
  });

  it('heavy things on eggs crack them after a moment, light ones do not', () => {
    const bag = new PhysicsBag(4, 6);
    bag.add(1, 'eggs', 0, 1, 5);
    run(bag, 1);
    bag.add(2, 'chocolate', 0, 1, 3);
    run(bag, 2);
    expect(bag.items.get(1)!.crushed).toBe(false);
    bag.add(3, 'potatoes', 0, 1, 1);
    run(bag, 1 + CRUSH_SECONDS);
    expect(bag.items.get(1)!.crushed).toBe(true);
    expect(bag.drain().some((e) => e.type === 'crush' && e.uid === 1)).toBe(true);
  });

  it('a held item follows the finger and stays upright', () => {
    const bag = new PhysicsBag(4, 5);
    bag.add(1, 'bread', 0, 2, -2);
    bag.grab(1, 2, -2);
    bag.moveTo(3, -3);
    run(bag, 1);
    const p = bag.items.get(1)!.body.getPosition();
    expect(Math.hypot(p.x - 3, p.y + 3)).toBeLessThan(0.2);
    expect(Math.abs(bag.items.get(1)!.body.getAngle())).toBeLessThan(0.05);
    expect(bag.pick(3, -3)).toBe(1);
    bag.release();
    run(bag, 2);
    expect(bag.inside(1)).toBe(true);
  });

  it('stars count what is in the bag and what cracked', () => {
    const bag = new PhysicsBag(4, 5);
    bag.add(1, 'milk', 0, 1, 2);
    bag.add(2, 'flour', 0, 3, 2);
    run(bag, 2);
    expect(physicsStars(bag, 2)).toBe(3);
    expect(physicsStars(bag, 3)).toBe(0);
  });
});

describe('physical packing is fair', () => {
  it('every practice bag and a big shopping bag fit with real physics', async () => {
    const { fairLevel, fairLevelFor, fitsPhysically } = await import('./levels.ts');
    const { listItems, selfTrip } = await import('./recipes.ts');
    for (let i = 0; i < 10; i++) expect(fitsPhysically(fairLevel(i, 9001 + i * 7919)), `level ${i}`).toBe(true);
    expect(fitsPhysically(fairLevelFor(listItems(selfTrip(['applePie', 'brownie']).list)))).toBe(true);
  });
});
