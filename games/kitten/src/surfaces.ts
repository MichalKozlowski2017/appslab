import type { Rng } from '@appslab/core';
import { AdditiveBlending, type Box3, BoxGeometry, CircleGeometry, CylinderGeometry, type DataTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry } from 'three';
import { matte } from './furniture.ts';
import { WALL_INKS, type WallId, WALLS } from './sim/decor.ts';
import { PITCH, WALL_Z } from './sim/home.ts';
import { paintTexture } from './textures.ts';

export interface Ground { floor: 'planks' | 'deck' | 'checks' | 'tiles'; /** Hue, saturation and extra lightness. */ tint: readonly [number, number, number?] }

type Motif = 'heart' | 'leaf' | 'cloud' | 'star' | 'dot' | 'bow' | 'flake' | 'blossom';
const MOTIFS: Record<WallId, Motif> = { peach: 'heart', mint: 'leaf', sky: 'cloud', lilac: 'star', honey: 'dot', rose: 'bow', snowflakes: 'flake', sakura: 'blossom' };

export function floor({ floor: kind, tint: [hue, sat, light = 0] }: Ground, rng: Rng): Mesh {
  const map = paintTexture(1024, (ctx) => {
    const boards = kind === 'planks' || kind === 'deck';
    const tiles = kind === 'deck' ? 9 : kind === 'planks' ? 6 : kind === 'checks' ? 4 : 8;
    const size = 1024 / tiles;
    for (let row = 0; row < tiles; row++) {
      if (boards) {
        const joint = kind === 'deck' ? 1024 : rng.range(120, 900);
        for (const [from, to] of [[0, joint], [joint, 1024]] as const) {
          ctx.fillStyle = `hsl(${rng.range(hue - 3, hue + 3)} ${sat}% ${rng.range(68, 74)}%)`;
          ctx.fillRect(from, row * size, to - from, size);
          ctx.strokeStyle = `hsl(${hue - 6} ${sat}% 52% / 0.16)`;
          ctx.lineWidth = 2.5;
          for (let i = 0; i < 5; i++) {
            const y = row * size + size * ((i + 0.6) / 5.4);
            const wave = rng.range(-9, 9);
            const start = from + rng.range(0, 70);
            const end = to - rng.range(0, 70);
            ctx.beginPath();
            ctx.moveTo(start, y);
            ctx.bezierCurveTo(start + (end - start) * 0.33, y + wave, start + (end - start) * 0.66, y - wave, end, y);
            ctx.stroke();
          }
        }
        ctx.fillStyle = kind === 'deck' ? 'rgb(96 56 38 / 0.62)' : 'rgb(140 80 42 / 0.34)';
        ctx.fillRect(0, row * size, 1024, kind === 'deck' ? 10 : 5);
        ctx.fillRect(joint, row * size, 5, size);
        ctx.fillStyle = 'rgb(255 244 220 / 0.28)';
        ctx.fillRect(0, row * size + 5, 1024, 4);
        continue;
      }
      for (let col = 0; col < tiles; col++) {
        const dark = (row + col) % 2 === 0;
        ctx.fillStyle = kind === 'checks' ? (dark ? `hsl(${hue} ${sat}% ${rng.range(73, 77) + light}%)` : `hsl(40 100% ${rng.range(94, 97)}%)`) : `hsl(${hue} ${sat}% ${rng.range(84, 91)}%)`;
        ctx.fillRect(col * size, row * size, size, size);
        // A bevel: light above, shade below.
        ctx.fillStyle = 'rgb(255 255 255 / 0.5)';
        ctx.fillRect(col * size, row * size + 4, size, 5);
        ctx.strokeStyle = 'rgb(96 120 124 / 0.28)';
        ctx.lineWidth = 7;
        ctx.strokeRect(col * size, row * size, size, size);
      }
    }
  }, [PITCH / 3, 2.4]);
  const mesh = new Mesh(new PlaneGeometry(PITCH, 7.2), new MeshStandardMaterial({ map, roughness: kind === 'planks' || kind === 'deck' ? 0.6 : 0.42 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = WALL_Z + 3.6;
  mesh.receiveShadow = true;
  return mesh;
}

/** Striped wallpaper with a small pattern on every other stripe. */
export function wall(id: WallId): Mesh {
  const [base, stripe] = WALLS[id];
  const paper = paintTexture(256, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = stripe;
    ctx.fillRect(0, 0, 128, 256);
    const ink = WALL_INKS[id];
    ctx.fillStyle = ink ?? 'rgb(255 255 255 / 0.55)';
    stamp(ctx, MOTIFS[id], 64, 64, 15);
    stamp(ctx, MOTIFS[id], 64, 192, 15);
    ctx.fillStyle = ink ?? base;
    if (!ink) ctx.globalCompositeOperation = 'multiply';
    stamp(ctx, MOTIFS[id], 192, 128, 13);
  }, [6, 12.4]);
  const back = new Mesh(new PlaneGeometry(PITCH, 7), new MeshStandardMaterial({ map: paper, roughness: 1 }));
  back.position.set(0, 3.5, WALL_Z);
  back.receiveShadow = true;
  return back;
}

/** Texture rows go upwards, so the shapes are drawn upside down. */
function stamp(ctx: CanvasRenderingContext2D, motif: Motif, x: number, y: number, r: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, -r);
  ctx.beginPath();
  switch (motif) {
    case 'heart':
      ctx.moveTo(0, 0.95);
      ctx.bezierCurveTo(-1.7, -0.1, -0.95, -1.25, 0, -0.45);
      ctx.bezierCurveTo(0.95, -1.25, 1.7, -0.1, 0, 0.95);
      break;
    case 'leaf':
      ctx.moveTo(0, 1);
      ctx.bezierCurveTo(-1.1, 0.2, -0.6, -0.8, 0, -1.1);
      ctx.bezierCurveTo(0.6, -0.8, 1.1, 0.2, 0, 1);
      break;
    case 'cloud':
      for (const [cx, cy, cr] of [[-0.7, 0.2, 0.5], [0, -0.2, 0.7], [0.75, 0.2, 0.5], [0, 0.35, 0.5]] as const) {
        ctx.moveTo(cx + cr, cy);
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      }
      break;
    case 'star':
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const far = i % 2 ? 0.5 : 1.1;
        ctx.lineTo(Math.cos(a) * far, Math.sin(a) * far);
      }
      break;
    case 'dot':
      ctx.arc(0, 0, 0.6, 0, Math.PI * 2);
      break;
    case 'bow':
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-0.7, -1.1, -1.5, -0.7, -1.2, 0);
      ctx.bezierCurveTo(-1.5, 0.7, -0.7, 1.1, 0, 0);
      ctx.bezierCurveTo(0.7, -1.1, 1.5, -0.7, 1.2, 0);
      ctx.bezierCurveTo(1.5, 0.7, 0.7, 1.1, 0, 0);
      break;
    case 'flake':
      // Six arms, each with a pair of twigs.
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const along = (d: number, side: number) => [Math.cos(a) * d - Math.sin(a) * side, Math.sin(a) * d + Math.cos(a) * side] as const;
        for (const [d0, s0, d1, s1] of [[0, 0, 1.1, 0], [0.55, 0, 0.85, 0.32], [0.55, 0, 0.85, -0.32]] as const) {
          ctx.moveTo(...along(d0, s0));
          ctx.lineTo(...along(d1, s1));
        }
      }
      ctx.lineWidth = 0.2;
      ctx.lineCap = 'round';
      ctx.strokeStyle = ctx.fillStyle;
      ctx.stroke();
      ctx.restore();
      return;
    case 'blossom':
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.moveTo(Math.cos(a) * 0.3, Math.sin(a) * 0.3);
        ctx.arc(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.42, 0, Math.PI * 2);
      }
  }
  ctx.fill();
  ctx.restore();
}

export function rug(colors: readonly string[], radius: number): Group {
  const group = new Group();
  const wool = paintTexture(64, (ctx) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = 'rgb(70 40 40 / 0.16)';
    ctx.lineWidth = 5;
    for (const x of [16, 48]) {
      for (const y of [0, 32, 64]) {
        ctx.beginPath();
        ctx.moveTo(x - 13, y - 14);
        ctx.lineTo(x, y + 2);
        ctx.lineTo(x + 13, y - 14);
        ctx.stroke();
      }
    }
  }, [radius * 26, radius * 26]);
  [1, 0.94, 0.8, 0.48].forEach((share, i) => {
    const ring = new Mesh(new CircleGeometry(radius * share, 64), new MeshStandardMaterial({ color: colors[i + 1]!, map: wool, roughness: 1 }));
    const uv = ring.geometry.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) - 0.5) * share, (uv.getY(k) - 0.5) * share);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.021 + i * 0.002;
    ring.receiveShadow = true;
    group.add(ring);
  });
  const edge = new Mesh(new CylinderGeometry(radius, radius + 0.02, 0.02, 64), matte(colors[0]!, 1));
  edge.position.y = 0.01;
  group.add(edge);
  return group;
}

/** A rectangular straw mat with a cloth border, in place of a round rug. */
export function mat(colors: readonly string[], radius: number): Group {
  const group = new Group();
  const [width, depth] = [radius * 2.1, radius * 1.5];
  const straw = paintTexture(128, (ctx) => {
    ctx.fillStyle = colors[1]!;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgb(90 80 30 / 0.18)';
    ctx.lineWidth = 2;
    for (let x = 2; x < 128; x += 5) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 128);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgb(90 80 30 / 0.1)';
    ctx.fillRect(62, 0, 4, 128);
  }, [width * 3, depth * 3]);
  const top = new Mesh(new PlaneGeometry(width - 0.08, depth - 0.08), new MeshStandardMaterial({ map: straw, roughness: 1 }));
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.023;
  top.receiveShadow = true;
  const border = new Mesh(new BoxGeometry(width, 0.02, depth), matte(colors[0]!, 1));
  border.position.y = 0.01;
  border.receiveShadow = true;
  group.add(border, top);
  return group;
}

const shade = (map: DataTexture, opacity: number) => new MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false });

const soft = paintTexture(128, (ctx) => {
  const pixels = ctx.createImageData(128, 128);
  const fall = (i: number) => {
    const t = Math.min(1, Math.max(0, (1 - Math.abs(i - 63.5) / 63.5) / 0.42));
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) pixels.data.set([66, 30, 28, 255 * fall(x) * fall(y)], (y * 128 + x) * 4);
  }
  ctx.putImageData(pixels, 0, 0);
});

/** The dark gap under a piece of furniture, which makes it stand on the floor. `box` is the piece before it is placed. */
export function contact({ min, max }: Box3, height = 0.032): Mesh {
  const grow = Math.min(0.13, (max.x - min.x) * 0.22);
  const mesh = new Mesh(new PlaneGeometry(max.x - min.x + grow * 2, max.z - min.z + grow * 2), shade(soft, 0.42));
  mesh.name = 'contact';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set((min.x + max.x) / 2, height, (min.z + max.z) / 2);
  return mesh;
}

export const CEILING_Y = 3.98;

/** Less light reaches the floor by the wall, and the wall near the ceiling. */
export function corners(): Group {
  const group = new Group();
  const fade = paintTexture(64, (ctx) => {
    const ramp = ctx.createLinearGradient(0, 0, 0, 64);
    ramp.addColorStop(0, 'rgb(84 40 44 / 1)');
    ramp.addColorStop(0.4, 'rgb(84 40 44 / 0.35)');
    ramp.addColorStop(1, 'rgb(84 40 44 / 0)');
    ctx.fillStyle = ramp;
    ctx.fillRect(0, 0, 64, 64);
  });
  const low = new Mesh(new PlaneGeometry(PITCH, 0.9), shade(fade, 0.3));
  low.rotation.set(-Math.PI / 2, 0, Math.PI);
  low.position.set(0, 0.012, WALL_Z + 0.45);
  const high = new Mesh(new PlaneGeometry(PITCH, 2.2), shade(fade, 0.26));
  high.rotation.z = Math.PI;
  high.position.set(0, 2.9, WALL_Z + 0.006);
  // Seen only when the camera shows the whole wall.
  const paint = new MeshStandardMaterial({ color: '#fff6ea', roughness: 1, emissive: '#fff0e2', emissiveIntensity: 0.4 });
  const ceiling = new Mesh(new PlaneGeometry(PITCH, 3), paint);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, CEILING_Y, WALL_Z + 1.5);
  const moulding = new Mesh(new BoxGeometry(PITCH, 0.13, 0.1), paint);
  moulding.position.set(0, CEILING_Y - 0.065, WALL_Z + 0.05);
  group.add(low, high, ceiling, moulding);
  return group;
}

export const glowing = (color: string) => new MeshBasicMaterial({ map: halo(), color, transparent: true, blending: AdditiveBlending, depthWrite: false });

/** A warm pool of lamp light on the wall and the floor of one room. */
export function lamplight(wall: MeshBasicMaterial | null, ground: MeshBasicMaterial): Group {
  const group = new Group();
  if (wall) {
    const high = new Mesh(new PlaneGeometry(PITCH, 3), wall);
    high.position.set(0.1, 2.1, WALL_Z + 0.008);
    group.add(high);
  }
  const low = new Mesh(new PlaneGeometry(PITCH, 2.6), ground);
  low.rotation.x = -Math.PI / 2;
  low.position.set(0, 0.036, -0.1);
  group.add(low);
  return group;
}

const halo = () => paintTexture(128, (ctx) => {
  const ring = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, power] of [[0, 1], [0.35, 0.66], [0.7, 0.2], [1, 0]] as const) ring.addColorStop(at, `rgb(255 255 255 / ${power})`);
  ctx.fillStyle = ring;
  ctx.fillRect(0, 0, 128, 128);
});
