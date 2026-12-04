import { Loop, Rng } from '@appslab/core';
import { Color, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, Raycaster, Scene, Vector2, WebGLRenderer } from 'three';
import { Quality } from './sim/quality.ts';

export interface View {
  width: number;
  height: number;
}

export interface Pointer {
  /** Normalized device coordinates (-1..1), ready for a raycaster. */
  ndc: Vector2;
  /** Position in game units (720 wide), like in the 2D games. */
  x: number;
  y: number;
}

type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
type PointerKind = 'down' | 'move' | 'up';

/** Same readiness contract as kit2d, so `pnpm shot games/kitten` works on a 3D scene. */
interface PlaytestHook {
  ready: boolean;
  scene: string;
  frames: number;
  errors: string[];
  game: { view: View; app: { screen: { width: number; height: number } } };
}

/** Renderer, camera, frame loop and single-finger input for one 3D scene. */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(30, 1, 0.1, 40);
  readonly raycaster = new Raycaster();
  readonly rng: Rng;
  readonly view: View = { width: 720, height: 1280 };
  readonly loop: Loop;
  onUpdate: (dt: number) => void = () => {};
  onPointer: (kind: PointerKind, pointer: Pointer) => void = () => {};
  private readonly hook: PlaytestHook;
  private readonly screen = { width: 0, height: 0 };
  private activePointer: number | null = null;

  constructor() {
    const seed = new URLSearchParams(location.search).get('seed');
    this.rng = new Rng(seed ? Number(seed) : Date.now());
    // No powerPreference: "high-performance" halves the frame rate of skinned meshes in WebKit (bug 276959).
    this.renderer = new WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.scene.background = new Color('#f6d9c4');
    document.body.append(this.renderer.domElement);

    this.hook = { ready: false, scene: 'room', frames: 0, errors: [], game: { view: this.view, app: { screen: this.screen } } };
    (window as unknown as { __ff: PlaytestHook }).__ff = this.hook;
    addEventListener('error', (e) => this.hook.errors.push(e.message));
    addEventListener('unhandledrejection', (e) => this.hook.errors.push(String(e.reason)));

    this.loop = new Loop({ update: (dt) => this.onUpdate(dt), render: () => this.renderer.render(this.scene, this.camera) });
    addEventListener('resize', () => this.resize());
    this.resize();
    this.listen();
  }

  start(): void {
    let last = performance.now();
    const quality = new Quality(this.renderer.getPixelRatio());
    this.renderer.setAnimationLoop((now: number) => {
      const dt = Math.max(0, now - last) / 1000;
      // Pictures taken by a test stay sharp, however slow its computer is. Before the frame: a new size empties the canvas.
      if (!navigator.webdriver && this.hook.ready && quality.frame(dt)) this.renderer.setPixelRatio(quality.ratio);
      this.loop.tick(dt);
      last = now;
      this.hook.frames++;
    });
  }

  markReady(): void {
    this.hook.ready = true;
  }

  /** A picture of a part of the screen, given in CSS pixels, as a JPEG data URL. */
  snapshot({ left, top, width, height }: Box, across: number): string {
    this.renderer.render(this.scene, this.camera);
    const canvas = document.createElement('canvas');
    canvas.width = across;
    canvas.height = Math.round((across * height) / width);
    const scale = this.renderer.getPixelRatio();
    canvas.getContext('2d')!.drawImage(this.renderer.domElement, left * scale, top * scale, width * scale, height * scale, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.84);
  }

  private resize(): void {
    const { innerWidth: w, innerHeight: h } = window;
    this.screen.width = w;
    this.screen.height = h;
    this.view.height = (this.view.width * h) / w;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private listen(): void {
    const el = this.renderer.domElement;
    el.style.touchAction = 'none';
    const send = (kind: PointerKind, e: PointerEvent) => {
      const { width, height } = this.screen;
      const ndc = new Vector2((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2);
      this.onPointer(kind, { ndc, x: (e.clientX / width) * this.view.width, y: (e.clientY / height) * this.view.height });
    };
    el.addEventListener('pointerdown', (e) => {
      if (this.activePointer !== null) return;
      this.activePointer = e.pointerId;
      send('down', e);
    });
    // On the window: a dragged thing may pass over a button.
    addEventListener('pointermove', (e) => {
      if (e.pointerId === this.activePointer) send('move', e);
    });
    // A cancelled touch ends the gesture like a lifted finger (lesson code-08).
    for (const type of ['pointerup', 'pointercancel'] as const) {
      addEventListener(type, (e) => {
        if (e.pointerId !== this.activePointer) return;
        this.activePointer = null;
        send('up', e);
      });
    }
  }
}
