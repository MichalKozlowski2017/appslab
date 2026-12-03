import type { Rng } from '@appslab/core';
import {
  CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshStandardMaterial, type BufferGeometry, type Material, PlaneGeometry, SphereGeometry,
  TorusGeometry, Vector2, Vector3,
} from 'three';
import { paintTexture } from './textures.ts';

export const matte = (color: string, roughness = 0.8) => new MeshStandardMaterial({ color, roughness });

export function part(group: Group, geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

/** Flat cylinder with soft edges, standing on y = 0. */
export function pad(radius: number, height: number, soft = height / 2): LatheGeometry {
  const points = [new Vector2(0, 0)];
  for (let i = 0; i <= 8; i++) points.push(new Vector2(radius - soft + Math.sin((i / 8) * Math.PI * 0.5) * soft, soft - Math.cos((i / 8) * Math.PI * 0.5) * soft));
  for (let i = 0; i <= 8; i++) points.push(new Vector2(radius - soft + Math.cos((i / 8) * Math.PI * 0.5) * soft, height - soft + Math.sin((i / 8) * Math.PI * 0.5) * soft));
  points.push(new Vector2(0, height));
  return new LatheGeometry(points, 56);
}

export function bed(): Group {
  const group = new Group();
  part(group, pad(0.43, 0.14, 0.06), matte('#ffb59f'));
  const rim = part(group, new TorusGeometry(0.33, 0.115, 20, 56), matte('#fff3e2', 1), 0, 0.15);
  rim.rotation.x = Math.PI / 2;
  const cushion = part(group, new SphereGeometry(0.27, 32, 20), matte('#ff8f80', 1), 0, 0.13);
  cushion.scale.y = 0.3;
  return group;
}

export function scratcher(): Group {
  const group = new Group();
  const rope = paintTexture(64, (ctx) => {
    const shade = ctx.createLinearGradient(0, 0, 0, 64);
    shade.addColorStop(0, '#d9b98c');
    shade.addColorStop(0.5, '#f7e3c1');
    shade.addColorStop(1, '#d9b98c');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 64, 64);
  }, [1, 26]);
  part(group, pad(0.29, 0.1, 0.045), matte('#9fcf9d'));
  part(group, new CylinderGeometry(0.095, 0.095, 1.12, 32), new MeshStandardMaterial({ map: rope, roughness: 1 }), 0, 0.64);
  part(group, pad(0.29, 0.13, 0.06), matte('#ff9f8d', 1), 0, 1.18);
  const pompom = new Group();
  pompom.position.set(-0.2, 1.2, 0.1);
  part(pompom, new CylinderGeometry(0.004, 0.004, 0.26, 6), matte('#fff3e2'), 0, -0.13);
  part(pompom, new SphereGeometry(0.06, 24, 18), matte('#ffc85c', 1), 0, -0.3);
  group.add(pompom);
  return group;
}

export function plant(rng: Rng): Group {
  const group = new Group();
  const profile = [[0, 0], [0.15, 0], [0.2, 0.05], [0.235, 0.17], [0.215, 0.3], [0.225, 0.33], [0.195, 0.33], [0.19, 0.28], [0, 0.28]];
  part(group, new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 48), new MeshStandardMaterial({ color: '#ffb08f', roughness: 0.6, side: DoubleSide }));
  part(group, new CylinderGeometry(0.19, 0.19, 0.02, 32), matte('#8a5a3c', 1), 0, 0.28);
  const greens = ['#7fbf7f', '#93cc88', '#6fb07a'].map((color) => new MeshStandardMaterial({ color, roughness: 0.6, side: DoubleSide }));
  const leaves = 13;
  for (let i = 0; i < leaves; i++) {
    const inner = i / leaves;
    const leaf = part(group, leafGeometry(0.62 + inner * 0.38, 0.5 - inner * 0.34), greens[i % greens.length]!, 0, 0.27);
    leaf.rotation.y = i * 2.4 + rng.range(-0.2, 0.2);
  }
  return group;
}

/** Long leaf that rises from the pot and bends outwards. */
function leafGeometry(length: number, bend: number): PlaneGeometry {
  const geometry = new PlaneGeometry(1, 1, 8, 18);
  const at = geometry.getAttribute('position');
  const v = new Vector3();
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i);
    const along = v.y + 0.5;
    const side = v.x * 2;
    const width = 0.012 + 0.1 * Math.sin(Math.min(1, Math.max(0, (along - 0.22) / 0.78)) ** 0.8 * Math.PI);
    const angle = along * (0.35 + bend * 2.6);
    at.setXYZ(i, side * width, Math.sin(Math.PI / 2 - angle * 0.55) * along * length - Math.abs(side) * -0.022 * Math.sin(along * Math.PI), Math.sin(angle * 0.55) * along * length);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Low table with rounded top, standing on y = 0. */
export function table(width: number, depth: number, top: number): Group {
  const group = new Group();
  const wood = matte('#f2cfa0', 0.55);
  const board = part(group, pad(0.5, 0.055, 0.025), wood, 0, top - 0.055);
  board.scale.set(width, 1, depth);
  const cloth = part(group, pad(0.5, 0.008, 0.003), matte('#fff3e2', 1), 0, top - 0.004);
  cloth.scale.set(width * 0.72, 1, depth * 0.72);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    part(group, new CylinderGeometry(0.03, 0.022, top - 0.05, 16), wood, x * width * 0.29, (top - 0.05) / 2, z * depth * 0.29);
  }
  return group;
}
