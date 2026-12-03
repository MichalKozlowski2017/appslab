import { damp } from '@appslab/core';
import { Group, type Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Puffs } from './effects.ts';
import type { Flat } from './flat.ts';
import type { PropId } from './sim/home.ts';
import { PLANT_IDS, type PlantId, type Pot, ripe, thirsty } from './sim/garden.ts';

export const POTS = ['pot-coral', 'pot-mint', 'pot-honey'] as const satisfies PropId[];
/** The soil inside a pot, see tools/home/balcony.py. */
const SOIL = 0.212;
/** Below this only two leaves are to be seen. */
const SPROUT = 0.22;
const POUR_SECONDS = 2.4;
const CAN_TILT = -0.75;

interface Bed { holder: Group; shape: PlantId | 'sprout' | null; size: number; lean: number }

/** What grows in the pots on the balcony. */
export class Garden {
  private readonly flat: Flat;
  private readonly puffs: Puffs;
  private readonly models = new Map<string, Object3D>();
  private readonly beds: Bed[] = [];
  private pots: readonly Pot[] = [];
  private time = 0;
  private pouring = 0;
  private readonly rest = new Vector3();

  constructor(flat: Flat, puffs: Puffs) {
    this.flat = flat;
    this.puffs = puffs;
    for (const id of POTS) {
      const holder = new Group();
      holder.position.y = SOIL;
      flat.get(id).add(holder);
      this.beds.push({ holder, shape: null, size: 0, lean: 0 });
    }
    this.rest.copy(flat.get('watering-can').position);
    const loader = new GLTFLoader();
    for (const id of ['sprout', ...PLANT_IDS]) {
      void loader.loadAsync(`models/home/${id}.glb`).then(({ scene }) => {
        scene.traverse((o) => (o.castShadow = true));
        this.models.set(id, scene);
        this.sync(this.pots);
      });
    }
  }

  sync(pots: readonly Pot[]): void {
    this.pots = pots;
    pots.forEach((pot, i) => {
      const bed = this.beds[i]!;
      const shape = pot.plant && (pot.grown < SPROUT ? 'sprout' : pot.plant);
      const model = shape && this.models.get(shape);
      if (shape !== bed.shape && (model || !shape)) {
        bed.holder.clear();
        bed.shape = shape;
        bed.size = 0;
        // Clones share their geometry with the loaded model, so there is nothing to free.
        if (model) bed.holder.add(model.clone());
      }
      const bloom = bed.holder.getObjectByName('bloom');
      if (bloom) bloom.visible = ripe(pot);
    });
  }

  /** The can waters all the pots. */
  pour(): void {
    this.pouring = POUR_SECONDS;
  }

  /** Above the plant, for what flies out of it. */
  top(pot: number): Vector3 {
    return this.beds[pot]!.holder.getWorldPosition(new Vector3()).add(spot.set(0, 0.25, 0.1));
  }

  update(dt: number): void {
    if (Math.floor(this.time) !== Math.floor((this.time += dt))) this.sync(this.pots);
    this.beds.forEach((bed, i) => {
      const pot = this.pots[i];
      if (!pot?.plant) return;
      const size = bed.shape === 'sprout' ? 0.8 + pot.grown * 2 : 0.5 + pot.grown * 0.42;
      bed.size = damp(bed.size, size, 5, dt);
      bed.lean = damp(bed.lean, thirsty(pot) ? 0.42 : 0, 2, dt);
      bed.holder.scale.set(bed.size, bed.size * (1 - bed.lean * 0.4), bed.size);
      bed.holder.rotation.z = Math.sin(this.time * 1.1 + i * 2) * 0.03 - bed.lean;
    });
    const can = this.flat.get('watering-can');
    if (this.pouring <= 0) return;
    this.pouring -= dt;
    const t = 1 - Math.max(0, this.pouring) / POUR_SECONDS;
    const up = Math.min(1, t * 6, (1 - t) * 6);
    const first = this.flat.get(POTS[0]).position;
    const last = this.flat.get(POTS[2]).position;
    const over = Math.min(1, Math.max(0, (t - 0.15) / 0.7));
    spot.set(first.x + (last.x - first.x) * over - 0.3, first.y + 0.85, first.z + 0.12);
    can.position.lerpVectors(this.rest, spot, up * up * (3 - 2 * up));
    can.rotation.z = CAN_TILT * up;
    const shade = can.getObjectByName('contact');
    if (shade) shade.visible = up <= 0.01;
    if (up === 1) this.puffs.spawn(spot.add(drop), { color: '#a9dcf5', count: 1, size: 0.016, lasts: 0.6, speed: 0.12, up: -0.2, gravity: 4, spread: 0.03 });
  }
}

const drop = new Vector3(0.33, -0.12, 0);
const spot = new Vector3();
