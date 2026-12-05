import type { Life } from './life.ts';

/** Hours in wet soil until it `ripens`, hours a full pot of water `lasts`, seconds the can `takes` to fill it. */
export const PLANTS = {
  grass: { ripens: 6, lasts: 8, takes: 1.1 },
  catnip: { ripens: 8, lasts: 10, takes: 1.4 },
  sunflower: { ripens: 24, lasts: 9, takes: 2.2 },
  thyme: { ripens: 14, lasts: 9, takes: 1.4 },
  rose: { ripens: 16, lasts: 9, takes: 1.7 },
  dandelion: { ripens: 12, lasts: 8, takes: 1 },
  buttonbush: { ripens: 36, lasts: 9, takes: 2 },
  balloonia: { ripens: 20, lasts: 9, takes: 1.8 },
  starflower: { ripens: 30, lasts: 9, takes: 2 },
  // From the Japanese pack: they only look, like the rose.
  maple: { ripens: 18, lasts: 9, takes: 1.7 },
  iris: { ripens: 14, lasts: 9, takes: 1.4 },
  bamboo: { ripens: 10, lasts: 8, takes: 1.2 },
} as const;
export type PlantId = keyof typeof PLANTS;
export const PLANT_IDS = Object.keys(PLANTS) as PlantId[];
/** Plants that leave something falling behind the kitten for a day. */
export const TRAILS = ['rose', 'maple', 'iris', 'bamboo'] as const satisfies readonly PlantId[];
export type TrailId = (typeof TRAILS)[number];

export interface Pot {
  plant: PlantId | null;
  /** 0 a seed, 1 ripe. */
  grown: number;
  /** Hours the soil stays wet. */
  wet: number;
}

export const TREATS = 3;
export const BUTTONS = 3;
/** How long petals fall behind the kitten. */
const PETALS = 24 * 3_600_000;

/** How many times it wants a full pot of water. */
export const waterings = (plant: PlantId): number => Math.ceil(PLANTS[plant].ripens / PLANTS[plant].lasts);

/** The balcony starts with grass that is nearly ready, so the first visit has something to see. */
export const newGarden = (): Pot[] => [{ plant: 'grass', grown: 0.9, wet: 8 }, { plant: null, grown: 0, wet: 0 }, { plant: null, grown: 0, wet: 0 }];

/** Plants wait for water as long as it takes: nothing here ever dies. */
export function grow(pots: Pot[], hours: number): void {
  for (const pot of pots) {
    if (!pot.plant || pot.grown >= 1) continue;
    pot.grown = Math.min(1, pot.grown + Math.min(hours, pot.wet) / PLANTS[pot.plant].ripens);
    pot.wet = Math.max(0, pot.wet - hours);
  }
}

export const ripe = (pot: Pot): boolean => pot.plant !== null && pot.grown >= 1;
export const thirsty = (pot: Pot): boolean => pot.plant !== null && pot.grown < 1 && pot.wet <= 0;

/** How much water it has, 0..1. */
export const level = ({ plant, wet }: Pot): number => (plant ? Math.min(1, wet / PLANTS[plant].lasts) : 0);

/** The seed is dry until it gets its first water. */
export function sow(pot: Pot, plant: PlantId): void {
  Object.assign(pot, { plant, grown: 0, wet: 0 });
}

/** `amount` 1 fills an empty pot. */
export function water(pot: Pot, amount = 1): void {
  if (!pot.plant) return;
  const { lasts } = PLANTS[pot.plant];
  pot.wet = Math.max(pot.wet, Math.min(lasts, pot.wet + lasts * amount));
}

/** Hours until it is ripe, and whether it will need more water before that. */
export function ripening({ plant, grown, wet }: Pot): { hours: number; dries: boolean } {
  const hours = plant ? (1 - grown) * PLANTS[plant].ripens : 0;
  return { hours, dries: wet < hours };
}

/** Every plant does something else. The wish, the balloons and the stars are for the game. */
export function pick(life: Life, pot: Pot): PlantId | null {
  const { plant } = pot;
  if (!plant || !ripe(pot)) return null;
  Object.assign(pot, { plant: null, grown: 0, wet: 0 });
  switch (plant) {
    case 'grass':
      life.coat = Math.min(1, life.coat + 0.25);
      life.risk.hairball = 0;
      break;
    case 'catnip': life.fun = Math.min(1, life.fun + 0.5); break;
    case 'sunflower': life.stock.treat = (life.stock.treat ?? 0) + TREATS; break;
    case 'thyme': life.stock.syrup = (life.stock.syrup ?? 0) + 1; break;
    case 'rose':
    case 'maple':
    case 'iris':
    case 'bamboo':
      life.petals = life.at + PETALS;
      life.trail = plant;
      break;
    case 'buttonbush': life.buttons += BUTTONS; break;
    default: break;
  }
  return plant;
}
