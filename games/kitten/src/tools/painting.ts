import { haptics } from '@appslab/core';
import { type Group, Mesh, MeshStandardMaterial, Plane, PlaneGeometry, Vector3 } from 'three';
import { discard } from '../discard.ts';
import { tx } from '../locales/index.ts';
import { prop } from '../messes.ts';
import type { Pointer } from '../stage.ts';
import { paintTexture } from '../textures.ts';
import type { Shot, Tool, World } from './tool.ts';

export const PAINTS = ['#ff6f61', '#ffb52e', '#5fb878', '#4f9fd6', '#a77bd8'] as const;
const PAPER = '#fffdf9';
const SIZE = 384;
/** The easel is this much bigger than its model. */
const SCALE = 1.2;
const SHEET = { x: 0.34, y: 0.78 * SCALE, z: -0.32 + 0.066 * SCALE, width: 0.78 * SCALE, height: 0.6 * SCALE };
const JARS = { x: -0.06, step: 0.21, z: 0.42 };
/** Metres the player paints before the kitten joins in, and seconds until its paw is on the paper. */
const JOIN_AFTER = 1.1;
const PRESS = 0.75;
/** With less on it, the paper was only tried out: the old picture stays. */
const WORTHY = 0.5;

/** A picture by two: the finger paints, and the kitten adds its paw prints. */
export class Painting implements Tool {
  readonly guide = 'easel';
  readonly hint = tx.hints.easel;
  done = false;
  readonly seat = { x: -0.46, z: 0.02 };
  readonly shot: Shot;
  readonly gaze = new Vector3();
  private readonly world: World;
  private readonly easel = prop('easel');
  private readonly jars: Group[];
  private readonly ctx: CanvasRenderingContext2D;
  private readonly texture = paintTexture(SIZE, (ctx) => {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, SIZE, SIZE);
  });
  private readonly plane: Plane;
  private color = 0;
  private last: { x: number; y: number } | null = null;
  private way = 0;
  private painted = 0;
  private pressing = 0;
  private fresh = false;
  private grown = 0;
  private tickIn = 0;

  constructor(world: World) {
    this.world = world;
    const { base } = world.mind;
    this.shot = { x: base + 0.04, y: 0.66, z: 0, width: 1.75, tilt: 0.14 };
    this.gaze.set(base + SHEET.x, SHEET.y, SHEET.z);
    this.plane = new Plane(new Vector3(0, 0, 1), -SHEET.z);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    this.ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    this.ctx.fillStyle = PAPER;
    this.ctx.fillRect(0, 0, SIZE, SIZE);
    const paper = new PlaneGeometry(0.78, 0.6);
    // Pixels of a canvas start at the top.
    const uv = paper.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    const sheet = new Mesh(paper, new MeshStandardMaterial({ map: this.texture, roughness: 0.85 }));
    sheet.position.set(0, 0.78, 0.062);
    sheet.receiveShadow = true;
    this.easel.add(sheet);
    this.easel.position.set(base + SHEET.x, 0.02, -0.32);
    this.jars = PAINTS.map((color, i) => {
      const jar = prop('paint', (model) => {
        const inside = model.getObjectByName('color');
        inside?.traverse((o) => {
          if ((o as Mesh).isMesh) (o as Mesh).material = new MeshStandardMaterial({ color, roughness: 0.25 });
        });
      });
      jar.position.set(base + JARS.x + i * JARS.step, 0.02, JARS.z);
      return jar;
    });
    world.stage.scene.add(this.easel, ...this.jars);
  }

  get worthy(): boolean {
    return this.painted > WORTHY;
  }

  /** The finished picture. */
  get picture(): string {
    const out = document.createElement('canvas');
    out.width = SIZE;
    out.height = Math.round((SIZE * SHEET.height) / SHEET.width);
    out.getContext('2d')!.drawImage(this.ctx.canvas, 0, 0, out.width, out.height);
    return out.toDataURL('image/jpeg', 0.86);
  }

  point(kind: 'down' | 'move' | 'up', { ndc }: Pointer): void {
    const { stage, voice } = this.world;
    const { raycaster, camera } = stage;
    raycaster.setFromCamera(ndc, camera);
    if (kind === 'up') return void (this.last = null);
    if (kind === 'down') {
      const jar = this.jars.map(({ position }) => raycaster.ray.distanceToPoint(spot.copy(position).setY(0.08)));
      const near = jar.indexOf(Math.min(...jar));
      if (jar[near]! < 0.13) {
        this.color = near;
        voice.pop();
        haptics.tap();
        return;
      }
    }
    if (!raycaster.ray.intersectPlane(this.plane, spot)) return;
    const x = (spot.x - this.world.mind.base - SHEET.x) / SHEET.width + 0.5;
    const y = 0.5 - (spot.y - 0.02 - SHEET.y) / SHEET.height;
    if (x < -0.03 || x > 1.03 || y < -0.03 || y > 1.03) return void (this.last = null);
    this.stroke(x, y);
    this.gaze.copy(spot);
  }

  private stroke(x: number, y: number): void {
    const { ctx, last } = this;
    // The paper is wider than high, the canvas is square.
    const squeeze = SHEET.width / SHEET.height;
    ctx.save();
    ctx.scale(SIZE, SIZE * squeeze);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = PAINTS[this.color]!;
    ctx.lineWidth = 0.062;
    ctx.beginPath();
    ctx.moveTo(last?.x ?? x - 0.001, (last?.y ?? y) / squeeze);
    ctx.lineTo(x, y / squeeze);
    ctx.stroke();
    ctx.restore();
    const far = last ? Math.hypot(x - last.x, y - last.y) : 0.04;
    this.way += far;
    this.painted += far;
    this.last = { x, y };
    this.fresh = true;
    if ((this.tickIn -= far) > 0) return;
    this.tickIn = 0.16;
    haptics.tap();
    if (far > 0.02) this.world.voice.swish();
  }

  /** A paw print from the kitten, in a colour of its own choice. */
  private print(): void {
    const { stage: { rng }, voice, kitten, puffs, hearts, mind } = this.world;
    const { ctx } = this;
    const x = rng.range(0.12, 0.5);
    const y = rng.range(0.3, 0.84);
    const color = PAINTS[(this.color + rng.int(1, PAINTS.length - 1)) % PAINTS.length]!;
    ctx.save();
    ctx.translate(x * SIZE, y * SIZE);
    ctx.scale(1, SHEET.width / SHEET.height);
    ctx.rotate(rng.range(-0.5, 0.5));
    ctx.fillStyle = color;
    const dot = (dx: number, dy: number, rx: number, ry: number) => {
      ctx.beginPath();
      ctx.ellipse(dx, dy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    dot(0, 9, 19, 15);
    for (const [dx, dy] of [[-22, -10], [-8, -21], [9, -21], [23, -10]] as const) dot(dx, dy, 7, 9);
    ctx.restore();
    this.fresh = true;
    const at = new Vector3(mind.base + SHEET.x + (x - 0.5) * SHEET.width, SHEET.y + (0.5 - y) * SHEET.height, SHEET.z + 0.05);
    puffs.spawn(at, { color, count: 12, size: 0.018, up: 0.6, speed: 0.6 });
    voice.thud();
    haptics.hit();
    kitten.bounce(0.7);
    hearts.spawn(kitten.headPoint());
  }

  update(dt: number): null {
    const { mind, kitten, voice } = this.world;
    this.grown = Math.min(1, this.grown + dt * 2);
    const size = Math.max(0.001, 1 - Math.exp(-this.grown * 6) * Math.cos(this.grown * 9));
    this.easel.scale.setScalar(size * SCALE);
    this.jars.forEach((jar, i) => {
      jar.scale.setScalar(size * (i === this.color ? 1.3 : 1));
      jar.position.y += ((i === this.color ? 0.06 : 0.02) - jar.position.y) * Math.min(1, dt * 12);
    });
    if (this.pressing > 0 && (this.pressing -= dt) <= 0) {
      kitten.offer = null;
      this.print();
    }
    const here = Math.hypot(mind.pos.x - mind.base - this.seat.x, mind.pos.z - this.seat.z) < 0.12;
    // It waits until the brush is off the paper.
    if (this.way > JOIN_AFTER && !this.last && this.pressing <= 0 && here) {
      kitten.offer = 'FL';
      this.way = 0;
      this.pressing = PRESS;
      voice.trill();
    }
    if (this.fresh) {
      this.fresh = false;
      this.texture.image.data = this.ctx.getImageData(0, 0, SIZE, SIZE).data;
      this.texture.needsUpdate = true;
    }
    return null;
  }

  stop(): void {
    this.world.kitten.offer = null;
    discard(this.easel);
    this.jars.forEach(discard);
  }
}

const spot = new Vector3();
