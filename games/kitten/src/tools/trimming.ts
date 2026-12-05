import { haptics } from '@appslab/core';
import { ConeGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { discard } from '../discard.ts';
import { tx } from '../locales/index.ts';
import { trim } from '../sim/life.ts';
import type { Pointer } from '../stage.ts';
import type { Shot, Tool, World } from './tool.ts';

const TOES = [-0.054, -0.019, 0.019, 0.054];
/** A finger this near to a claw cuts it. */
const REACH = 0.075;

interface Claw { tip: Mesh; cut: number }

/** Clipping the claws, one paw after the other. The sofa is grateful. */
export class Trimming implements Tool {
  readonly guide = 'clipper';
  readonly seat = { x: 0, z: 0.1 };
  done = false;
  progress = 0;
  readonly shot: Shot;
  private readonly world: World;
  private readonly paws: { leg: 'FL' | 'FR'; group: Group; claws: Claw[] }[];
  private paw = 0;
  private rest = 0;

  constructor(world: World) {
    this.world = world;
    this.shot = { x: world.mind.base, y: 0.23, z: 0.1, width: 0.76, tilt: 0.16 };
    this.paws = (['FL', 'FR'] as const).map((leg) => {
      const group = new Group();
      group.position.set(0, 0.0, 0.07);
      const claws = TOES.map((x) => {
        const tip = new Mesh(new ConeGeometry(0.0155, 0.085, 14), new MeshStandardMaterial({ color: '#f59aaa', roughness: 0.25, transparent: true }));
        tip.position.set(x, 0.004 - Math.abs(x) * 0.12, 0.032 - Math.abs(x) * 0.25);
        tip.rotation.x = Math.PI * 0.62;
        tip.castShadow = true;
        group.add(tip);
        return { tip, cut: 0 };
      });
      world.kitten.body.bones[`paw${leg}`].add(group);
      return { leg, group, claws };
    });
  }

  get hint(): string {
    return this.done || this.progress >= 1 ? tx.trimmed.hint : tx.hints.clipper;
  }

  point(kind: 'down' | 'move' | 'up', { ndc }: Pointer): void {
    const paw = this.paws[this.paw];
    if (kind === 'up' || !paw || this.rest > 0 || this.world.kitten.offered < 0.9) return;
    const { raycaster, camera } = this.world.stage;
    raycaster.setFromCamera(ndc, camera);
    const near = paw.claws.filter((c) => c.cut === 0).map((claw) => ({ claw, gap: raycaster.ray.distanceToPoint(claw.tip.getWorldPosition(spot)) })).sort((a, b) => a.gap - b.gap)[0];
    if (!near || near.gap > REACH) return;
    const { voice, puffs, kitten, life, hearts } = this.world;
    near.claw.cut = 0.001;
    near.claw.tip.getWorldPosition(spot);
    this.progress += 1 / (TOES.length * this.paws.length);
    this.rest = 0.16;
    voice.snip();
    haptics.hit();
    puffs.spawn(spot, { color: '#f59aaa', count: 6, size: 0.011, up: 0.9, speed: 0.5 });
    if (paw.claws.some((c) => c.cut === 0)) return;
    this.rest = 0.7;
    this.paw++;
    kitten.bounce(0.7);
    hearts.spawn(kitten.headPoint());
    if (this.paw < this.paws.length) return voice.trill();
    trim(life);
    voice.jingle();
    haptics.success();
    this.rest = 1.2;
  }

  update(dt: number): null {
    const { kitten, mind } = this.world;
    this.rest -= dt;
    const here = Math.hypot(mind.pos.x - mind.base - this.seat.x, mind.pos.z - this.seat.z) < 0.1;
    kitten.offer = here && this.rest <= 0.4 ? this.paws[this.paw]?.leg ?? null : kitten.offer && this.rest > 0.4 ? kitten.offer : null;
    for (const { claws } of this.paws) {
      for (const claw of claws) {
        if (claw.cut === 0) continue;
        // The tip jumps off.
        claw.cut = Math.min(1, claw.cut + dt * 3);
        claw.tip.position.y += dt * (1 - claw.cut) * 0.5;
        claw.tip.position.z += dt * 0.25;
        claw.tip.rotation.z += dt * 16;
        (claw.tip.material as MeshStandardMaterial).opacity = 1 - claw.cut;
      }
    }
    this.done = this.paw >= this.paws.length && this.rest <= 0;
    return null;
  }

  stop(): void {
    this.world.kitten.offer = null;
    for (const { group } of this.paws) discard(group);
  }
}

const spot = new Vector3();
