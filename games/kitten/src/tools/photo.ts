import { haptics } from '@appslab/core';
import { tx } from '../locales/index.ts';
import type { ToySense } from '../sim/mind.ts';
import type { Shot, Tool, World } from './tool.ts';

/** The camera follows the kitten wherever it is. Petting makes it smile. */
export class Photographing implements Tool {
  readonly guide = 'photo';
  readonly hint = tx.hints.photo;
  readonly done = false;
  readonly shot: Shot = { x: 0, y: 0, z: 0, width: 1.4, tilt: 0.1 };
  private readonly world: World;
  private readonly taken: () => void;

  constructor(world: World, taken: () => void) {
    this.world = world;
    this.taken = taken;
    this.update();
  }

  update(): ToySense | null {
    const { pos } = this.world.mind;
    Object.assign(this.shot, { x: pos.x, y: pos.y + 0.46, z: pos.z });
    return null;
  }

  snap(): void {
    this.world.voice.shutter();
    haptics.heavy();
    this.taken();
  }

  stop(): void {}
}
