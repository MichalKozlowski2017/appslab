import type { Life } from './life.ts';

/** Hours in wet soil until it is ripe. */
export const PLANTS = { grass: 20, catnip: 36, sunflower: 60 } as const;
export type PlantId = keyof typeof PLANTS;
export const PLANT_IDS = Object.keys(PLANTS) as PlantId[];

export interface Pot {
  plant: PlantId | null;
  /** 0 a seed, 1 ripe. */
  grown: number;
  /** Hours the soil stays wet. */
  wet: number;
}

const WET_HOURS = 26;
const TREATS = 3;

/** The balcony starts with grass that is nearly ready, so the first visit has something to see. */
export const newGarden = (): Pot[] => [{ plant: 'grass', grown: 0.9, wet: WET_HOURS }, { plant: null, grown: 0, wet: 0 }, { plant: null, grown: 0, wet: 0 }];

/** Plants wait for water as long as it takes: nothing here ever dies. */
export function grow(pots: Pot[], hours: number): void {
  for (const pot of pots) {
    if (!pot.plant || pot.grown >= 1) continue;
    pot.grown = Math.min(1, pot.grown + Math.min(hours, pot.wet) / PLANTS[pot.plant]);
    pot.wet = Math.max(0, pot.wet - hours);
  }
}

export const ripe = (pot: Pot): boolean => pot.plant !== null && pot.grown >= 1;
export const thirsty = (pot: Pot): boolean => pot.plant !== null && pot.grown < 1 && pot.wet <= 0;

/** Watering now would help it, although it is not dry yet. */
const low = (pot: Pot): boolean => pot.plant !== null && pot.wet < Math.min(WET_HOURS / 2, (1 - pot.grown) * PLANTS[pot.plant]);

/** What the gardener should do next. */
export function chore(pots: Pot[]): 'pick' | 'water' | 'sow' | null {
  return pots.some(ripe) ? 'pick' : pots.some(low) ? 'water' : pots.some((p) => !p.plant) ? 'sow' : null;
}

export function sow(pot: Pot, plant: PlantId): void {
  Object.assign(pot, { plant, grown: 0, wet: WET_HOURS });
}

export function water(pots: Pot[]): void {
  for (const pot of pots) if (pot.plant) pot.wet = WET_HOURS;
}

/** Hours until the next plant is ripe, and whether it will need water before that. */
export function wait(pots: Pot[]): { hours: number; dries: boolean } {
  const next = pots.filter((p) => p.plant).map((p) => ({ hours: (1 - p.grown) * PLANTS[p.plant!], wet: p.wet })).sort((a, b) => a.hours - b.hours)[0]!;
  return { hours: next.hours, dries: next.wet < next.hours };
}

/** Grass is good for the coat and the belly, catnip is pure fun, a sunflower is full of treats. */
export function pick(life: Life, pot: Pot): PlantId | null {
  const { plant } = pot;
  if (!plant || !ripe(pot)) return null;
  Object.assign(pot, { plant: null, grown: 0, wet: 0 });
  if (plant === 'grass') {
    life.coat = Math.min(1, life.coat + 0.25);
    life.risk.hairball = 0;
  } else if (plant === 'catnip') life.fun = Math.min(1, life.fun + 0.5);
  else life.stock.treat = (life.stock.treat ?? 0) + TREATS;
  return plant;
}
