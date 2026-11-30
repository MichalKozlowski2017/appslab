/**
 * Hand-made layouts of the shop backgrounds (scene units: the background art scaled to 720 wide).
 * Surfaces are where objects stand (their bottom edge) or hang from, holders are crates and baskets with goods
 * inside, fixtures are fixed props. Check a layout on a screenshot with ?scene=shop&anchors.
 */
import type { SceneLayout } from './scene.ts';

/**
 * Background 406 (assets-raw/pantry/ho2): a wall of shelves in two columns of seven, the top of the unit,
 * five hooks on the ceiling beam, a long counter with a crate and a wicker basket on it.
 */
const WALL_SHOP: SceneLayout = {
  id: 'wallShop',
  background: 'bg/shopHo2',
  width: 720,
  height: 1260,
  surfaces: [
    { id: 'hook1', zone: 'hook', x1: 49, x2: 141, y: 206, scale: 0.8, z: 0 },
    { id: 'hook2', zone: 'hook', x1: 174, x2: 266, y: 206, scale: 0.8, z: 0 },
    { id: 'hook3', zone: 'hook', x1: 299, x2: 391, y: 206, scale: 0.8, z: 0 },
    { id: 'hook4', zone: 'hook', x1: 426, x2: 518, y: 206, scale: 0.8, z: 0 },
    { id: 'hook5', zone: 'hook', x1: 551, x2: 643, y: 206, scale: 0.8, z: 0 },
    { id: 'top', zone: 'shelf', x1: 156, x2: 588, y: 382, scale: 0.66, z: 1 },
    { id: 'left1', zone: 'shelf', x1: 156, x2: 344, y: 457, scale: 0.52, z: 2, rows: 2 },
    { id: 'right1', zone: 'shelf', x1: 372, x2: 588, y: 457, scale: 0.52, z: 2, rows: 2 },
    { id: 'left2', zone: 'shelf', x1: 156, x2: 344, y: 525, scale: 0.52, z: 3, rows: 2 },
    { id: 'right2', zone: 'shelf', x1: 372, x2: 588, y: 525, scale: 0.52, z: 3, rows: 2 },
    { id: 'left3', zone: 'shelf', x1: 156, x2: 344, y: 590, scale: 0.52, z: 4, rows: 2 },
    { id: 'right3', zone: 'shelf', x1: 372, x2: 588, y: 590, scale: 0.52, z: 4, rows: 2 },
    { id: 'left4', zone: 'shelf', x1: 156, x2: 344, y: 657, scale: 0.52, z: 5, rows: 2 },
    { id: 'right4', zone: 'shelf', x1: 372, x2: 588, y: 657, scale: 0.52, z: 5, rows: 2 },
    { id: 'left5', zone: 'shelf', x1: 156, x2: 344, y: 725, scale: 0.52, z: 6, rows: 2 },
    { id: 'right5', zone: 'shelf', x1: 372, x2: 588, y: 725, scale: 0.52, z: 6, rows: 2 },
    { id: 'left6', zone: 'shelf', x1: 156, x2: 344, y: 790, scale: 0.52, z: 7, rows: 2 },
    { id: 'right6', zone: 'shelf', x1: 372, x2: 588, y: 790, scale: 0.52, z: 7, rows: 2 },
    { id: 'left7', zone: 'shelf', x1: 156, x2: 344, y: 852, scale: 0.52, z: 8, rows: 2 },
    { id: 'right7', zone: 'shelf', x1: 372, x2: 588, y: 852, scale: 0.52, z: 8, rows: 2 },
    { id: 'counter', zone: 'counter', x1: 262, x2: 462, y: 988, scale: 0.78, z: 10, rows: 2 },
  ],
  holders: [
    { id: 'crate', art: 'ho/crate', zone: 'crate', x: 140, y: 1004, w: 220, h: 131, front: 0.6, inside: 62, inset: 26, scale: 0.72, z: 10 },
    { id: 'basket', art: 'shop/basket', zone: 'basket', x: 586, y: 1006, w: 236, h: 79, front: 0.5, inside: 22, inset: 30, scale: 0.72, z: 10 },
  ],
  fixtures: [],
};

export const LAYOUTS: readonly SceneLayout[] = [WALL_SHOP];
