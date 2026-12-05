import { damp, type Rng } from '@appslab/core';
import {
  Box3, BoxGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, type Material, Mesh,
  MeshStandardMaterial, MirroredRepeatWrapping, Object3D, PlaneGeometry, PMREMGenerator, type Ray, type Scene, SphereGeometry, SRGBColorSpace, TextureLoader,
  Vector3, type WebGLRenderer,
  Raycaster,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { breathe, sway, swayAll } from './breeze.ts';
import { discard } from './discard.ts';
import { Dusk } from './dusk.ts';
import { matte, table } from './furniture.ts';
import { Precipitation } from './falling.ts';
import { CEILING, Gadgets } from './gadgets.ts';
import { Knocks } from './knocks.ts';
import { Shelf } from './shelf.ts';
import { awningLights, garland, railLights, type Twinkle } from './garland.ts';
import { DEFAULT_FLOOR, DEFAULT_RUG, DEFAULT_WALL, type FloorId, FLOORS, FURNITURE, MATS, type RugId, RUGS, type WallId, WALLS } from './sim/decor.ts';
import type { Life } from './sim/life.ts';
import { type InnerRoom, PITCH, type Placed, type PropId, PROPS, type RoomId, roomAt, ROOMS, roomX, TABLE, WALL_Z } from './sim/home.ts';
import { Scenery } from './scenery.ts';
import { seasonOf, skyAt, type View } from './sim/weather.ts';
import { Sunlight } from './sunlight.ts';
import { contact, corners, floor, glowing, lamplight, mat, rug, wall } from './surfaces.ts';

interface Style { board: string; groove: string }

const STYLES: Record<RoomId, Style> = {
  living: { board: '#fff5ea', groove: '#e8cdb4' },
  kitchen: { board: '#fff8ea', groove: '#d8d2bb' },
  bath: { board: '#f5fcff', groove: '#bcd9e6' },
  balcony: { board: '#fff8ea', groove: '#d8d2bb' },
  bedroom: { board: '#fbf6ff', groove: '#cbbbe2' },
};

/** Furniture the shop can change, and what is not there until it is bought. */
const SLOTS = [...new Set(Object.values(FURNITURE).map((f) => f.slot))] as PropId[];
const EXTRAS = ['lamp', 'aquarium', 'tunnel', 'cat-shelf', 'rug-cat', 'garland', 'feeder', 'window-seat', 'hammock', 'herb-rack', 'hanging-pot', 'moon-mobile'] as const;
type Extra = (typeof EXTRAS)[number];

/** Pieces that do not stand exactly like the one they replace. */
const FIT: Record<string, { turn?: number; scale?: number; x?: number; y?: number; z?: number; thin?: boolean }> = {
  'herb-rack': { scale: 0.86, x: -0.14 },
  piano: { turn: -0.9, x: -0.04, z: -0.08 },
  'mushroom-house': { scale: 0.78, turn: 0.3, z: -0.06, thin: true },
  // From the packs.
  fireplace: { turn: -0.7, x: 0.04 },
  pagoda: { scale: 0.8, turn: 0.3, z: -0.04, thin: true },
  bonsai: { y: -0.35, x: -0.06 },
};

/** Warm light turns blue tiles grey, so the bathroom has whiter lamps. */
const LAMPS: Record<RoomId, string> = { living: '#ffdfb4', kitchen: '#ffe6c6', bath: '#fff4ee', bedroom: '#ffe0c8', balcony: '#ffd9b0' };
const WINDOW_Y = 2.06;
const WINDOWS = [{ room: 'living', x: -0.36, cloth: '#ff9f8d' }, { room: 'bedroom', x: 0.42, cloth: '#b9a4e6' }] as const;

/** Further away than anything in the flat. */
const BEHIND = 1000;

interface Prop { placed: Placed; model: Object3D; box: Box3 }

/** The wide view behind the balcony. Its lower edge is hidden by the floor. */
const PANORAMA = { width: 9, height: 6.64, y: 1.72, z: WALL_Z - 1.7 };
const SCENERY = { width: 3.6, height: 4.05, bottom: -0.5 };
const LIGHTS = ['day', 'beams', 'gold'] as const;
/** Outer wall of the house. */
const PLASTER = '#ffe9d2';

/** It stands on the window sill, next to the place of the bird. */
const PAINTING = { x: 0.04, y: 1.455, lean: -0.1 };

/** Five rooms side by side, their furniture, and the light of the real time of day. */
export class Flat {
  private readonly props = new Map<PropId, Prop>();
  private readonly sun = new DirectionalLight('#fff0d6', 2.1);
  private readonly sky = new HemisphereLight('#fffaf3', '#ffd9bd', 1.35);
  private readonly garden = new Scenery();
  private readonly panorama = new Scenery();
  private readonly sunlight: Sunlight[] = [];
  private readonly weather: Precipitation[];
  /** Ceiling lamps, only in the evening. */
  private readonly glow = [glowing('#ffc27c'), glowing('#8a6340')] as const;
  private readonly dusk = new Dusk();
  private readonly gadgets: Gadgets;
  private readonly lamplets = new Map<string, Twinkle>();
  private pinned: Group | null = null;
  private hung: Group | null = null;
  private readonly scene: Scene;
  private readonly rng: Rng;
  private readonly knocks = new Knocks();
  shelf: Shelf | null = null;
  private readonly rooms = new Map<RoomId, Group>();
  private readonly covers = new Map<string, { id: string; parts: Object3D }>();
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
    this.rng = rng;
    this.gadgets = new Gadgets(scene);
    const surround = () => {
      const pmrem = new PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    };
    surround();
    // Three.js brings back everything but this after the phone took the graphics card away.
    renderer.domElement.addEventListener('webglcontextrestored', surround);
    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    sun.shadow.radius = 5;
    sun.shadow.normalBias = 0.025;
    Object.assign(sun.shadow.camera, { left: -2.3, right: 2.3, top: 2.6, bottom: -2, near: 1, far: 11 });
    scene.add(this.sky, sun, sun.target, this.dusk);
    for (const room of ROOMS) {
      const group = new Group();
      const style = STYLES[room];
      group.position.x = roomX(room);
      scene.add(group);
      this.rooms.set(room, group);
      if (room === 'balcony') {
        const ground = floor({ floor: 'deck', tint: [27, 48] }, rng);
        // The boards go on behind the wall at the end of the flat.
        const beyond = ground.clone();
        beyond.position.x = PITCH;
        group.add(ground, beyond, partition(style, PLASTER), lamplight(null, this.glow[1]));
        continue;
      }
      group.add(corners(), lamplight(...this.glow), panelling(style));
    }
    this.carpet({});
    const end = partition(STYLES.balcony, PLASTER);
    end.position.x = roomX('balcony') + PITCH;
    const { width, height, y, z } = PANORAMA;
    const garden = new Mesh(new PlaneGeometry(width, height), this.panorama);
    garden.position.set(roomX('balcony'), y, z);
    scene.add(end, garden);
    for (const { room, x, cloth } of WINDOWS) this.addWindow(room, x, cloth);
    this.weather = [
      new Precipitation(rng, WINDOWS.map(({ room, x }) => [roomX(room) + x, WINDOW_Y, WALL_Z + 0.02])),
      new Precipitation(rng, [[roomX('balcony'), 1.6, WALL_Z - 0.35]], { x: 2, y: 1.9, count: 190 }),
    ];
    scene.add(...this.weather.map((w) => w.points));
    this.place(table(TABLE.width, TABLE.depth, TABLE.top), 'living', TABLE.x, TABLE.z);
  }

  private place(item: Object3D, room: RoomId, x: number, z: number): void {
    item.position.set(roomX(room) + x, 0.02, z);
    this.scene.add(item);
  }

  private addWindow(room: RoomId, x: number, cloth: string): void {
    const view = windowView(this.garden, cloth);
    view.position.set(roomX(room) + x, WINDOW_Y, WALL_Z + 0.01);
    const light = new Sunlight(this.rng, x);
    light.group.position.x = roomX(room);
    this.sunlight.push(light);
    this.scene.add(view, light.group);
  }

  private async furnish(): Promise<void> {
    await Promise.all(PROPS.map((placed) => this.load(placed, placed.id)));
    for (const id of ['sofa-scratched', 'food-bag-torn', 'plant-dug', ...EXTRAS] as const) this.show(id, false);
  }

  private async load(placed: Placed, file: string): Promise<void> {
    const model = await this.loader.loadAsync(`models/home/${file}.glb`).then((gltf) => gltf.scene, () => standIn(placed));
    // Another piece was chosen while this one was loading.
    if ((this.worn.get(placed.id) ?? placed.id) !== file) return discard(model);
    const { turn = placed.turn, scale = 1, x = 0, y = 0, z = 0, thin = false } = FIT[file] ?? {};
    model.traverse((o) => {
      if ((o as Mesh).isMesh) {
        o.castShadow = !CEILING[placed.id] && file !== 'garland';
        o.receiveShadow = true;
      }
      if (o.name === 'door-left' || o.name === 'door-right') this.doors.push({ part: o, way: o.name === 'door-left' ? -1 : 1 });
    });
    if (placed.id === 'plant') swayAll(model, 'plant');
    if (placed.id === 'book-nook') this.shelf = new Shelf(model, this.rng);
    if (placed.id === 'hanging-pot') swayAll(model, 'vine');
    const box = new Box3().setFromObject(model);
    // Under the thin base of some pieces, and not at all under a rug.
    if (placed.y < 0.1 && box.max.y - box.min.y > 0.06) model.add(contact(box, thin ? 0.008 : undefined));
    model.position.set(roomX(placed.room) + placed.x + x, placed.y + y, placed.z + z);
    model.rotation.y = turn;
    model.scale.setScalar(scale);
    const before = this.props.get(placed.id)?.model;
    if (before) {
      model.visible = before.visible;
      if (this.pinned?.parent === before) model.add(this.pinned);
      discard(before);
    }
    const string = { garland, 'railing-winter': railLights, 'awning-lights': awningLights }[file];
    this.lamplets.delete(placed.id);
    if (string) this.lamplets.set(placed.id, string(model));
    else this.gadgets.add(placed.id, model);
    this.scene.add(model);
    model.updateMatrixWorld(true);
    // A finger on a plant means its pot.
    if (placed.id.startsWith('pot-')) box.max.y += 0.5;
    this.props.set(placed.id, { placed, model, box: box.applyMatrix4(model.matrixWorld) });
  }

  /** Puts up what the player has chosen in the shop. */
  async dress(life: Life): Promise<void> {
    this.carpet(life.decor);
    await Promise.all(SLOTS.map((slot) => {
      const piece = life.decor[slot] ?? slot;
      const placed = this.props.get(slot)!.placed;
      if (EXTRAS.includes(slot as Extra)) this.show(slot, life.decor[slot] !== undefined);
      // It takes the place of the mirror.
      if (slot === 'cat-shelf') this.show('mirror', life.decor[slot] === undefined);
      if (slot === 'rug-cat') this.covers.get('rug-bedroom')!.parts.visible = life.decor[slot] === undefined;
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

  /** Walls, floors and rugs. */
  private carpet(decor: Life['decor']): void {
    for (const room of Object.keys(DEFAULT_WALL) as InnerRoom[]) {
      this.cover(`wall-${room}`, decor, DEFAULT_WALL[room], (id) => new Group().add(wall(id), partition(STYLES[room], WALLS[id][1])));
      this.cover(`floor-${room}`, decor, DEFAULT_FLOOR[room], (id: FloorId) => {
        const [kind, ...tint] = FLOORS[id];
        return floor({ floor: kind, tint }, this.rng);
      });
    }
    for (const room of ROOMS) this.cover(`rug-${room}`, decor, DEFAULT_RUG[room], (id: RugId) => (MATS[id] ? mat : rug)(RUGS[id], room === 'living' ? 1.28 : 1.02));
  }

  private cover<Id extends string>(slot: string, decor: Life['decor'], standard: Id, make: (id: Id) => Object3D): void {
    const id = (decor[slot] as Id | undefined) ?? standard;
    const before = this.covers.get(slot);
    if (before?.id === id) return;
    if (before) discard(before.parts);
    const parts = make(id);
    this.rooms.get(slot.slice(slot.indexOf('-') + 1) as RoomId)!.add(parts);
    this.covers.set(slot, { id, parts });
  }

  /** The latest photo of the kitten hangs on the fridge. */
  async pin(src: string | null): Promise<void> {
    const texture = src && (await new TextureLoader().loadAsync(src));
    if (this.pinned) discard(this.pinned);
    this.pinned = null;
    if (!texture) return;
    texture.colorSpace = SRGBColorSpace;
    const card = new Mesh(new PlaneGeometry(0.28, 0.34), matte('#fffdf8', 0.6));
    const picture = new Mesh(new PlaneGeometry(0.24, 0.27), new MeshStandardMaterial({ map: texture, roughness: 0.6 }));
    picture.position.set(0, 0.02, 0.002);
    const magnet = new Mesh(new SphereGeometry(0.022, 16, 12), matte('#ff7d6b', 0.4));
    magnet.position.set(0, 0.15, 0.004);
    this.pinned = new Group();
    this.pinned.add(card, picture, magnet);
    this.pinned.position.set(0.1, 0.8, 0.312);
    this.pinned.rotation.z = -0.1;
    this.get('fridge').add(this.pinned);
  }

  /** The picture the player and the kitten painted, in the living room. */
  async hang(src: string | null): Promise<void> {
    const texture = src && (await new TextureLoader().loadAsync(src));
    if (this.hung) discard(this.hung);
    this.hung = null;
    if (!texture) return;
    texture.colorSpace = SRGBColorSpace;
    const frame = new Mesh(new BoxGeometry(0.43, 0.35, 0.04), matte('#f0b35c', 0.5));
    const picture = new Mesh(new PlaneGeometry(0.365, 0.28), new MeshStandardMaterial({ map: texture, roughness: 0.7 }));
    picture.position.z = 0.022;
    frame.castShadow = true;
    this.hung = new Group();
    this.hung.add(frame, picture);
    this.hung.position.set(PAINTING.x, PAINTING.y, WALL_Z + 0.13);
    this.hung.rotation.x = PAINTING.lean;
    this.rooms.get('living')!.add(this.hung);
  }

  get(id: PropId): Object3D {
    return this.props.get(id)!.model;
  }

  /** Part of a model by name, when the model has it. */
  part(id: PropId, name: string): Object3D | undefined {
    return this.get(id).getObjectByName(name);
  }

  /** Where the sofa begins behind this point of the picture. */
  sofaFront(x: number, y: number): number {
    probe.set(spot.set(x, y, 2), INWARDS);
    const [hit] = probe.intersectObjects([this.get('sofa'), this.get('sofa-scratched')].filter((s) => s.visible), true);
    return hit?.point.z ?? -1.1;
  }

  show(id: PropId, visible: boolean): void {
    this.get(id).visible = visible;
  }

  where(id: PropId): Readonly<Prop> {
    return this.props.get(id)!;
  }

  /** Drops into its place. */
  arrive(id: PropId): Readonly<Prop> {
    const prop = this.where(id);
    this.settling?.model.scale.setScalar(this.settling.scale);
    this.settling = { model: prop.model, scale: prop.model.scale.x, time: 0 };
    return prop;
  }

  /** Where a bird can land, if the room has a window or a railing and the weather is nice. */
  sill(room: RoomId): Vector3 | null {
    if (this.dark || this.weather[0]!.raining) return null;
    if (room === 'balcony') return new Vector3(roomX(room) + 0.54, 0.93, WALL_Z + 0.1);
    const x = WINDOWS.find((w) => w.room === room)?.x;
    return x === undefined ? null : new Vector3(roomX(room) + x, WINDOW_Y - 0.745, WALL_Z + 0.2);
  }

  /** Something moves in there, or runs into it. Below 0 it comes from the right. */
  shake(id: PropId, push = 1): void {
    const { model, placed } = this.where(id);
    this.knocks.hit(model, push, CEILING[id] ? placed.size[1] : 0);
  }

  /** The painting hangs crooked for a moment. False when there is none. */
  askew(push: number): boolean {
    if (this.hung) this.knocks.tilt(this.hung, push * 0.3);
    return this.hung !== null;
  }

  /** Furniture under the finger. */
  under(ray: Ray): PropId | null {
    let best: PropId | null = null;
    let nearest = Infinity;
    for (const [id, { model, box }] of this.props) {
      if (!model.visible || !ray.intersectBox(box, spot)) continue;
      // The railing is the wall of the balcony. In winter its box reaches over the things in front of it: they come first.
      const distance = id === 'railing' ? BEHIND : spot.distanceTo(ray.origin);
      if (distance < nearest) [nearest, best] = [distance, id];
    }
    return best;
  }

  /** The sun shines where the player looks, so one small shadow map is enough. */
  update(dt: number, x: number): void {
    this.sun.position.set(x - 2.2, 4.6, 3.6);
    this.sun.target.position.set(x, 0, -0.3);
    const seen = roomAt(x);
    if (seen !== this.seen) {
      this.seen = seen;
      this.shine();
    }
    this.knocks.update(dt);
    this.shelf?.update(dt);
    if (this.settling) {
      const { model, scale } = this.settling;
      const t = this.settling.time += dt;
      model.scale.setScalar(scale * (t < 1 ? 1 - Math.exp(-t * 6) * Math.cos(t * 15) * 0.7 : 1));
      if (t >= 1) this.settling = null;
    }
    for (const light of this.sunlight) light.update(dt);
    breathe(dt);
    this.garden.update(dt);
    this.panorama.update(dt);
    for (const w of this.weather) w.update(dt);
    this.open = damp(this.open, this.ajar, 6, dt);
    for (const { part, way } of this.doors) part.rotation.y = way * this.open * 1.7;
    this.dim = damp(this.dim, this.lights, 3, dt);
    const { goal, shown } = this;
    const moving = LIGHTS.filter((id) => Math.abs(goal[id] - shown[id]) > 0.002);
    for (const id of moving) shown[id] = damp(shown[id], goal[id], 3, dt);
    if (moving.length || Math.abs(this.dim - this.lights) > 0.002) this.shine();
    this.gadgets.update(dt, (1 - this.day) * (this.lights === 1 ? 1 : 0.25), x);
    // It stays on when the lamp goes out.
    for (const lights of this.lamplets.values()) lights.update(dt, 1 - this.day);
  }

  private open = 0;
  private settling: { model: Object3D; scale: number; time: number } | null = null;
  private seen: RoomId = 'living';
  private dim = 1;
  private day = 1;
  /** The light in the rooms follows the sky slowly. */
  private readonly goal = { day: 1, beams: 0, gold: 0 };
  private readonly shown = { day: -1, beams: 0, gold: 0 };
  private now = new Date();
  private conjured = false;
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

  /** A night sky at any hour. */
  set midnight(on: boolean) {
    if (on === this.conjured) return;
    this.conjured = on;
    this.setHour(this.now);
  }

  /** The bedside lamp lends its light to something that flies about. */
  set torch(at: Vector3 | null) {
    this.gadgets.torch = at;
  }

  setHour(now: Date): void {
    this.now = now;
    const { day, view, sunny, falling } = skyAt(this.conjured ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 30) : now);
    this.day = day;
    const beams = sunny && day > 0.4 ? 1 : 0;
    Object.assign(this.goal, { day, beams, gold: beams && view.endsWith('sunset') ? 1 : 0 });
    if (this.shown.day < 0) Object.assign(this.shown, this.goal);
    for (const w of this.weather) w.falling = falling;
    if (view !== this.view) void this.look(view);
    const season = seasonOf(now);
    this.rail(season === 'winter' || season === 'autumn' ? `railing-${season}` : 'railing');
    this.gadgets.setHour(now);
    this.shine();
  }

  /** Flowers, pumpkins or snow on the balcony. */
  private rail(piece: string): void {
    if ((this.worn.get('railing') ?? 'railing') === piece) return;
    this.worn.set('railing', piece);
    void this.load(PROPS.find((p) => p.id === 'railing')!, piece);
  }

  /** The paw plays a note. */
  press(key: number): void {
    this.gadgets.press(key);
  }

  private async look(view: View): Promise<void> {
    if (this.view === view) return;
    this.view = view;
    const load = async (glass: Scenery, name: string) => {
      const file = (picture: string) => new TextureLoader().loadAsync(`art/${picture}.webp`);
      const picture = await file(name + view).catch(() => file(`${name}garden`)).catch(() => null);
      if (!picture || this.view !== view) return;
      picture.colorSpace = SRGBColorSpace;
      if (glass === this.panorama) {
        // The whole picture fits between the awning and the floor. Beside it, it goes on as in a mirror.
        picture.wrapS = MirroredRepeatWrapping;
        picture.repeat.set(PANORAMA.width / SCENERY.width, PANORAMA.height / SCENERY.height);
        picture.offset.set((1 - picture.repeat.x) / 2, (PANORAMA.y - PANORAMA.height / 2 - SCENERY.bottom) / SCENERY.height);
      }
      glass.change(picture);
    };
    await Promise.all([load(this.garden, ''), load(this.panorama, 'balcony-')]);
  }

  private shine(): void {
    const { dim, shown: { day, beams, gold } } = this;
    const mix = (night: string, light: string) => new Color(night).lerp(new Color(light), day);
    this.sun.color.copy(mix(LAMPS[this.seen], '#fff0d6')).lerp(new Color('#7f8fe0'), 1 - dim);
    this.sun.intensity = (1.42 + 1.08 * day) * dim;
    this.sky.color.copy(mix('#ffe9da', '#fffaf3')).lerp(new Color('#8c9be8'), 1 - dim);
    this.sky.intensity = (0.86 + 0.19 * day) * (0.35 + 0.65 * dim);
    this.scene.environmentIntensity = (0.2 + 0.18 * day) * dim;
    for (const lamp of this.glow) lamp.visible = day < 0.99;
    this.glow[0].opacity = this.glow[1].opacity = (1 - day) * Math.max(0, dim - 0.28) * 0.6;
    this.dusk.strength = (1 - day) * Math.max(0, dim - 0.28) / 0.72;
    this.sun.color.lerp(new Color('#ff9a5c'), 0.7 * dim * gold);
    this.sky.color.lerp(new Color('#ffc9a0'), 0.7 * dim * gold);
    this.sky.intensity *= 1 - 0.18 * gold;
    this.scene.environmentIntensity *= 1 - 0.4 * gold;
    for (const light of this.sunlight) light.shine(beams, gold);
  }
}

/** Until a model is there, a rounded block of the same size. */
function standIn({ size: [w, h, d], room }: Placed): Object3D {
  const group = new Group();
  const block = new Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(w, h, d) * 0.22), matte(RUGS[DEFAULT_RUG[room]][1]));
  block.position.y = h / 2;
  group.add(block);
  return group;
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
  const foot = new Mesh(new RoundedBoxGeometry(0.25, 0.2, 0.15, 3, 0.04), post.material);
  foot.position.set(-PITCH / 2, 0.1, WALL_Z + depth);
  for (const part of [slab, post, foot]) part.castShadow = part.receiveShadow = true;
  group.add(slab, post, foot);
  return group;
}

function windowView(glass: Material, color: string): Group {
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
  sway(cloth, 'curtain');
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
const probe = new Raycaster();
const INWARDS = new Vector3(0, 0, -1);
