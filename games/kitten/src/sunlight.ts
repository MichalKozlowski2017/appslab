import type { Rng } from '@appslab/core';
import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Points, PointsMaterial } from 'three';
import { halo } from './garland.ts';
import { WALL_Z } from './sim/home.ts';
import { paintTexture } from './textures.ts';

const MOTES = 36;
const NOON = { beam: new Color('#ffe2ae'), panes: new Color('#ffcf8a') };
/** Before the sunset everything turns orange. */
const EVENING = { beam: new Color('#ff9c5e'), panes: new Color('#ff7a3c') };

/** A sunny day in one room: panes of light on the floor, beams from the window and dust that dances in them. */
export class Sunlight {
  readonly group = new Group();
  private readonly motes: Points<BufferGeometry, PointsMaterial>;
  private readonly home: [x: number, y: number, z: number, phase: number][] = [];
  private readonly beam = new MeshBasicMaterial({ map: rays(), transparent: true, opacity: 0.12, blending: AdditiveBlending, depthWrite: false });
  private readonly panes = new MeshBasicMaterial({ transparent: true, opacity: 0.11, blending: AdditiveBlending, depthWrite: false });
  private time = 0;

  /** `x` is the middle of the window. */
  constructor(rng: Rng, x: number) {
    const beam = new Mesh(new BufferGeometry(), this.beam);
    const back = WALL_Z + 0.2;
    beam.geometry.setAttribute('position', new Float32BufferAttribute([x - 0.62, 2.8, back, x + 0.62, 2.8, back, -0.15, 0.04, 0.75, 1.15, 0.04, 0.5], 3));
    beam.geometry.setAttribute('uv', new Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2));
    beam.geometry.setIndex([0, 2, 1, 1, 2, 3]);
    for (let i = 0; i < MOTES; i++) {
      const down = rng.next();
      const across = rng.next();
      this.home.push([(x - 0.5 + across) * (1 - down) + (across * 1.1) * down, 2.6 * (1 - down) + 0.15, back * (1 - down) + 0.5 * down, rng.range(0, 7)]);
    }
    const dust = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(MOTES * 3, 3));
    this.motes = new Points(dust, new PointsMaterial({ map: halo(), color: '#fff3d0', size: 0.075, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false }));
    this.motes.frustumCulled = false;
    this.group.add(panes(this.panes), beam, this.motes);
  }

  /** How strong it is and how close to the sunset, each 0..1. */
  shine(strength: number, gold: number): void {
    this.group.visible = strength > 0.01;
    this.beam.color.lerpColors(NOON.beam, EVENING.beam, gold);
    this.panes.color.lerpColors(NOON.panes, EVENING.panes, gold);
    this.panes.opacity = (0.11 + 0.25 * gold) * strength;
    this.beam.opacity = (0.12 + 0.22 * gold) * strength;
    this.motes.material.opacity = 0.9 * strength;
  }

  update(dt: number): void {
    if (!this.group.visible) return;
    this.time += dt;
    const at = this.motes.geometry.getAttribute('position');
    this.home.forEach(([x, y, z, phase], i) => {
      const t = this.time * 0.22 + phase;
      at.setXYZ(i, x + Math.sin(t * 1.7) * 0.09, y + Math.sin(t) * 0.16, z + Math.cos(t * 1.3) * 0.08);
    });
    at.needsUpdate = true;
  }
}

/** Light of the window lying on the floor. */
function panes(glow: MeshBasicMaterial): Group {
  const group = new Group();
  for (const [x, z] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
    const pane = new Mesh(new PlaneGeometry(0.4, 0.52), glow);
    pane.rotation.x = -Math.PI / 2;
    pane.position.set(x * 0.45, 0, z * 0.58);
    group.add(pane);
  }
  group.position.set(0.1, 0.034, 0.1);
  group.rotation.y = 0.35;
  return group;
}

const rays = () => paintTexture(128, (ctx) => {
  const pixels = ctx.createImageData(128, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const u = x / 127;
      const edge = Math.sin(u * Math.PI) ** 1.5;
      const streaks = 0.6 + 0.4 * Math.sin(u * 19) * Math.sin(u * 7 + 1);
      // Strongest in the middle: it fades out on the floor and at the glass.
      pixels.data.set([255, 255, 255, 255 * edge * streaks * Math.sin(Math.min(1, (y / 127) * 1.1) * Math.PI) ** 0.8], (y * 128 + x) * 4);
    }
  }
  ctx.putImageData(pixels, 0, 0);
});
