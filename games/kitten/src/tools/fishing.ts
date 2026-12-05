import { haptics } from '@appslab/core';
import { Group, Object3D, Plane, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { discard } from '../discard.ts';
import { tx } from '../locales/index.ts';
import { type Drop, type Falling, FishRain, WIDTH } from '../sim/fish-rain.ts';
import type { Pointer } from '../stage.ts';
import type { Shot, Tool, World } from './tool.ts';

const DEPTH = 0.36;
const AIR = new Plane(new Vector3(0, 0, 1), -DEPTH);
const MODELS: Record<Falling, { file: string; size: number }> = { fish: { file: 'fish', size: 0.72 }, gold: { file: 'goldfish', size: 0.85 }, cucumber: { file: 'cucumber', size: 0.9 } };

/** Fish fall from above, and the kitten runs where the finger is. */
export class Fishing implements Tool {
  readonly guide = 'fish';
  hint = tx.hints.fish;
  done = false;
  readonly seat = { x: 0, z: 0.12 };
  readonly shot: Shot;
  readonly rain: FishRain;
  readonly gaze = new Vector3();
  private readonly world: World;
  private readonly group = new Group();
  private readonly moulds = new Map<Falling, Object3D>();
  private readonly shown = new Map<number, Object3D>();
  private stunned = 0;

  constructor(world: World) {
    this.world = world;
    this.rain = new FishRain(world.stage.rng);
    this.shot = { x: world.mind.base, y: 1.02, z: 0, width: 2.4, tilt: 0.1 };
    world.stage.scene.add(this.group);
    const loader = new GLTFLoader();
    for (const [kind, { file, size }] of Object.entries(MODELS) as [Falling, { file: string; size: number }][]) {
      void loader.loadAsync(`models/home/${file}.glb`).then(({ scene }) => {
        scene.traverse((o) => (o.castShadow = true));
        // It turns around its middle.
        scene.position.y = -0.09;
        const mould = new Group().add(scene);
        mould.scale.setScalar(size);
        this.moulds.set(kind, mould);
      });
    }
    this.gaze.set(world.mind.base, 1.5, DEPTH);
  }

  point(kind: 'down' | 'move' | 'up', { ndc }: Pointer): void {
    const { raycaster, camera } = this.world.stage;
    const { mind } = this.world;
    raycaster.setFromCamera(ndc, camera);
    if (kind === 'up' || !mind.attend || !raycaster.ray.intersectPlane(AIR, spot)) return;
    mind.attend.x = mind.base + Math.min(WIDTH, Math.max(-WIDTH, spot.x - mind.base));
  }

  update(dt: number): null {
    const { mind, kitten } = this.world;
    mind.dashing = true;
    // Nothing falls before all of it can be seen.
    if (this.moulds.size < 3) return null;
    this.stunned -= dt;
    const mouth = kitten.mouth.getWorldPosition(spot).x * 0.5 + mind.pos.x * 0.5;
    for (const drop of this.rain.update(dt, this.stunned > 0 ? 99 : mouth - mind.base)) this.got(drop);
    this.draw(dt);
    const lowest = this.rain.drops.find((d) => d.y > 0.6 && d.kind !== 'cucumber');
    if (lowest) this.gaze.set(mind.base + lowest.x, lowest.y, DEPTH);
    if (this.rain.time > 3.5) this.hint = tx.fishing(this.rain.score, Math.ceil(this.rain.left));
    this.done = this.rain.over;
    return null;
  }

  stop(): void {
    this.world.mind.dashing = false;
    discard(this.group);
    for (const mould of this.moulds.values()) discard(mould);
  }

  private got({ kind, x, y }: Drop): void {
    const { kitten, voice, puffs, hearts, mind } = this.world;
    spot.set(mind.base + x, y, DEPTH);
    if (kind === 'cucumber') {
      this.stunned = 0.7;
      kitten.boop();
      haptics.hit();
      kitten.bounce(-1.4);
      voice.meow();
      puffs.spawn(spot, { color: '#8fcf7a', count: 14, size: 0.02, lasts: 0.6, speed: 0.9, up: 0.9 });
      return;
    }
    kitten.munch();
    kitten.bounce(0.7);
    if (kind === 'gold') {
      voice.jingle();
      haptics.success();
      hearts.spawn(kitten.headPoint());
    } else {
      voice.pop();
      haptics.tap();
    }
    puffs.spawn(spot, { color: kind === 'gold' ? '#ffd45e' : '#bfe8f7', count: kind === 'gold' ? 18 : 9, size: 0.017, lasts: 0.6, speed: 0.8, up: 0.9 });
  }

  private draw(dt: number): void {
    const { drops } = this.rain;
    for (const [id, model] of this.shown) {
      if (drops.some((d) => d.id === id)) continue;
      model.removeFromParent();
      this.shown.delete(id);
    }
    for (const drop of drops) {
      let model = this.shown.get(drop.id);
      if (!model) {
        model = this.moulds.get(drop.kind)!.clone();
        model.rotation.set(0, (drop.id % 2) * Math.PI, 0.5);
        this.shown.set(drop.id, model);
        this.group.add(model);
      }
      model.position.set(this.world.mind.base + drop.x, drop.y, DEPTH);
      model.rotation.z += dt * (drop.id % 2 ? 1.6 : -1.6);
    }
  }
}

const spot = new Vector3();
