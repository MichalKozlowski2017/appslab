import { expect, it } from 'vitest';
import { chore, grow, newGarden, pick, PLANTS, ripe, sow, thirsty, wait, water } from './garden.ts';
import { newLife, pass, reviveLife } from './life.ts';

const HOUR = 3_600_000;

it('the first visit finds nearly ripe grass, and a save without a garden gets one', () => {
  const life = reviveLife({ buttons: 3 }, 0);
  expect(chore(life.garden)).toBe('sow');
  pass(life, 3 * HOUR);
  expect(chore(life.garden)).toBe('pick');
  life.risk.hairball = 0.9;
  expect(pick(life, life.garden[0]!)).toBe('grass');
  expect(life.risk.hairball).toBe(0);
  expect(pick(life, life.garden[0]!)).toBeNull();
});

it('a dry plant waits and never dies', () => {
  const pots = newGarden();
  sow(pots[1]!, 'sunflower');
  grow(pots, 500);
  expect(thirsty(pots[1]!)).toBe(true);
  expect(chore(pots)).toBe('pick');
  const { grown } = pots[1]!;
  grow(pots, 500);
  expect(pots[1]!.grown).toBe(grown);
  for (let day = 0; day < 3; day++) {
    water(pots);
    grow(pots, 24);
  }
  expect(ripe(pots[1]!)).toBe(true);
});

it('what it promises comes true without another look at the plant, or it says that water is needed', () => {
  for (const plant of ['grass', 'catnip', 'sunflower'] as const) {
    for (let after = 0; after < 100; after += 5) {
      const pots = newGarden().map((p) => ({ ...p, plant, grown: 0, wet: 26 }));
      grow(pots, after);
      if (chore(pots)) continue;
      const { hours, dries } = wait(pots);
      grow(pots, hours + 0.01);
      expect(pots.every(ripe)).toBe(!dries);
    }
  }
});

it('a sunflower gives treats', () => {
  const life = newLife(0);
  const pot = life.garden[1]!;
  const before = life.stock.treat!;
  sow(pot, 'sunflower');
  for (let h = 0; h < PLANTS.sunflower; h += 12) {
    water(life.garden);
    grow(life.garden, 12);
  }
  expect(pick(life, pot)).toBe('sunflower');
  expect(life.stock.treat).toBe(before + 3);
});
