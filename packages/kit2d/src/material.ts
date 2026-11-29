/**
 * How an object answers a touch, by what it is made of. Not everything is rubber: bread squishes, a sack of
 * flour settles slowly, an apple rocks, a block of butter barely gives, a bottle sloshes, eggs only tremble.
 * Values are starting points for playtests on a phone.
 */
export interface Material {
  id: string;
  /** Scale at a full press (x wider, y lower), relative to rest. */
  press: { x: number; y: number };
  /** Spring of the shape: lower damping = more bounce on the way back. */
  stiffness: number;
  damping: number;
  /** Seconds to sink fully into a press while the finger stays. */
  sink: number;
  /** Rocking (radians) after a poke or a landing. */
  wobble: number;
  /** Lean (radians) per 1000 units/s of sideways drag. */
  lean: number;
  /** Stretch along the drag per 1000 units/s. */
  stretch: number;
  /** Trembling (radians) while held: fragile things say "careful". */
  tremble: number;
}

export type MaterialId = 'soft' | 'sack' | 'springy' | 'hard' | 'liquid' | 'fragile';

export const MATERIALS: Record<MaterialId, Material> = {
  // Bread, buns, soft packs: a deep squish and a springy return (tuned up from the spec's x 1.08, y 0.88 after
  // the first phone test: "make it stronger").
  soft: { id: 'soft', press: { x: 1.16, y: 0.76 }, stiffness: 260, damping: 11, sink: 0.2, wobble: 0.07, lean: 0.22, stretch: 0.12, tremble: 0 },
  // Flour, sugar, rice: gives slowly like sand inside, settles with hardly a bounce.
  sack: { id: 'sack', press: { x: 1.11, y: 0.83 }, stiffness: 170, damping: 19, sink: 0.35, wobble: 0.03, lean: 0.12, stretch: 0.05, tremble: 0 },
  // Apples, oranges, vegetables: a small give and a lively rock.
  springy: { id: 'springy', press: { x: 1.09, y: 0.86 }, stiffness: 420, damping: 10, sink: 0.12, wobble: 0.22, lean: 0.28, stretch: 0.08, tremble: 0 },
  // Butter, cheese, cans, boxes: gives a little, tips and rocks.
  hard: { id: 'hard', press: { x: 1.04, y: 0.95 }, stiffness: 520, damping: 22, sink: 0.1, wobble: 0.1, lean: 0.18, stretch: 0.02, tremble: 0 },
  // Milk, juice, oil: firm outside, the liquid sloshes after.
  liquid: { id: 'liquid', press: { x: 1.05, y: 0.93 }, stiffness: 300, damping: 8, sink: 0.15, wobble: 0.18, lean: 0.32, stretch: 0.03, tremble: 0 },
  // Eggs, jars: almost no squish, a clear tremble instead.
  fragile: { id: 'fragile', press: { x: 1.02, y: 0.98 }, stiffness: 520, damping: 26, sink: 0.1, wobble: 0.04, lean: 0.1, stretch: 0, tremble: 0.05 },
};
