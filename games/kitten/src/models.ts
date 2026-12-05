import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  type BufferGeometry, type Material, type Mesh, BoxGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, MeshStandardMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { matte, part } from './furniture.ts';
import type { ThingId } from './sim/things.ts';
import { paintTexture } from './textures.ts';

const lathe = (points: [number, number][], segments = 40) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments);

/** Every thing is centred on its middle, so it can hang from the mouth, roll and lie on the floor. */
const BUILD: Record<ThingId, () => Group> = { sock, duck, hat, bell, key, yarn, glasses, mitten, shell, teddy, pinecone, spoon, mug, globe };

export function buildThing(id: ThingId): Group {
  return fuse(BUILD[id]());
}

/** One mesh for each material: a phone draws a dozen of these things at once. */
export function fuse(model: Group): Group {
  model.updateMatrixWorld(true);
  const parts = new Map<Material, BufferGeometry[]>();
  model.traverse((o) => {
    const { geometry, material } = o as Mesh<BufferGeometry, Material>;
    if (!geometry) return;
    parts.set(material, [...(parts.get(material) ?? []), geometry.clone().applyMatrix4(o.matrixWorld)]);
  });
  const group = new Group();
  for (const [material, shapes] of parts) part(group, mergeGeometries(shapes), material);
  return group;
}

/** The big rubber ball. */
export function buildBall(r: number): Group {
  const group = new Group();
  const stripes = paintTexture(128, (ctx) => ['#ffd35c', '#fffaf0', '#4fb39f'].forEach((color, i) => {
    ctx.fillStyle = color;
    for (const x of [0, 64]) ctx.fillRect(x + i * 21.4, 0, 22, 128);
  }));
  part(group, new SphereGeometry(r, 32, 24), new MeshStandardMaterial({ map: stripes, roughness: 0.35 }));
  return group;
}

function sock(): Group {
  const group = new Group();
  const stripes = paintTexture(128, (ctx) => {
    ctx.fillStyle = '#fff3e2';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#4fa69b';
    for (let x = 20; x < 110; x += 22) ctx.fillRect(x, 0, 11, 128);
  });
  const path = new CatmullRomCurve3([new Vector3(0, 0.15, 0), new Vector3(0, 0.05, 0), new Vector3(0.012, -0.035, 0), new Vector3(0.06, -0.075, 0), new Vector3(0.125, -0.082, 0)]);
  const tube = new TubeGeometry(path, 40, 0.048, 20);
  const wool = new MeshStandardMaterial({ map: stripes, roughness: 1 });
  part(group, tube, wool);
  const coral = matte('#ff8f80', 1);
  part(group, new SphereGeometry(0.05, 20, 16), coral, 0.125, -0.082);
  part(group, new SphereGeometry(0.05, 20, 16), coral, 0.004, -0.06);
  part(group, new CylinderGeometry(0.056, 0.054, 0.05, 28), coral, 0, 0.14);
  part(group, new CylinderGeometry(0.043, 0.043, 0.002, 24), matte('#a5483d', 1), 0, 0.166);
  group.scale.set(0.95, 0.95, 0.68);
  return wrap(group);
}

function duck(): Group {
  const group = new Group();
  const yellow = new MeshStandardMaterial({ color: '#ffcf3f', roughness: 0.32 });
  const body = part(group, new SphereGeometry(0.085, 32, 24), yellow, 0, -0.022);
  body.scale.set(0.92, 0.76, 1.18);
  const tail = part(group, new SphereGeometry(0.036, 20, 16), yellow, 0, 0.012, -0.092);
  tail.scale.set(0.8, 0.7, 1.2);
  tail.rotation.x = 0.7;
  part(group, new SphereGeometry(0.062, 32, 24), yellow, 0, 0.068, 0.038);
  for (const side of [-1, 1]) {
    const wing = part(group, new SphereGeometry(0.045, 20, 16), matte('#ffbd2b', 0.4), side * 0.07, -0.012, -0.008);
    wing.scale.set(0.4, 0.7, 1.15);
    part(group, new SphereGeometry(0.0115, 14, 12), matte('#2c1a16', 0.2), side * 0.03, 0.083, 0.088);
  }
  const beak = part(group, new SphereGeometry(0.028, 24, 16), matte('#ff7f3f', 0.4), 0, 0.058, 0.103);
  beak.scale.set(1.15, 0.42, 0.95);
  return wrap(group);
}

function hat(): Group {
  const group = new Group();
  const ribs = paintTexture(64, (ctx) => {
    ctx.fillStyle = '#ff8473';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#f06a5c';
    ctx.fillRect(0, 0, 20, 64);
  }, [26, 1]);
  const wool = new MeshStandardMaterial({ map: ribs, roughness: 1, side: DoubleSide });
  part(group, lathe([[0.125, -0.05], [0.128, 0], [0.112, 0.06], [0.075, 0.105], [0.03, 0.125], [0, 0.128]]), wool);
  const brim = part(group, new TorusGeometry(0.125, 0.027, 16, 44), matte('#fff3e2', 1), 0, -0.042);
  brim.rotation.x = Math.PI / 2;
  brim.scale.z = 1.35;
  part(group, new SphereGeometry(0.044, 20, 16), matte('#fff3e2', 1), 0, 0.15);
  return wrap(group);
}

function bell(): Group {
  const group = new Group();
  const gold = new MeshStandardMaterial({ color: '#ffc547', roughness: 0.25, metalness: 0.35 });
  part(group, new SphereGeometry(0.073, 36, 28), gold);
  const band = part(group, new TorusGeometry(0.073, 0.0085, 12, 48), matte('#e79a25', 0.4));
  band.rotation.x = Math.PI / 2;
  const dark = matte('#6d3f12', 0.8);
  // The slot of a sleigh bell, with a round hole at each end.
  for (let i = 0; i < 2; i++) {
    const slot = part(group, new TorusGeometry(0.0725, 0.005, 8, 24, Math.PI * 0.6), dark);
    slot.rotation.set(0, (i * Math.PI) / 2, Math.PI * 1.2);
  }
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    part(group, new SphereGeometry(0.0125, 12, 10), dark, Math.cos(angle) * 0.063, -0.028, Math.sin(angle) * 0.063);
  }
  const loop = part(group, new TorusGeometry(0.018, 0.006, 10, 24), gold, 0, 0.086);
  loop.rotation.y = 0.6;
  return wrap(group);
}

function key(): Group {
  const group = new Group();
  const brass = new MeshStandardMaterial({ color: '#f2b544', roughness: 0.28, metalness: 0.45 });
  part(group, new TorusGeometry(0.037, 0.0125, 14, 32), brass, 0, 0.058);
  part(group, new CylinderGeometry(0.0115, 0.0115, 0.13, 16), brass, 0, -0.042);
  for (const [y, w] of [[-0.094, 0.036], [-0.068, 0.027]] as const) {
    const tooth = part(group, new CylinderGeometry(0.0095, 0.0095, w, 12), brass, w / 2, y);
    tooth.rotation.z = Math.PI / 2;
  }
  const ring = part(group, new TorusGeometry(0.024, 0.0045, 10, 24), matte('#c9d2d6', 0.3), 0, 0.108);
  ring.rotation.y = 0.9;
  const tag = part(group, new CylinderGeometry(0.036, 0.036, 0.011, 28), matte('#4fa69b', 0.5), 0.028, 0.152, 0.008);
  tag.rotation.set(Math.PI / 2, 0, 0.3);
  const dot = part(group, new CylinderGeometry(0.022, 0.022, 0.013, 24), matte('#fff3e2', 0.6), 0.028, 0.152, 0.008);
  dot.rotation.copy(tag.rotation);
  group.scale.setScalar(1.25);
  return wrap(group);
}

/** Strands wound in three directions over a soft ball, and a loose end. */
function yarn(): Group {
  const group = new Group();
  const wool = matte('#b79ce0', 1);
  const light = matte('#cdb8ee', 1);
  part(group, new SphereGeometry(0.07, 28, 20), wool);
  for (let i = 0; i < 15; i++) {
    const off = ((i % 5) - 2) * 0.021;
    const strand = part(group, new TorusGeometry(Math.sqrt(0.0735 ** 2 - off * off), 0.0088, 8, 40), i % 2 ? wool : light);
    const turn = [[0.5, 0.3], [-0.6, 1.3], [1.5, 0.4]][Math.floor(i / 5)]!;
    strand.rotation.set(turn[0]!, turn[1]!, 0);
    strand.translateZ(off);
  }
  const end = new CatmullRomCurve3([new Vector3(0.05, -0.05, 0.02), new Vector3(0.1, -0.074, 0.03), new Vector3(0.13, -0.072, 0.075), new Vector3(0.17, -0.074, 0.06)]);
  part(group, new TubeGeometry(end, 24, 0.0085, 8), light);
  return wrap(group);
}

function glasses(): Group {
  const group = new Group();
  const frame = matte('#e2574a', 0.3);
  const lens = new MeshStandardMaterial({ color: '#cfeaf5', roughness: 0.1, transparent: true, opacity: 0.45 });
  for (const side of [-1, 1]) {
    part(group, new TorusGeometry(0.047, 0.0095, 12, 36), frame, side * 0.06);
    part(group, new CylinderGeometry(0.045, 0.045, 0.004, 30), lens, side * 0.06).rotation.x = Math.PI / 2;
    part(group, new CylinderGeometry(0.006, 0.006, 0.11, 10), frame, side * 0.108, 0.01, -0.055).rotation.x = Math.PI / 2;
  }
  part(group, new TorusGeometry(0.016, 0.0075, 10, 20, Math.PI), frame, 0, 0.004);
  return wrap(group);
}

function mitten(): Group {
  const group = new Group();
  const wool = matte('#5fa8d8', 1);
  const hand = part(group, new SphereGeometry(0.062, 28, 20), wool, 0, -0.03);
  hand.scale.set(0.95, 1.35, 0.6);
  const thumb = part(group, new SphereGeometry(0.028, 20, 14), wool, 0.062, -0.01);
  thumb.scale.set(0.85, 1.5, 0.95);
  thumb.rotation.z = -0.7;
  const cuff = part(group, new CylinderGeometry(0.058, 0.054, 0.05, 28), matte('#fff3e2', 1), 0, 0.066);
  cuff.scale.z = 0.66;
  for (const [x, y] of [[0, -0.02], [-0.022, 0.004], [0.022, 0.004], [0, -0.05]] as const) part(group, new SphereGeometry(0.009, 12, 8), matte('#ffffff', 0.9), x, y, 0.038);
  return wrap(group);
}

function shell(): Group {
  const group = new Group();
  const ribs = [matte('#ffc3b5', 0.4), matte('#ffe6da', 0.4)] as const;
  for (let i = -4; i <= 4; i++) {
    const rib = part(group, new SphereGeometry(0.02, 18, 14), ribs[Math.abs(i) % 2]!, Math.sin(i * 0.3) * 0.045, Math.cos(i * 0.3) * 0.045 - 0.04);
    rib.scale.set(0.82, 3 - Math.abs(i) * 0.1, 0.9);
    rib.rotation.z = -i * 0.3;
  }
  part(group, new SphereGeometry(0.022, 18, 12), ribs[0], 0, -0.056).scale.set(1.7, 0.7, 0.8);
  return wrap(group);
}

function teddy(): Group {
  const group = new Group();
  const fur = matte('#c98d58', 1);
  const pale = matte('#f3d3a8', 1);
  const dark = matte('#3a2118', 0.3);
  part(group, new SphereGeometry(0.055, 24, 18), fur, 0, -0.035).scale.y = 1.1;
  part(group, new SphereGeometry(0.037, 20, 14), pale, 0, -0.035, 0.026);
  part(group, new SphereGeometry(0.05, 24, 18), fur, 0, 0.05);
  part(group, new SphereGeometry(0.022, 18, 14), pale, 0, 0.04, 0.04);
  part(group, new SphereGeometry(0.007, 12, 8), dark, 0, 0.048, 0.061);
  for (const side of [-1, 1]) {
    part(group, new SphereGeometry(0.02, 16, 12), fur, side * 0.038, 0.09);
    part(group, new SphereGeometry(0.0065, 10, 8), dark, side * 0.019, 0.06, 0.045);
    part(group, new SphereGeometry(0.022, 16, 12), fur, side * 0.055, -0.015, 0.014).scale.set(0.9, 1.3, 0.9);
    part(group, new SphereGeometry(0.024, 16, 12), fur, side * 0.034, -0.085, 0.026);
  }
  part(group, new TorusGeometry(0.036, 0.009, 10, 24), matte('#e2574a', 0.8), 0, 0.01, 0.004).rotation.x = Math.PI / 2;
  return wrap(group);
}

function pinecone(): Group {
  const group = new Group();
  part(group, new SphereGeometry(0.05, 20, 14), matte('#7d5233', 1)).scale.y = 1.35;
  const scales = [matte('#a3714a', 0.9), matte('#b98556', 0.9)] as const;
  for (let i = 0; i < 46; i++) {
    const up = 1 - (2 * (i + 0.5)) / 46;
    const around = i * 2.4;
    const flat = Math.sqrt(1 - up * up);
    const scale = part(group, new SphereGeometry(0.0165, 10, 8), scales[i % 2]!, Math.cos(around) * flat * 0.05, up * 0.07, Math.sin(around) * flat * 0.05);
    scale.scale.set(1, 0.5, 1);
    scale.castShadow = false;
  }
  return wrap(group);
}

function spoon(): Group {
  const group = new Group();
  const silver = new MeshStandardMaterial({ color: '#dfe6ea', roughness: 0.22, metalness: 0.5 });
  part(group, new SphereGeometry(0.034, 28, 18), silver, 0, 0.085).scale.set(0.85, 1.2, 0.34);
  part(group, new SphereGeometry(0.028, 24, 16), matte('#b9c6cd', 0.3), 0, 0.086, 0.0075).scale.set(0.82, 1.2, 0.22);
  part(group, new CylinderGeometry(0.0062, 0.0075, 0.15, 12), silver, 0, -0.025);
  part(group, new SphereGeometry(0.014, 16, 12), matte('#ff8f80', 0.4), 0, -0.1);
  group.scale.setScalar(1.15);
  return wrap(group);
}

function mug(): Group {
  const group = new Group();
  const glaze = new MeshStandardMaterial({ color: '#fff7ec', roughness: 0.25, side: DoubleSide });
  part(group, lathe([[0, -0.08], [0.05, -0.08], [0.06, -0.07], [0.063, 0.075], [0.06, 0.08], [0.056, 0.075], [0.054, -0.062], [0, -0.066]]), glaze);
  const stripe = part(group, new CylinderGeometry(0.0632, 0.0628, 0.026, 40, 1, true), matte('#ff8f80', 0.35), 0, 0.02);
  stripe.castShadow = false;
  const handle = part(group, new TorusGeometry(0.034, 0.0105, 12, 28, Math.PI), glaze, 0.061, 0.004);
  handle.rotation.z = -Math.PI / 2;
  return wrap(group);
}

/** A snow globe with a little house: the glass is clear, the flakes stay inside. */
function globe(): Group {
  const group = new Group();
  part(group, lathe([[0, -0.075], [0.066, -0.075], [0.07, -0.05], [0.056, -0.035], [0, -0.035]]), matte('#e0a868', 0.6));
  part(group, new BoxGeometry(0.046, 0.03, 0.036), matte('#ff9f8d', 0.6), 0, -0.02);
  part(group, new ConeGeometry(0.036, 0.024, 4), matte('#c9473a', 0.5), 0, 0.007).rotation.y = Math.PI / 4;
  const snow = matte('#fbfdff', 0.8);
  part(group, new SphereGeometry(0.03, 16, 8), snow, 0, -0.035).scale.set(1, 0.3, 1);
  for (let i = 0; i < 9; i++) part(group, new SphereGeometry(0.0055, 6, 4), snow, Math.cos(i * 2.4) * 0.04, -0.02 + ((i * 7) % 9) * 0.008, Math.sin(i * 2.4) * 0.04);
  const glass = part(group, new SphereGeometry(0.066, 28, 18), new MeshStandardMaterial({ color: '#dceefa', emissive: '#cfe6f7', emissiveIntensity: 0.2, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.42, depthWrite: false }), 0, 0.0);
  glass.castShadow = false;
  // Big enough to see next to the kitten: about as big as the teddy.
  group.scale.setScalar(1.4);
  return wrap(group);
}

/** An outer group, so the game can turn and squash the thing without touching how it was built. */
function wrap(inner: Group): Group {
  return new Group().add(inner);
}
