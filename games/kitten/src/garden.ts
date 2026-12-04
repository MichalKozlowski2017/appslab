import { damp, Spring } from '@appslab/core';
import { CircleGeometry, Color, DoubleSide, Group, LatheGeometry, Mesh, MeshStandardMaterial, type Object3D, Vector2, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Puffs } from './effects.ts';
import type { Flat } from './flat.ts';
import type { PropId } from './sim/home.ts';
import { type PlantId, level, type Pot, ripe, thirsty } from './sim/garden.ts';

export const POTS = ['pot-coral', 'pot-mint', 'pot-honey'] as const satisfies PropId[];
/** The soil inside a pot, see tools/home/balcony.py. */
const SOIL = 0.212;
const DRY = new Color('#b98a63');
const WET = new Color('#5d3520');
/** A little hill of soil, above the lid that closes the model at 0.23. */
const HILL = [[0, 0.25], [0.08, 0.246], [0.13, 0.237], [0.15, 0.2315]].map(([x, y]) => new Vector2(x, y));
/** Below this only two leaves are to be seen. */
const SPROUT = 0.22;
const CAN_TILT = -0.75;
/** How high the can is above a pot. */
const CAN_UP = 0.82;
const PUDDLE_SECONDS = 9;
/** The drops share their pool with every other effect. */
const DRIP_EVERY = 1 / 45;

interface Bed {
  holder: Group;
  shape: PlantId | 'sprout' | null;
  size: number;
  lean: number;
  damp: number;
  hop: Spring;
  soil: Mesh<LatheGeometry, MeshStandardMaterial>;
  puddle: Mesh<CircleGeometry, MeshStandardMaterial>;
  spilled: number;
}

/** What grows in the pots on the balcony. */
export class Garden {
  private readonly flat: Flat;
  private readonly puffs: Puffs;
  private readonly loader = new GLTFLoader();
  private readonly asked = new Set<string>();
  private readonly models = new Map<string, Object3D>();
  private readonly beds: Bed[] = [];
  private pots: readonly Pot[] = [];
  private time = 0;
  /** The can in the player's hand: the pot it is above, and whether it is tilted. */
  can: { over: number; pours: boolean } | null = null;
  private up = 0;
  private tilt = 0;
  private dripIn = 0;
  private readonly rest = new Vector3();
  private readonly at = new Vector3();

  constructor(flat: Flat, puffs: Puffs) {
    this.flat = flat;
    this.puffs = puffs;
    for (const id of POTS) {
      const holder = new Group();
      holder.position.y = SOIL;
      const soil = new Mesh(new LatheGeometry(HILL, 28), new MeshStandardMaterial({ side: DoubleSide }));
      soil.receiveShadow = true;
      const puddle = new Mesh(new CircleGeometry(0.34, 32), new MeshStandardMaterial({ color: '#8fd0f0', roughness: 0.05, transparent: true, opacity: 0, depthWrite: false }));
      const model = flat.get(id);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(0, 0.014 - model.position.y, 0.36);
      puddle.visible = false;
      model.add(holder, soil, puddle);
      this.beds.push({ holder, shape: null, size: 0, lean: 0, hop: new Spring(0, 220, 9), soil, damp: 0, puddle, spilled: 0 });
    }
    this.at.copy(this.rest.copy(flat.get('watering-can').position));
    this.load('sprout');
  }

  /** A plant comes when the first pot has it. */
  private load(id: PlantId | 'sprout'): void {
    if (this.asked.has(id)) return;
    this.asked.add(id);
    void this.loader.loadAsync(`models/home/${id}.glb`).then(({ scene }) => {
      scene.traverse((o) => (o.castShadow = true));
      this.models.set(id, scene);
      this.sync(this.pots);
    });
  }

  sync(pots: readonly Pot[]): void {
    this.pots = pots;
    pots.forEach((pot, i) => {
      const bed = this.beds[i]!;
      if (pot.plant) this.load(pot.plant);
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

  /** Where a pot stands. */
  pot(at: number): Vector3 {
    return this.flat.get(POTS[at]!).position;
  }

  /** The can is where it should be, and water comes out. */
  get flows(): boolean {
    return this.tilt > 0.85;
  }

  nudge(at: number): void {
    this.beds[at]!.hop.kick(2.2);
  }

  /** Over the brim and down on the floor. */
  spill(at: number): void {
    const { x, y, z } = this.pot(at);
    const bed = this.beds[at]!;
    // More water in a puddle does not make it small again.
    bed.spilled = bed.spilled > 0 ? PUDDLE_SECONDS - 1 : PUDDLE_SECONDS;
    this.puffs.spawn(spot.set(x, y + 0.2, z + 0.2), { color: '#a9dcf5', count: 26, size: 0.018, lasts: 0.9, speed: 0.25, up: 0.1, gravity: 4, spread: 0.1 });
  }

  /** Above the plant, for what flies out of it. */
  top(pot: number): Vector3 {
    return this.beds[pot]!.holder.getWorldPosition(new Vector3()).add(spot.set(0, 0.25, 0.1));
  }

  update(dt: number): void {
    if (Math.floor(this.time) !== Math.floor((this.time += dt))) this.sync(this.pots);
    this.beds.forEach((bed, i) => {
      const pot = this.pots[i];
      // Wet soil is darker and shines.
      bed.damp = damp(bed.damp, pot ? Math.min(1, level(pot) * 1.6) : 0, 5, dt);
      bed.soil.material.color.lerpColors(DRY, WET, bed.damp);
      bed.soil.material.roughness = 1 - bed.damp * 0.65;
      if (bed.spilled > 0) {
        bed.spilled -= dt;
        const age = PUDDLE_SECONDS - bed.spilled;
        bed.puddle.visible = bed.spilled > 0;
        bed.puddle.scale.set(Math.min(1, age * 1.4), Math.min(1, age * 1.4) * 0.6, 1);
        bed.puddle.material.opacity = Math.min(0.65, bed.spilled * 0.3);
      }
      if (!pot?.plant) return;
      const hop = bed.hop.update(dt);
      const size = bed.shape === 'sprout' ? 0.8 + pot.grown * 2 : 0.5 + pot.grown * 0.42;
      bed.size = damp(bed.size, size, 5, dt);
      bed.lean = damp(bed.lean, thirsty(pot) ? 0.42 : 0, 2, dt);
      bed.holder.scale.set(bed.size * (1 - hop * 0.5), bed.size * (1 - bed.lean * 0.4) * (1 + hop), bed.size * (1 - hop * 0.5));
      bed.holder.rotation.z = Math.sin(this.time * 1.1 + i * 2) * 0.03 - bed.lean;
    });
    this.carry(dt);
  }

  private carry(dt: number): void {
    const { can: hand } = this;
    const can = this.flat.get('watering-can');
    this.up = damp(this.up, hand ? 1 : 0, 6, dt);
    if (!hand && this.up < 0.004) {
      if (this.up === 0) return;
      this.up = this.tilt = 0;
      can.position.copy(this.rest);
      can.rotation.z = 0;
      const shade = can.getObjectByName('contact');
      if (shade) shade.visible = true;
      return;
    }
    const pot = this.pot(hand?.over ?? 1);
    // Tilted, its spout is above the middle of the pot.
    spot.set(pot.x - 0.16 - this.tilt * 0.18, pot.y + CAN_UP + Math.sin(this.time * 2.4) * 0.018 * (1 - this.tilt), pot.z + 0.06);
    this.at.lerp(spot, 1 - Math.exp(-11 * dt));
    const there = Math.abs(this.at.x - spot.x) < 0.06 && this.up > 0.9;
    this.tilt = damp(this.tilt, hand?.pours && there ? 1 : 0, 12, dt);
    can.position.lerpVectors(this.rest, this.at, this.up);
    can.rotation.z = CAN_TILT * this.tilt;
    const shade = can.getObjectByName('contact');
    if (shade) shade.visible = false;
    if (!this.flows || (this.dripIn -= dt) > 0) return;
    this.dripIn = DRIP_EVERY;
    this.puffs.spawn(spot.copy(can.position).add(drop), { color: '#a9dcf5', count: 2, size: 0.016, lasts: 0.42, speed: 0.1, up: -0.3, gravity: 5, spread: 0.028 });
  }
}

const drop = new Vector3(0.33, -0.12, 0);
const spot = new Vector3();
