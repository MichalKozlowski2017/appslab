import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Container } from 'pixi.js';
import type { Game } from './app.ts';
import { type AutoTick, Scene, SceneManager, sceneFrame } from './scene.ts';
import { reportSurvivedError } from './survived-error.ts';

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

describe('Scene.androidBack', () => {
  it('gives "back" to the topmost visible listener only', () => {
    const scene = new Empty();
    const got: string[] = [];
    const button = new Container();
    const layer = new Container();
    const inner = new Container();
    layer.addChild(inner);
    scene.addChild(button, layer);
    expect(scene.androidBack()).toBe(false);
    scene.on('back', () => got.push('scene'));
    button.on('back', () => got.push('button'));
    inner.on('back', () => got.push('inner'));
    expect(scene.androidBack()).toBe(true);
    layer.visible = false;
    scene.androidBack();
    button.destroy();
    scene.androidBack();
    expect(got).toEqual(['inner', 'button', 'scene']);
  });
});

class Plain extends Scene {
  readonly id = 'plain';
  updates = 0;
  override update(): void {
    this.updates++;
  }
}

class ThrowsInEnter extends Scene {
  readonly id = 'throws-in-enter';
  override async enter(): Promise<void> {
    throw new Error('enter failed');
  }
}

class ThrowsInResize extends Scene {
  readonly id = 'throws-in-resize';
  private layout!: { y: number };
  override enter(): void {
    // Early return before `layout` is set (Na Litere: "not your turn" screen).
  }
  override resize(): void {
    this.layout.y = 0;
  }
}

class ThrowsInDestroy extends Scene {
  readonly id = 'throws-in-destroy';
  override destroy(): void {
    throw new Error('destroy failed');
  }
}

class ThrowsInExit extends Scene {
  readonly id = 'throws-in-exit';
  override exit(): void {
    throw new Error('exit failed');
  }
}

describe('SceneManager.go errors', () => {
  let root: Container;
  let scenes: SceneManager;
  let errors: unknown[];
  let events: number;

  beforeEach(() => {
    errors = [];
    events = 0;
    vi.spyOn(console, 'error').mockImplementation((e: unknown) => errors.push(e));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const win = new EventTarget();
    win.addEventListener('error', () => events++);
    vi.stubGlobal('window', win);
    vi.stubGlobal('ErrorEvent', class extends Event {});
    vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 1));
    root = new Container();
    const game = { root, view: { width: 720, height: 1280 } } as unknown as Game;
    scenes = new SceneManager(game);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const curtainUp = () => root.children.some((c) => !(c instanceof Scene));

  it('reports an error in enter(), takes the curtain off and accepts the next scene', async () => {
    await scenes.go(new Plain(), { fade: 0 });
    await scenes.go(new ThrowsInEnter(), { fade: 0.01 });
    expect(errors).toHaveLength(1);
    expect(events).toBe(1); // Game restarts its ticker on this event
    expect(curtainUp()).toBe(false);
    expect(scenes.current?.id).toBe('throws-in-enter');

    const after = new Plain();
    await scenes.go(after, { fade: 0.01 });
    expect(scenes.current).toBe(after);
    expect(curtainUp()).toBe(false);
    scenes.update(1 / 60);
    expect(after.updates).toBe(1);
  });

  it('reports an error in resize() after an early return from enter()', async () => {
    await scenes.go(new Plain(), { fade: 0 });
    await scenes.go(new ThrowsInResize(), { fade: 0.01 });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(TypeError);
    expect(curtainUp()).toBe(false);

    const after = new Plain();
    await scenes.go(after, { fade: 0 });
    expect(scenes.current).toBe(after);
    expect(root.children).toEqual([after]);
  });

  it('still enters the next scene when the old exit() throws', async () => {
    await scenes.go(new ThrowsInExit(), { fade: 0 });
    const after = new Plain();
    await scenes.go(after, { fade: 0.01 });
    expect(errors).toHaveLength(1);
    expect(scenes.current).toBe(after);
    expect(root.children).toEqual([after]);
  });

  it('still enters the next scene when the old destroy() throws', async () => {
    await scenes.go(new ThrowsInDestroy(), { fade: 0 });
    const after = new Plain();
    await scenes.go(after, { fade: 0.01 });
    expect(errors).toHaveLength(1);
    expect(scenes.current).toBe(after);
    expect(root.children).toEqual([after]);
    scenes.update(1 / 60);
    expect(after.updates).toBe(1);
  });

  it('reports a later resize() of a half-built scene instead of throwing', async () => {
    await scenes.go(new ThrowsInResize(), { fade: 0 });
    expect(() => scenes.resize({ width: 720, height: 1400 } as Parameters<SceneManager['resize']>[0])).not.toThrow();
    expect(errors).toHaveLength(2);
  });

  it('a scene that throws every frame does not hide a later, different error', async () => {
    for (let i = 0; i < 60; i++) {
      try {
        throw new Error('every frame');
      } catch (e) {
        reportSurvivedError(e);
      }
    }
    await scenes.go(new ThrowsInEnter(), { fade: 0 });
    expect(errors.length).toBeLessThan(10);
    expect(errors.at(-1)).toEqual(new Error('enter failed'));
  });

  it('changes scenes without errors as before', async () => {
    const a = new Plain();
    const b = new Plain();
    await scenes.go(a, { fade: 0 });
    await scenes.go(b, { fade: 0.01 });
    expect(errors).toHaveLength(0);
    expect(a.destroyed).toBe(true);
    expect(root.children).toEqual([b]);
  });
});
