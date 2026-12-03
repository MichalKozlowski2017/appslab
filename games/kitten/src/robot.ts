import { angleDelta, damp } from '@appslab/core';
import type { Flat } from './flat.ts';
import { roomX } from './sim/home.ts';
import type { Resident } from './sim/resident.ts';

const DOCK = { x: 1.1, z: -0.45 };
const PACE = 0.55;

/** The vacuum cleaner in the bedroom starts as soon as somebody sits on it. */
export class Robot {
  private readonly flat: Flat;
  private way = 0;
  private x = DOCK.x;
  private z = DOCK.z;
  private heading = 0;

  constructor(flat: Flat) {
    this.flat = flat;
  }

  /** Moves, and takes the passenger along. */
  update(dt: number, mind: Resident): void {
    const riding = mind.station === 'robot';
    if (riding) this.way += dt * PACE;
    const loop = this.way;
    const goalX = riding ? 0.42 + Math.cos(loop) * 0.68 : DOCK.x;
    const goalZ = riding ? 0.02 + Math.sin(loop * 2) * 0.3 - 0.47 * Math.max(0, 1 - loop * 2) : DOCK.z;
    if (!riding) this.way = 0;
    const { x, z } = this;
    this.x = damp(x, goalX, riding ? 3 : 2, dt);
    this.z = damp(z, goalZ, riding ? 3 : 2, dt);
    const dx = this.x - x;
    const dz = this.z - z;
    if (Math.hypot(dx, dz) > dt * 0.02) this.heading += angleDelta(this.heading, Math.atan2(dx, dz)) * (1 - Math.exp(-5 * dt));
    const model = this.flat.get('robot');
    model.position.x = roomX('bedroom') + this.x;
    model.position.z = this.z;
    model.rotation.y = this.heading;
    for (const name of ['brush-left', 'brush-right']) {
      const brush = this.flat.part('robot', name);
      if (brush && riding) brush.rotation.y += dt * 9;
    }
    if (riding) {
      mind.pos.x = model.position.x;
      mind.pos.z = model.position.z;
      mind.heading = this.heading * 0.4;
    }
  }
}
