import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three';
import { paintTexture } from '../textures.ts';

const ACROSS = 24;
const DOWN = 12;

/** A dotted kerchief that lies on the chest. Drawn in the resting pose of the model, hung on the chest bone. */
export function bandana(): Mesh<BufferGeometry, MeshStandardMaterial> {
  const positions: number[] = [];
  const uvs: number[] = [];
  const faces: number[] = [];
  for (let j = 0; j <= DOWN; j++) {
    for (let i = 0; i <= ACROSS; i++) {
      const v = j / DOWN;
      const u = (i / ACROSS) * 2 - 1;
      const angle = u * 1.25 * (1 - v) ** 0.85;
      const fold = Math.cos(u * 9) * 0.004 * (1 - v);
      const radius = 0.155 + 0.07 * Math.sin(v * 1.5) + fold;
      positions.push(Math.sin(angle) * radius, -0.128 - 0.15 * v, 0.182 + Math.cos(angle) * radius);
      uvs.push(0.5 + u * 0.5 * (1 - v), 1 - v);
    }
  }
  for (let j = 0; j < DOWN; j++) {
    for (let i = 0; i < ACROSS; i++) {
      const a = j * (ACROSS + 1) + i;
      const b = a + ACROSS + 1;
      faces.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const dots = paintTexture(256, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#fff';
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 9; col++) {
        ctx.beginPath();
        ctx.arc(col * 32 + (row % 2) * 16, row * 34 + 22, 6, 0, 7);
        ctx.fill();
      }
    }
  });
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ roughness: 0.9, side: DoubleSide, emissive: '#fff4e4', emissiveMap: dots, emissiveIntensity: 0.55 }));
  // Where the chest bone rests.
  mesh.position.set(0, 0.24, -0.1);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
