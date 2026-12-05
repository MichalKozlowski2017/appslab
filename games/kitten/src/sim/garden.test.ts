import { expect, it } from 'vitest';
import { grow, level, newGarden, pick, PLANT_IDS, PLANTS, ripe, ripening, sow, thirsty, water, waterings } from './garden.ts';
import { newLife, pass, reviveLife } from './life.ts';

const HOUR = 3_600_000;

it('the first visit finds nearly ripe grass, and a save without a garden gets one', () => {
  const life = reviveLife({ buttons: 3 }, 0);
  expect(life.garden.some(ripe)).toBe(false);
  pass(life, 3 * HOUR);
  expect(ripe(life.garden[0]!)).toBe(true);
  life.risk.hairball = 0.9;
  expect(pick(life, life.garden[0]!)).toBe('grass');
  expect(life.risk.hairball).toBe(0);
  expect(pick(life, life.garden[0]!)).toBeNull();
});

it('a seed waits for its first water, and a dry plant never dies', () => {
  const [, pot] = newGarden();
  sow(pot!, 'sunflower');
  grow([pot!], 500);
  expect(pot!.grown).toBe(0);
  expect(thirsty(pot!)).toBe(true);
  water(pot!);
  grow([pot!], 500);
  const { grown } = pot!;
  expect(grown).toBeGreaterThan(0.3);
  expect(thirsty(pot!)).toBe(true);
  grow([pot!], 500);
  expect(pot!.grown).toBe(grown);
  for (let day = 0; day < 3; day++) {
    water(pot!);
    grow([pot!], 24);
  }
  expect(ripe(pot!)).toBe(true);
});

it('water goes into one pot only, and not more than fits', () => {
  const pots = newGarden();
  for (const pot of pots) sow(pot, 'grass');
  water(pots[1]!, 0.4);
  expect(pots.map((p) => Math.round(level(p) * 100))).toEqual([0, 40, 0]);
  water(pots[1]!, 3);
  expect(level(pots[1]!)).toBe(1);
  expect(pots[1]!.wet).toBe(PLANTS.grass.lasts);
});

it('watering never takes water away from a plant from an older save', () => {
  const pot = { plant: 'grass' as const, grown: 0.2, wet: 26 };
  water(pot);
  expect(pot.wet).toBe(26);
  expect(level(pot)).toBe(1);
});

it('each plant drinks as its description says', () => {
  const fills = PLANT_IDS.map((plant) => {
    const pot = { plant, grown: 0, wet: 0 };
    let count = 0;
    while (!ripe(pot)) {
      if (thirsty(pot)) {
        water(pot);
        count++;
      }
      grow([pot], 1);
    }
    return count;
  });
  expect(fills).toEqual(PLANT_IDS.map(waterings));
  // Something for those who come often and for those who do not.
  expect(new Set(fills)).toEqual(new Set([1, 2, 3, 4]));
});

it('what it promises comes true, or it says that water is needed', () => {
  for (const plant of PLANT_IDS) {
    for (let after = 0; after < 100; after += 5) {
      const pot = { plant, grown: 0, wet: PLANTS[plant].lasts };
      grow([pot], after);
      const { hours, dries } = ripening(pot);
      grow([pot], hours + 0.01);
      expect(ripe(pot)).toBe(!dries);
    }
  }
});

it('every plant does something else', () => {
  const changes = PLANT_IDS.map((plant) => {
    const life = { ...newLife(0), at: HOUR, fun: 0.3, coat: 0.5 };
    const before = structuredClone(life);
    life.garden[1] = { plant, grown: 1, wet: 0 };
    expect(pick(life, life.garden[1])).toBe(plant);
    return (Object.keys(life) as (keyof typeof life)[]).filter((key) => key !== 'risk' && JSON.stringify(life[key]) !== JSON.stringify(before[key])).map((key) => (key === 'stock' ? `stock ${JSON.stringify(life.stock)}` : key === 'petals' ? `petals of ${life.trail}` : key)).join();
  });
  // These are for the game: a wish, balloons and stars.
  expect(PLANT_IDS.filter((_, i) => changes[i] === '')).toEqual(['dandelion', 'balloonia', 'starflower']);
  expect(new Set(changes).size).toBe(PLANT_IDS.length - 2);
});
