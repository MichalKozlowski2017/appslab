import { haptics } from '@appslab/core';
import { Group, Plane, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { discard } from '../discard.ts';
import { tx } from '../locales/index.ts';
import { Cups } from '../sim/cups.ts';
import type { Pointer } from '../stage.ts';
import type { Shot, Tool, World } from './tool.ts';

const DEPTH = 0.42;
const FRONT = new Plane(new Vector3(0, 0, 1), -DEPTH - 0.1);
/** After this long the kitten gives the cup away with its eyes. */
const HELP_AFTER = 5;

/** Three cups, and a toy mouse under one of them. */
export class ShellGame implements Tool {
  readonly guide = 'cups';
  hint = tx.cups.show;
  done = false;
  readonly seat = { x: 0, z: -0.34 };
  readonly shot: Shot;
  readonly cups: Cups;
  readonly gaze = new Vector3();
  private readonly world: World;
  private readonly group = new Group();
  private models: Group[] = [];
  private phase: Cups['phase'] = 'show';
  /** Seconds in which the player is told to watch: the cups cannot be touched yet. */
  private patience = 0;

  constructor(world: World) {
    this.world = world;
    this.cups = new Cups(world.stage.rng);
    this.group.position.set(world.mind.base, 0.02, DEPTH);
    this.shot = { x: world.mind.base, y: 0.5, z: 0, width: 1.8, tilt: 0.3 };
    this.gaze.set(world.mind.base, 0.2, DEPTH);
    world.stage.scene.add(this.group);
    const loader = new GLTFLoader();
    void Promise.all(['cup', 'cup-mint', 'cup-honey', 'mouse'].map((file) => loader.loadAsync(`models/home/${file}.glb`))).then((all) => {
      this.models = all.map(({ scene }) => scene);
      for (const model of this.models) model.traverse((o) => (o.castShadow = o.receiveShadow = true));
      this.models[3]!.scale.setScalar(0.85);
      this.models[3]!.rotation.y = 0.5;
      this.group.add(...this.models);
      if (this.done) this.stop();
    });
  }

  point(kind: 'down' | 'move' | 'up', { ndc }: Pointer): void {
    const { raycaster, camera } = this.world.stage;
    const { cups } = this;
    raycaster.setFromCamera(ndc, camera);
    if (kind === 'down' && cups.phase === 'mix') this.patience = 1.5;
    if (kind !== 'down' || cups.phase !== 'pick' || !raycaster.ray.intersectPlane(FRONT, spot)) return;
    const x = spot.x - this.world.mind.base;
    const cup = [0, 1, 2].find((i) => Math.abs(cups.at(i).x - x) < 0.22);
    if (cup === undefined || spot.y > 0.5) return;
    const { voice, kitten, hearts } = this.world;
    if (cups.pick(cup)) {
      voice.jingle();
      haptics.success();
      hearts.spawn(kitten.headPoint());
      kitten.bounce(1);
    } else {
      voice.thud();
      haptics.hit();
      kitten.boop();
    }
  }

  update(dt: number): null {
    if (!this.models.length) return null;
    const { cups, models, world } = this;
    cups.update(dt);
    if (cups.phase !== this.phase) {
      this.phase = cups.phase;
      if (this.phase === 'mix') world.voice.swish();
    }
    for (let i = 0; i < 3; i++) {
      const { x, z, up } = cups.at(i);
      models[i]!.position.set(x, up * 0.17, z - up * 0.1);
      models[i]!.rotation.x = -up * 0.75;
    }
    const { x, z } = cups.at(cups.mouse);
    models[3]!.position.set(x, 0, z);
    // Under a cup there is nothing to see.
    models[3]!.visible = cups.at(cups.mouse).up > 0;
    const { phase, time, score } = cups;
    const knows = phase !== 'pick' || time > HELP_AFTER;
    this.gaze.set(world.mind.base + (knows ? x : 0), 0.15, knows ? DEPTH + z : 2);
    this.patience -= dt;
    const missed = phase === 'reveal' && cups.picked !== cups.mouse && cups.spare > 0;
    this.hint = missed ? tx.cups.missed : phase === 'reveal' || (phase === 'mix' && score > 0 && this.patience < 0) ? tx.round(score) : tx.cups[phase];
    this.done = cups.over;
    return null;
  }

  stop(): void {
    this.done = true;
    discard(this.group);
  }
}

const spot = new Vector3();
