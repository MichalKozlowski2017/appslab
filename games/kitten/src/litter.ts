import { approach, type Rng } from '@appslab/core';
import { Group, Mesh, MeshStandardMaterial, type Ray, SphereGeometry, Vector3 } from 'three';
import { Flies } from './effects.ts';
import { fuse } from './models.ts';
import { roomX } from './sim/home.ts';

/** Height of the sand in the box. */
const SAND = 0.15;
const SPOTS = [[-0.2, -0.1], [0.16, 0.06], [-0.05, 0.12], [0.22, -0.12]] as const;
const FINGER = 0.13;

/** Clumps in the litter box, and flies when there are too many. */
export class Litter {
  readonly group = new Group();
  private readonly clumps: { mesh: Group; here: boolean; shown: number }[] = [];
  private readonly flies = new Flies();

  constructor(rng: Rng) {
    const earth = new MeshStandardMaterial({ color: '#a8714f', roughness: 0.75 });
    const ball = new SphereGeometry(1, 14, 10);
    for (const [x, z] of SPOTS) {
      const mesh = new Group();
      // A little swirl with a pointed top, like in a cartoon.
      for (const [radius, height] of [[0.046, 0], [0.036, 0.03], [0.024, 0.056], [0.011, 0.076]] as const) {
        const layer = new Mesh(ball, earth);
        layer.scale.set(radius, radius * 0.62, radius);
        layer.position.set(rng.range(-0.003, 0.003), height, rng.range(-0.003, 0.003));
        layer.castShadow = layer.receiveShadow = true;
        mesh.add(layer);
      }
      const pile = fuse(mesh);
      pile.position.set(x, SAND, z);
      this.group.add(pile);
      this.clumps.push({ mesh: pile, here: false, shown: 0 });
    }
    this.flies.group.position.y = 0.38;
    this.group.add(this.flies.group);
    this.group.position.set(roomX('bath') + 1.06, 0, -0.82);
  }

  /** Takes out the clump under the finger. */
  pick(ray: Ray): Vector3 | null {
    for (const clump of this.clumps) {
      if (!clump.here) continue;
      clump.mesh.getWorldPosition(spot);
      if (ray.distanceToPoint(spot) > FINGER) continue;
      clump.here = false;
      clump.shown = 0;
      return spot.clone();
    }
    return null;
  }

  update(dt: number, count: number): void {
    const here = this.clumps.filter((c) => c.here).length;
    if (here < count) this.clumps.find((c) => !c.here)!.here = true;
    if (here > count) this.clumps.filter((c) => c.here).at(-1)!.here = false;
    for (const clump of this.clumps) {
      clump.shown = approach(clump.shown, clump.here ? 1 : 0, dt * 4);
      clump.mesh.visible = clump.shown > 0;
      clump.mesh.scale.setScalar(Math.max(0.01, clump.shown));
    }
    this.flies.update(dt, count >= 4);
  }
}

const spot = new Vector3();
