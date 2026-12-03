/** Lists built props as the game will load them: size, triangles, named parts.  node games/kitten/tools/home/check.ts */
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface Gltf {
  nodes: { name: string; mesh?: number; translation?: number[] }[];
  meshes: { primitives: { indices: number; attributes: Record<string, number> }[] }[];
  accessors: { count: number; min?: number[]; max?: number[] }[];
}

const dir = resolve(import.meta.dirname, '../../public/models/home');
let total = 0;
for (const file of readdirSync(dir).filter((f) => f.endsWith('.glb')).sort()) {
  const data = readFileSync(resolve(dir, file));
  const doc = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString()) as Gltf;
  const low = [9, 9, 9];
  const high = [-9, -9, -9];
  let triangles = 0;
  for (const node of doc.nodes) {
    if (node.mesh === undefined) continue;
    for (const part of doc.meshes[node.mesh]!.primitives) {
      triangles += doc.accessors[part.indices]!.count / 3;
      const { min, max } = doc.accessors[part.attributes.POSITION!]!;
      for (let i = 0; i < 3; i++) {
        const shift = node.translation?.[i] ?? 0;
        low[i] = Math.min(low[i]!, min![i]! + shift);
        high[i] = Math.max(high[i]!, max![i]! + shift);
      }
    }
  }
  total += data.length;
  const size = low.map((v, i) => (high[i]! - v).toFixed(2)).join(' x ');
  const parts = doc.nodes.slice(1).map((n) => n.name).filter((n) => n !== 'body').join(', ');
  console.log(`${file.slice(0, -4).padEnd(16)} ${size}  y ${low[1]!.toFixed(2)}  ${String(triangles).padStart(5)} tri  ${String(Math.round(data.length / 1024)).padStart(3)} kB  ${parts}`);
}
console.log(`total ${(total / 1024 / 1024).toFixed(2)} MB`);
