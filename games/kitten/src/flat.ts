import { damp, type Rng } from '@appslab/core';
import {
  AdditiveBlending, Box3, BoxGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, type Material, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, PMREMGenerator, type Ray, type Scene, SphereGeometry, SRGBColorSpace, TextureLoader,
  Vector3, type WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { discard } from './discard.ts';
import { matte, table } from './furniture.ts';
import { Gadgets } from './gadgets.ts';
import { DEFAULT_WALL, FURNITURE, type WallId, WALLS } from './sim/decor.ts';
import type { Life } from './sim/life.ts';
import { PITCH, type Placed, type PropId, PROPS, type RoomId, ROOMS, roomX, TABLE, WALL_Z } from './sim/home.ts';
import { skyAt, type View } from './sim/weather.ts';
import { paintTexture } from './textures.ts';

interface Style { board: string; groove: string; floor: 'planks' | 'checks' | 'tiles'; tint: [number, number]; rug: string[] }

const STYLES: Record<RoomId, Style> = {
  living: { board: '#fff5ea', groove: '#e8cdb4', floor: 'planks', tint: [29, 62], rug: ['#ea8577', '#f79d8e', '#fff6ea', '#ffc3b0', '#fff6ea'] },
  kitchen: { board: '#fff8ea', groove: '#d8d2bb', floor: 'checks', tint: [160, 34], rug: ['#e9b25c', '#ffd27a', '#fff6ea', '#ffe2a6', '#fff6ea'] },
  bath: { board: '#f5fcff', groove: '#bcd9e6', floor: 'tiles', tint: [200, 46], rug: ['#6fb7d1', '#8fcbe0', '#f4fbff', '#b5deed', '#f4fbff'] },
  bedroom: { board: '#fbf6ff', groove: '#cbbbe2', floor: 'planks', tint: [24, 44], rug: ['#9b86cc', '#b5a1e0', '#fbf6ff', '#cdbcec', '#fbf6ff'] },
};

/** Furniture the shop can change, and what is not there until it is bought. */
const SLOTS = [...new Set(Object.values(FURNITURE).map((f) => f.slot))] as PropId[];
const EXTRAS = ['lamp', 'aquarium', 'tunnel', 'cat-shelf', 'rug-cat'] as const;
type Extra = (typeof EXTRAS)[number];

/** Pieces that do not stand exactly like the one they replace. */
const FIT: Record<string, { turn?: number; scale?: number; x?: number; z?: number }> = {
  piano: { turn: -0.9, x: -0.04, z: -0.08 },
  'mushroom-house': { scale: 0.86, turn: 0.3, z: -0.06 },
};

interface Prop { placed: Placed; model: Object3D; box: Box3 }

/** Four rooms side by side, their furniture, and the light of the real time of day. */
export class Flat {
  private readonly props = new Map<PropId, Prop>();
  private readonly sun = new DirectionalLight('#fff0d6', 2.1);
  private readonly sky = new HemisphereLight('#fffaf3', '#ffd9bd', 1.35);
  private readonly garden = new MeshBasicMaterial({ toneMapped: false });
  private readonly patches: Object3D[] = [];
  private readonly gadgets: Gadgets;
  private readonly scene: Scene;
  private readonly rooms = new Map<RoomId, Group>();
  private readonly rugs = new Map<RoomId, Group>();
  private readonly papers = new Map<RoomId, { id: WallId; parts: Object3D }>();
  private readonly worn = new Map<PropId, string>();
  private readonly loader = new GLTFLoader();
  private readonly doors: { part: Object3D; way: number }[] = [];
  /** Wardrobe doors, 0 closed, 1 open. */
  ajar = 0;
  private lights = 1;
  private torn = false;

  static async build(scene: Scene, renderer: WebGLRenderer, rng: Rng): Promise<Flat> {
    const flat = new Flat(scene, renderer, rng);
    await Promise.all([flat.look(skyAt(new Date()).view), flat.furnish()]);
    return flat;
  }

  private constructor(scene: Scene, renderer: WebGLRenderer, rng: Rng) {
    this.scene = scene;
    this.gadgets = new Gadgets(scene);
    const pmrem = new PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    sun.shadow.radius = 5;
    sun.shadow.normalBias = 0.025;
    Object.assign(sun.shadow.camera, { left: -2.3, right: 2.3, top: 2.6, bottom: -2, near: 1, far: 11 });
    scene.add(this.sky, sun, sun.target);
    for (const room of ROOMS) {
      const group = new Group();
      const style = STYLES[room];
      group.position.x = roomX(room);
      const carpet = rug(style.rug, room === 'living' ? 1.28 : 1.02);
      this.rugs.set(room, carpet);
      group.add(floor(style, rng), panelling(style), carpet);
      this.rooms.set(room, group);
      this.paper(room, DEFAULT_WALL[room]);
      scene.add(group);
    }
    const end = partition(STYLES.bedroom, WALLS.lilac[1]);
    end.position.x = roomX('bedroom') + PITCH;
    scene.add(end);
    this.addWindow('living', -0.36, '#ff9f8d');
    this.addWindow('bedroom', 0.42, '#b9a4e6');
    this.place(table(TABLE.width, TABLE.depth, TABLE.top), 'living', TABLE.x, TABLE.z);
  }

  private place(item: Object3D, room: RoomId, x: number, z: number): void {
    item.position.set(roomX(room) + x, 0.02, z);
    this.scene.add(item);
  }

  private addWindow(room: RoomId, x: number, cloth: string): void {
    const view = windowView(this.garden, cloth);
    view.position.set(roomX(room) + x, 2.06, WALL_Z + 0.01);
    const patch = sunPatch();
    patch.position.x = roomX(room) + 0.1;
    this.patches.push(patch);
    this.scene.add(view, patch);
  }

  private async furnish(): Promise<void> {
    await Promise.all(PROPS.map((placed) => this.load(placed, placed.id)));
    for (const id of ['sofa-scratched', 'food-bag-torn', 'plant-dug', ...EXTRAS] as const) this.show(id, false);
  }

  private async load(placed: Placed, file: string): Promise<void> {
    const model = await this.loader.loadAsync(`models/home/${file}.glb`).then((gltf) => gltf.scene, () => standIn(placed));
    // Another piece was chosen while this one was loading.
    if ((this.worn.get(placed.id) ?? placed.id) !== file) return discard(model);
    const { turn = placed.turn, scale = 1, x = 0, z = 0 } = FIT[file] ?? {};
    model.position.set(roomX(placed.room) + placed.x + x, placed.y, placed.z + z);
    model.rotation.y = turn;
    model.scale.setScalar(scale);
    model.traverse((o) => {
      if ((o as Mesh).isMesh) o.castShadow = o.receiveShadow = true;
      if (o.name === 'door-left' || o.name === 'door-right') this.doors.push({ part: o, way: o.name === 'door-left' ? -1 : 1 });
    });
    const before = this.props.get(placed.id)?.model;
    if (before) {
      model.visible = before.visible;
      discard(before);
    }
    this.gadgets.add(placed.id, model);
    this.scene.add(model);
    model.updateMatrixWorld(true);
    this.props.set(placed.id, { placed, model, box: new Box3().setFromObject(model) });
  }

  /** Puts up what the player has chosen in the shop. */
  async dress(life: Life): Promise<void> {
    for (const room of ROOMS) this.paper(room, (life.decor[`wall-${room}`] as WallId | undefined) ?? DEFAULT_WALL[room]);
    await Promise.all(SLOTS.map((slot) => {
      const piece = life.decor[slot] ?? slot;
      const placed = this.props.get(slot)!.placed;
      if (EXTRAS.includes(slot as Extra)) this.show(slot, life.decor[slot] !== undefined);
      if (slot === 'rug-cat') this.rugs.get('bedroom')!.visible = life.decor[slot] === undefined;
      if ((this.worn.get(slot) ?? slot) === piece) return undefined;
      this.worn.set(slot, piece);
      return this.load(placed, piece);
    }));
    this.scratch(this.torn);
  }

  /** The torn sofa exists in one colour: others only lose their stuffing. */
  scratch(on: boolean): void {
    this.torn = on;
    const torn = on && (this.worn.get('sofa') ?? 'sofa') === 'sofa';
    this.show('sofa', !torn);
    this.show('sofa-scratched', torn);
  }

  private paper(room: RoomId, id: WallId): void {
    const before = this.papers.get(room);
    if (before?.id === id) return;
    if (before) discard(before.parts);
    const parts = new Group();
    const [base, stripe] = WALLS[id];
    parts.add(wall(base, stripe), partition(STYLES[room], stripe));
    this.rooms.get(room)!.add(parts);
    this.papers.set(room, { id, parts });
  }

  get(id: PropId): Object3D {
    return this.props.get(id)!.model;
  }

  /** Part of a model by name, when the model has it. */
  part(id: PropId, name: string): Object3D | undefined {
    return this.get(id).getObjectByName(name);
  }

  show(id: PropId, visible: boolean): void {
    this.get(id).visible = visible;
  }

  /** Something moves in there. */
  shake(id: PropId): void {
    if (this.shaken) this.shaken.model.rotation.z = 0;
    this.shaken = { model: this.get(id), time: 0 };
  }

  /** Furniture under the finger. */
  under(ray: Ray): PropId | null {
    let best: PropId | null = null;
    let nearest = Infinity;
    for (const [id, { model, box }] of this.props) {
      if (!model.visible || !ray.intersectBox(box, spot)) continue;
      const distance = spot.distanceTo(ray.origin);
      if (distance < nearest) [nearest, best] = [distance, id];
    }
    return best;
  }

  /** The sun shines where the player looks, so one small shadow map is enough. */
  update(dt: number, x: number): void {
    this.sun.position.set(x - 2.2, 4.6, 3.6);
    this.sun.target.position.set(x, 0, -0.3);
    if (this.shaken) {
      const { model } = this.shaken;
      this.shaken.time += dt;
      const left = 1 - this.shaken.time / 0.7;
      model.rotation.z = left > 0 ? Math.sin(this.shaken.time * 34) * 0.035 * left : 0;
      if (left <= 0) this.shaken = null;
    }
    this.open = damp(this.open, this.ajar, 6, dt);
    for (const { part, way } of this.doors) part.rotation.y = way * this.open * 1.7;
    this.dim = damp(this.dim, this.lights, 3, dt);
    if (Math.abs(this.dim - this.lights) > 0.002) this.shine();
    this.gadgets.update(dt, (1 - this.day) * (this.lights === 1 ? 1 : 0.25), x);
  }

  private open = 0;
  private shaken: { model: Object3D; time: number } | null = null;
  private dim = 1;
  private day = 1;
  private view: View | null = null;

  /** Lamps off: time to sleep. */
  set lit(on: boolean) {
    this.lights = on ? 1 : 0.28;
  }

  get lit(): boolean {
    return this.lights === 1;
  }

  get dark(): boolean {
    return this.day < 0.5;
  }

  setHour(now: Date): void {
    const { day, view } = skyAt(now);
    this.day = day;
    if (view !== this.view) void this.look(view);
    this.gadgets.setHour(now);
    this.shine();
  }

  /** The paw plays a note. */
  press(key: number): void {
    this.gadgets.press(key);
  }

  private async look(view: View): Promise<void> {
    if (this.view === view) return;
    this.view = view;
    const picture = await new TextureLoader().loadAsync(`art/${view}.webp`);
    picture.colorSpace = SRGBColorSpace;
    this.garden.map?.dispose();
    this.garden.map = picture;
    this.garden.needsUpdate = true;
  }

  private shine(): void {
    const { day, dim } = this;
    const mix = (night: string, light: string) => new Color(night).lerp(new Color(light), day);
    this.sun.color.copy(mix('#ffc27a', '#fff0d6')).lerp(new Color('#7f8fe0'), 1 - dim);
    this.sun.intensity = (1.35 + 0.75 * day) * dim;
    this.sky.color.copy(mix('#ffd6b0', '#fffaf3')).lerp(new Color('#8c9be8'), 1 - dim);
    this.sky.intensity = (0.95 + 0.4 * day) * (0.35 + 0.65 * dim);
    this.scene.environmentIntensity = (0.24 + 0.14 * day) * dim;
    for (const patch of this.patches) patch.visible = day > 0.5 && this.view === 'garden';
  }
}

/** Until a model is there, a rounded block of the same size. */
function standIn({ size: [w, h, d], room }: Placed): Object3D {
  const group = new Group();
  const block = new Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(w, h, d) * 0.22), matte(STYLES[room].rug[1]!));
  block.position.y = h / 2;
  group.add(block);
  return group;
}

function floor({ floor: kind, tint: [hue, sat] }: Style, rng: Rng): Mesh {
  const map = paintTexture(512, (ctx) => {
    const tiles = kind === 'planks' ? 6 : kind === 'checks' ? 4 : 8;
    const size = 512 / tiles;
    for (let row = 0; row < tiles; row++) {
      if (kind === 'planks') {
        ctx.fillStyle = `hsl(${rng.range(hue - 2, hue + 2)} ${sat}% ${rng.range(70, 74)}%)`;
        ctx.fillRect(0, row * size, 512, size);
        ctx.fillStyle = 'rgb(150 90 50 / 0.3)';
        ctx.fillRect(0, row * size, 512, 3);
        ctx.fillRect(rng.range(0, 512), row * size, 3, size);
        continue;
      }
      for (let col = 0; col < tiles; col++) {
        const dark = (row + col) % 2 === 0;
        ctx.fillStyle = kind === 'checks' ? (dark ? `hsl(${hue} ${sat}% 76%)` : '#fff8ec') : `hsl(${hue} ${sat}% ${rng.range(86, 91)}%)`;
        ctx.fillRect(col * size, row * size, size, size);
        ctx.strokeStyle = 'rgb(110 130 130 / 0.22)';
        ctx.lineWidth = 3;
        ctx.strokeRect(col * size, row * size, size, size);
      }
    }
  }, [PITCH / 3, 2.4]);
  const mesh = new Mesh(new PlaneGeometry(PITCH, 7.2), new MeshStandardMaterial({ map, roughness: kind === 'planks' ? 0.6 : 0.42 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = WALL_Z + 3.6;
  mesh.receiveShadow = true;
  return mesh;
}

function wall(base: string, stripe: string): Mesh {
  const stripes = paintTexture(128, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = stripe;
    ctx.fillRect(0, 0, 64, 128);
  }, [6, 1]);
  const back = new Mesh(new PlaneGeometry(PITCH, 7), new MeshStandardMaterial({ map: stripes, roughness: 1 }));
  back.position.set(0, 3.5, WALL_Z);
  back.receiveShadow = true;
  return back;
}

function panelling(style: Style): Group {
  const group = new Group();
  const cream = matte(style.board, 0.6);
  for (const [h, d, y] of [[0.86, 0.03, 0.43], [0.06, 0.09, 0.88], [0.16, 0.06, 0.08]] as const) {
    const board = new Mesh(new BoxGeometry(PITCH, h, d), cream);
    board.position.set(0, y, d / 2);
    board.receiveShadow = true;
    group.add(board);
  }
  const groove = matte(style.groove, 1);
  for (let i = -6; i <= 6; i++) {
    const line = new Mesh(new BoxGeometry(0.014, 0.7, 0.004), groove);
    line.position.set(i * 0.26, 0.5, 0.032);
    group.add(line);
  }
  group.position.z = WALL_Z;
  return group;
}

/** A short wall at the left end of a room. The kitten walks past its front edge. */
function partition(style: Style, color: string): Group {
  const group = new Group();
  const depth = 0.95;
  const slab = new Mesh(new BoxGeometry(0.14, 7, depth), matte(color, 1));
  slab.position.set(-PITCH / 2, 3.5, WALL_Z + depth / 2);
  const post = new Mesh(new RoundedBoxGeometry(0.2, 7, 0.1, 3, 0.04), matte(style.board, 0.6));
  post.position.set(-PITCH / 2, 3.5, WALL_Z + depth);
  for (const part of [slab, post]) part.castShadow = part.receiveShadow = true;
  group.add(slab, post);
  return group;
}

function rug(colors: string[], radius: number): Group {
  const group = new Group();
  [1, 0.94, 0.8, 0.48].forEach((share, i) => {
    const ring = new Mesh(new CircleGeometry(radius * share, 64), matte(colors[i + 1]!, 1));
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
  group.position.set(0, 0.031, 0.1);
  group.rotation.y = 0.35;
  return group;
}

function windowView(glass: MeshBasicMaterial, color: string): Group {
  const group = new Group();
  group.add(new Mesh(new PlaneGeometry(1.3, 1.5), glass));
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
  const cloth = new MeshStandardMaterial({ color, roughness: 1, side: DoubleSide });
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

const spot = new Vector3();
