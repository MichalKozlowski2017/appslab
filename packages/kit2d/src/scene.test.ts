import { describe, expect, it } from 'vitest';
import { Container } from 'pixi.js';
import { type AutoTick, Scene, sceneFrame } from './scene.ts';

class Probe extends Container implements AutoTick {
  readonly autoTick = true;
  ticks = 0;
  private last = -1;
  tick(): void {
    if (sceneFrame() === this.last) return;
    this.last = sceneFrame();
    this.ticks++;
  }
}

class Empty extends Scene {
  readonly id = 'empty';
  probe: Probe | null = null;
  override update(): void {
    // A scene that still ticks by hand (older games): must not double the animation.
    this.probe?.tick();
  }
}

describe('Scene auto tick', () => {
  it('ticks AutoTick objects anywhere in its tree, once per frame', () => {
    const scene = new Empty();
    const nested = new Container();
    const deep = new Probe();
    const top = new Probe();
    nested.addChild(deep);
    scene.addChild(nested, top);
    scene.probe = top;
    scene.tick(1 / 60);
    scene.tick(1 / 60);
    expect(deep.ticks).toBe(2);
    expect(top.ticks).toBe(2);
  });

  it('skips destroyed objects', () => {
    const scene = new Empty();
    const gone = new Probe();
    scene.addChild(gone);
    gone.destroy();
    expect(() => scene.tick(1 / 60)).not.toThrow();
  });
});
