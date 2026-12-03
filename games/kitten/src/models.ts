import {
  CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, LatheGeometry, MeshStandardMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { matte, part } from './furniture.ts';
import type { ThingId } from './sim/things.ts';
import { paintTexture } from './textures.ts';

const lathe = (points: [number, number][], segments = 40) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments);

/** Every thing is centred on its middle, so it can hang from the mouth, roll and lie on the floor. */
const BUILD: Record<ThingId, () => Group> = { sock, duck, hat, bell, key, ball, mug };

export function buildThing(id: ThingId): Group {
  return BUILD[id]();
}

function ball(): Group {
  const group = new Group();
  const wool = paintTexture(128, (ctx) => {
    ctx.fillStyle = '#7fc4e8';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#fff6ea';
    ctx.fillRect(0, 50, 128, 26);
    ctx.fillStyle = '#ff8473';
    ctx.fillRect(0, 58, 128, 10);
  });
  part(group, new SphereGeometry(0.085, 32, 24), new MeshStandardMaterial({ map: wool, roughness: 0.5 }));
  return wrap(group);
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

/** An outer group, so the game can turn and squash the thing without touching how it was built. */
function wrap(inner: Group): Group {
  return new Group().add(inner);
}
