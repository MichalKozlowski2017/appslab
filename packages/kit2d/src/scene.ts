import { Container, Graphics } from 'pixi.js';
import { Timers, Tweens } from '@appslab/core';
import type { Game, View } from './app.ts';
import { reportSurvivedError } from './survived-error.ts';

/**
 * Something the scene animates every frame by itself (buttons): it only has to be in the scene's display tree.
 * `tick` may also be called by hand; `frameOnce` lets it ignore a second call in the same frame.
 */
export interface AutoTick {
  readonly autoTick: true;
  tick(dt: number): void;
}

let frame = 0;
/** Number of the current scene frame, for objects that must tick at most once per frame. */
export const sceneFrame = (): number => frame;

function tickTree(node: Container, dt: number): void {
  for (const child of node.children) {
    if (child.destroyed) continue;
    if ((child as unknown as Partial<AutoTick>).autoTick) (child as unknown as AutoTick).tick(dt);
    if (child.children.length) tickTree(child as Container, dt);
  }
}

/** Gives `back` to the topmost visible object that listens to it; false when there is none. */
function emitBack(node: Container): boolean {
  if (!node.visible) return false;
  for (let i = node.children.length - 1; i >= 0; i--) if (emitBack(node.children[i] as Container)) return true;
  return node.emit('back');
}

/**
 * Scena: kontener z własnymi tweenami i timerami. Po wyjściu ze sceny wszystko jest sprzątane.
 * Przyciski (`AutoTick`) w drzewie sceny są animowane automatycznie, bez wołania `tick` w `update`.
 */
export abstract class Scene extends Container {
  readonly tweens = new Tweens();
  readonly timers = new Timers();
  game!: Game;

  /** Nazwa do logów i playtestu. */
  abstract readonly id: string;

  /**
   * Budowanie sceny. Może być async (ładowanie tekstur).
   * Tweeny i timery sceny ruszają dopiero po zakończeniu enter(), więc nie czekaj tu na `tween.done`.
   */
  enter(): void | Promise<void> {}
  exit(): void {}
  /** Logika w stałym kroku 1/60 s. */
  fixedUpdate(_dt: number): void {}
  /** Co klatkę, po kroku stałym. */
  update(_dt: number): void {}
  /** Zmiana rozmiaru ekranu: ułóż elementy względem `view`. */
  resize(_view: View): void {}
  /**
   * "Back" on Android: an open card, a back button or the scene itself listens with `on('back', ...)`, the topmost one
   * gets it. False when nothing does (the main screen): the game goes to the background.
   */
  androidBack(): boolean {
    return emitBack(this);
  }

  /** Wewnętrzne: aktualizacja tweenów i timerów sceny, potem update. */
  tick(dt: number): void {
    frame++;
    this.timers.update(dt);
    this.tweens.update(dt);
    this.update(dt);
    tickTree(this, dt);
  }
}

export interface GoOptions {
  /** Czas przejścia w sekundach. 0 = natychmiast. */
  fade?: number;
  color?: number;
}

export class SceneManager {
  current: Scene | null = null;
  /** false, dopóki `enter()` bieżącej sceny się nie zakończy. Wtedy scena nie dostaje update. */
  private live = false;
  private busy = false;
  private readonly curtain = new Graphics();

  private readonly game: Game;

  constructor(game: Game) {
    this.game = game;
    // `go()` is refused while the scenes change: a tap on "home" at that moment would leave a scene that waits forever.
    this.curtain.eventMode = 'static';
  }

  /**
   * Switches to `next`. An error thrown by the old scene's `exit()` or by the new scene's `enter()` / `resize()`
   * is reported (`console.error`, so `pnpm shot` fails) but never leaves the game hung: the curtain always comes off
   * and the manager accepts the next `go()`. The promise resolves either way.
   *
   * On such an error the game stays on the new scene, which runs as usual (tweens, timers, buttons), possibly
   * half built. Going back is not possible: the old scene is destroyed before `enter()`, and keeping it alive
   * until then would change the order every game relies on. A half-built scene whose back button works is the
   * best outcome; at worst the player sees an incomplete screen instead of a frozen white curtain.
   */
  async go(next: Scene, opts: GoOptions = {}): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const fade = opts.fade ?? 0.25;
    const root = this.game.root;
    try {
      const view = this.game.view;
      this.curtain.clear().rect(-50, -50, view.width + 100, view.height + 100).fill({ color: opts.color ?? 0x000000 });
      if (this.current && fade > 0) await this.fadeCurtain(0, 1, fade);
      this.live = false;
      const old = this.current;
      if (old) {
        // A broken exit() or destroy() must not stop the change: without the next scene the screen stays empty.
        try {
          old.exit();
        } catch (e) {
          reportSurvivedError(e);
        }
        old.tweens.killAll(false); // the scene is gone: code awaiting its tweens must not run on destroyed objects
        old.timers.clear();
        root.removeChild(old);
        try {
          old.destroy({ children: true });
        } catch (e) {
          reportSurvivedError(e);
        }
      }
      next.game = this.game;
      this.current = next;
      root.addChildAt(next, 0);
      try {
        await next.enter();
        next.resize(this.game.view);
      } finally {
        // Also after an error: a live scene keeps its buttons animated and can leave by itself.
        // Errors from its later frames are caught and reported by Game's ticker.
        this.live = true;
        if (window.__ff) window.__ff.scene = next.id;
      }
      if (fade > 0 && root.children.includes(this.curtain)) await this.fadeCurtain(1, 0, fade);
    } catch (e) {
      reportSurvivedError(e);
    } finally {
      // Curtain off at once if the error came mid-fade; the normal path already removed it.
      root.removeChild(this.curtain);
      this.busy = false;
    }
  }

  fixedUpdate(dt: number): void {
    if (this.live) this.current?.fixedUpdate(dt);
  }

  update(dt: number): void {
    if (this.live) this.current?.tick(dt);
  }

  /** "Back" on Android (`Scene.androidBack`). Ignored while the scenes change. */
  androidBack(): boolean {
    return this.busy || (this.current?.androidBack() ?? false);
  }

  resize(view: View): void {
    // Called from browser events (resize, safe area re-reads), outside Game's frame guard.
    try {
      if (this.live) this.current?.resize(view);
    } catch (e) {
      reportSurvivedError(e);
    }
  }

  private fadeCurtain(from: number, to: number, seconds: number): Promise<void> {
    const root = this.game.root;
    this.curtain.alpha = from;
    root.addChild(this.curtain);
    return new Promise((resolve) => {
      const start = performance.now();
      const step = () => {
        const t = Math.min((performance.now() - start) / (seconds * 1000), 1);
        this.curtain.alpha = from + (to - from) * t;
        if (t < 1) requestAnimationFrame(step);
        else {
          if (to === 0) root.removeChild(this.curtain);
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }
}
