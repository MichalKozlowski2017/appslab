import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, type Texture } from 'three';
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
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ roughness: 0.9, side: DoubleSide, emissive: '#fff4e4', emissiveMap: pattern('dots'), emissiveIntensity: 0.55 }));
  // Where the chest bone rests.
  mesh.position.set(0, 0.24, -0.1);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export type Pattern = 'dots' | 'knit' | 'blossom' | 'shine';
const patterns = new Map<Pattern, Texture>();

/** What is printed on the kerchief, white on black: the white glows in the light colour. */
export function pattern(kind: Pattern): Texture {
  const known = patterns.get(kind);
  if (known) return known;
  const made = paintTexture(256, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = ctx.strokeStyle = '#fff';
    switch (kind) {
      case 'dots':
        for (let row = 0; row < 8; row++) {
          for (let col = 0; col < 9; col++) {
            ctx.beginPath();
            ctx.arc(col * 32 + (row % 2) * 16, row * 34 + 22, 6, 0, 7);
            ctx.fill();
          }
        }
        break;
      case 'knit':
        // Rows of stitches, a band of little reindeer-like crosses and a zigzag at the hem.
        ctx.globalAlpha = 0.35;
        for (let y = 0; y < 256; y += 10) for (let x = 0; x < 256; x += 12) ctx.fillRect(x + ((y / 10) % 2) * 6, y, 4, 6);
        ctx.globalAlpha = 1;
        for (let x = 8; x < 256; x += 32) {
          ctx.fillRect(x + 6, 96, 4, 20);
          ctx.fillRect(x, 104, 16, 4);
          ctx.fillRect(x + 2, 92, 3, 6);
          ctx.fillRect(x + 11, 92, 3, 6);
        }
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (let x = 0; x <= 256; x += 16) ctx.lineTo(x, x % 32 ? 214 : 230);
        ctx.stroke();
        break;
      case 'blossom':
        for (let row = 0; row < 5; row++) {
          for (let col = 0; col < 5; col++) {
            const cx = col * 52 + (row % 2) * 26 + 12;
            const cy = row * 52 + 26;
            for (let i = 0; i < 5; i++) {
              const a = (i / 5) * Math.PI * 2;
              ctx.beginPath();
              ctx.arc(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7, 6, 0, 7);
              ctx.fill();
            }
          }
        }
        break;
      case 'shine':
        ctx.globalAlpha = 0.5;
        for (let x = -256; x < 256; x += 48) {
          ctx.beginPath();
          ctx.moveTo(x, 256);
          ctx.lineTo(x + 18, 256);
          ctx.lineTo(x + 274, 0);
          ctx.lineTo(x + 256, 0);
          ctx.fill();
        }
    }
  });
  patterns.set(kind, made);
  return made;
}
