import { clamp, type Rng } from '@appslab/core';
import {
  AdditiveBlending, BoxGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, type Material,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, PlaneGeometry, PMREMGenerator, type Scene, SphereGeometry, SRGBColorSpace,
  TextureLoader, Vector3, type WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { bed, plant, scratcher, table } from './furniture.ts';
import { TABLE } from './sim/things.ts';
import { paintTexture } from './textures.ts';

const WALL_Z = -1.9;

const smoothstep = (x: number, from: number, to: number) => {
  const t = clamp((x - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

const matte = (color: string, roughness = 0.85) => new MeshStandardMaterial({ color, roughness });

export interface Room {
  /** Light of the real time of day. */
  setHour(now: Date): void;
}

export async function buildRoom(scene: Scene, renderer: WebGLRenderer, rng: Rng): Promise<Room> {
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.38;
  pmrem.dispose();
  const sky = new HemisphereLight('#fffaf3', '#ffd9bd', 1.35);
  scene.add(sky);
  const sun = new DirectionalLight('#fff0d6', 2.1);
  sun.position.set(-2.2, 4.4, 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.025;
  Object.assign(sun.shadow.camera, { left: -1.8, right: 1.8, top: 1.9, bottom: -1.7, near: 1, far: 10 });
  scene.add(sun);

  const patch = sunPatch();
  const garden = new MeshBasicMaterial({ toneMapped: false });
  scene.add(floor(rng), wall(), rug(), patch, await windowView(garden));
  furnish(scene, rng);
  return {
    setHour(now) {
      const hour = now.getHours() + now.getMinutes() / 60;
      const day = smoothstep(hour, 5.5, 7.5) * (1 - smoothstep(hour, 17, 20));
      const mix = (night: string, light: string) => new Color(night).lerp(new Color(light), day);
      garden.color.copy(mix('#3d4a86', '#ffffff'));
      sun.color.copy(mix('#ffc27a', '#fff0d6'));
      sun.intensity = 1.35 + 0.75 * day;
      sky.color.copy(mix('#ffd6b0', '#fffaf3'));
      sky.intensity = 0.95 + 0.4 * day;
      scene.environmentIntensity = 0.24 + 0.14 * day;
      patch.visible = day > 0.5;
    },
  };
}

function furnish(scene: Scene, rng: Rng): void {
  const place = (item: Object3D, x: number, y: number, z: number, turn = 0) => {
    item.position.set(x, y, z);
    item.rotation.y = turn;
    scene.add(item);
  };
  place(scratcher(), 1.0, 0, -1.56);
  place(plant(rng), -0.78, 0, -1.45);
  place(bed(), -0.82, 0.02, -0.72);
  place(table(TABLE.width, TABLE.depth, TABLE.top), TABLE.x, 0, TABLE.z);
}

function floor(rng: Rng): Mesh {
  const planks = paintTexture(512, (ctx) => {
    const rows = 6;
    const height = 512 / rows;
    for (let row = 0; row < rows; row++) {
      ctx.fillStyle = `hsl(${rng.range(27, 31)} 62% ${rng.range(70, 74)}%)`;
      ctx.fillRect(0, row * height, 512, height);
      ctx.fillStyle = 'rgb(150 90 50 / 0.3)';
      ctx.fillRect(0, row * height, 512, 3);
      ctx.fillRect(rng.range(0, 512), row * height, 3, height);
    }
  }, [3, 3]);
  const mesh = new Mesh(new PlaneGeometry(9, 9), new MeshStandardMaterial({ map: planks, roughness: 0.6 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = 1.5;
  mesh.receiveShadow = true;
  return mesh;
}

function wall(): Group {
  const group = new Group();
  const stripes = paintTexture(128, (ctx) => {
    ctx.fillStyle = '#ffdcc8';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#ffe5d4';
    ctx.fillRect(0, 0, 64, 128);
  }, [16, 1]);
  const back = new Mesh(new PlaneGeometry(9, 7), new MeshStandardMaterial({ map: stripes, roughness: 1 }));
  back.position.y = 3.5;
  back.receiveShadow = true;
  group.add(back);
  const cream = matte('#fff5ea', 0.6);
  const board = (w: number, h: number, d: number, x: number, y: number) => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), cream);
    mesh.position.set(x, y, d / 2);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  board(9, 0.86, 0.03, 0, 0.43);
  board(9, 0.06, 0.09, 0, 0.88);
  board(9, 0.16, 0.06, 0, 0.08);
  const groove = matte('#e8cdb4', 1);
  for (let i = -9; i <= 9; i++) {
    const line = new Mesh(new BoxGeometry(0.014, 0.7, 0.004), groove);
    line.position.set(i * 0.24, 0.5, 0.032);
    group.add(line);
  }
  group.position.z = WALL_Z;
  return group;
}

function rug(): Group {
  const group = new Group();
  const rings: [number, string][] = [[1.28, '#f79d8e'], [1.2, '#fff6ea'], [1.02, '#ffc3b0'], [0.62, '#fff6ea']];
  rings.forEach(([radius, color], i) => {
    const ring = new Mesh(new CircleGeometry(radius, 72), matte(color, 1));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.021 + i * 0.002;
    ring.receiveShadow = true;
    group.add(ring);
  });
  const edge = new Mesh(new CylinderGeometry(1.28, 1.3, 0.02, 72), matte('#ea8577', 1));
  edge.position.y = 0.01;
  group.add(edge);
  return group;
}

/** Light of the window lying on the floor. */
function sunPatch(): Group {
  const group = new Group();
  const glow = new MeshBasicMaterial({ color: '#ffcf8a', transparent: true, opacity: 0.11, blending: AdditiveBlending, depthWrite: false });
  for (const [x, z] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
    const pane = new Mesh(new PlaneGeometry(0.4, 0.52), glow);
    pane.rotation.x = -Math.PI / 2;
    pane.position.set(x * 0.45, 0, z * 0.58);
    group.add(pane);
  }
  group.position.set(0.1, 0.031, 0.1);
  group.rotation.y = 0.35;
  return group;
}

async function windowView(glass: MeshBasicMaterial): Promise<Group> {
  const group = new Group();
  const picture = await new TextureLoader().loadAsync('art/garden.webp');
  picture.colorSpace = SRGBColorSpace;
  glass.map = picture;
  const garden = new Mesh(new PlaneGeometry(1.3, 1.5), glass);
  group.add(garden);
  const frame = matte('#fffaf2', 0.5);
  for (const [w, h, x, y, d] of [
    [1.42, 0.09, 0, 0.77, 0.1], [1.62, 0.07, 0, -0.78, 0.24], [0.09, 1.56, -0.67, 0, 0.1], [0.09, 1.56, 0.67, 0, 0.1],
    [0.045, 1.5, 0, 0, 0.07], [1.3, 0.045, 0, 0.16, 0.07],
  ] as const) {
    const bar = new Mesh(new BoxGeometry(w, h, d), frame);
    bar.position.set(x, y, d / 2);
    bar.castShadow = true;
    group.add(bar);
  }
  const cloth = new MeshStandardMaterial({ color: '#ff9f8d', roughness: 1, side: DoubleSide });
  group.add(curtain(-1, cloth), curtain(1, cloth));
  const rod = new Mesh(new CylinderGeometry(0.018, 0.018, 2.1, 16), matte('#e3ad70', 0.5));
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, 0.98, 0.16);
  group.add(rod);
  for (const x of [-1.06, 1.06]) {
    const knob = new Mesh(new SphereGeometry(0.04, 20, 16), matte('#e3ad70', 0.5));
    knob.position.set(x, 0.98, 0.16);
    group.add(knob);
  }
  group.position.set(0, 2.0, WALL_Z + 0.01);
  return group;
}

/** Cloth gathered by a tie at two thirds of its height. */
function curtain(side: 1 | -1, cloth: Material): Group {
  const group = new Group();
  const geometry = new PlaneGeometry(1, 1.9, 48, 24);
  const at = geometry.getAttribute('position');
  const v = new Vector3();
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i);
    const u = v.x + 0.5;
    const down = 0.5 - v.y / 1.9;
    const width = 0.3 + 0.2 * Math.abs(down - 0.66) ** 0.8;
    v.x = side * (0.98 - u * width * (down < 0.66 ? 1.25 : 1));
    v.z = 0.13 + Math.sin(u * Math.PI * 9) * 0.03;
    at.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, cloth);
  mesh.receiveShadow = true;
  const tie = new Mesh(new CylinderGeometry(0.15, 0.15, 0.05, 32), matte('#ffd27a', 0.6));
  tie.scale.z = 0.4;
  tie.position.set(side * 0.815, -0.3, 0.13);
  group.add(mesh, tie);
  return group;
}
