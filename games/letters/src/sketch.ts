/**
 * Hand-drawn look: wobbly ink outlines, marker fills that miss the outline a little, circled words.
 * Every shape is seeded, so it looks the same on every redraw (no shimmer) and in every playtest.
 */
import { Container, Graphics, Text, type TextStyleOptions } from 'pixi.js';
import { haptics, Spring } from '@appslab/core';
import { type AutoTick, sceneFrame } from '@appslab/kit2d';

export const INK = 0x24324a;

/** Deterministic noise in [-1, 1]. */
function noise(seed: number, i: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(i + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f);
  h ^= h >>> 16;
  return ((h >>> 0) / 4294967295) * 2 - 1;
}

/** A seed from a label, so the same button keeps the same wobble. */
export function seedOf(value: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

type Pt = [number, number];

/** Points around a rounded rectangle, roughly every `step` units. */
function roundRectPoints(x: number, y: number, w: number, h: number, r: number, step = 34): Pt[] {
  r = Math.min(r, w / 2, h / 2);
  const pts: Pt[] = [];
  const edge = (x1: number, y1: number, x2: number, y2: number) => {
    const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / step));
    for (let i = 0; i < n; i++) pts.push([x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]);
  };
  const arc = (cx: number, cy: number, a0: number) => {
    for (let i = 0; i < 3; i++) {
      const a = a0 + (i / 3) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };
  edge(x + r, y, x + w - r, y);
  arc(x + w - r, y + r, -Math.PI / 2);
  edge(x + w, y + r, x + w, y + h - r);
  arc(x + w - r, y + h - r, 0);
  edge(x + w - r, y + h, x + r, y + h);
  arc(x + r, y + h - r, Math.PI / 2);
  edge(x, y + h - r, x, y + r);
  arc(x + r, y + r, Math.PI);
  return pts;
}

function ellipsePoints(cx: number, cy: number, rx: number, ry: number): Pt[] {
  const n = Math.max(12, Math.round((Math.PI * (rx + ry)) / 26));
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

function jitter(pts: Pt[], seed: number, amp: number): Pt[] {
  return pts.map(([x, y], i) => [x + noise(seed, i * 2) * amp, y + noise(seed, i * 2 + 1) * amp]);
}

/** A smooth closed curve through the points (quadratic curves between midpoints). */
function closedPath(g: Graphics, pts: Pt[], overshoot = 0): void {
  const n = pts.length;
  const at = (i: number) => pts[((i % n) + n) % n]!;
  const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(at(0), at(1));
  g.moveTo(start[0], start[1]);
  for (let i = 1; i <= n + overshoot; i++) {
    const m = mid(at(i), at(i + 1));
    g.quadraticCurveTo(at(i)[0], at(i)[1], m[0], m[1]);
  }
}

export interface SketchStyle {
  seed: number;
  color?: number;
  width?: number;
  alpha?: number;
  /** Wobble in units. */
  amp?: number;
  /** Two pen passes (the second slightly off and overlapping its start), like a quick doodle. */
  double?: boolean;
}

function strokeShape(g: Graphics, base: Pt[], s: SketchStyle): void {
  const amp = s.amp ?? 2.5;
  const color = s.color ?? INK;
  const width = s.width ?? 4;
  closedPath(g, jitter(base, s.seed, amp));
  g.stroke({ color, width, alpha: s.alpha ?? 1, cap: 'round', join: 'round' });
  if (s.double ?? true) {
    // Second pass starts elsewhere and runs a bit past its start, as a pen would.
    const shift = Math.floor(base.length / 3);
    const rotated = [...base.slice(shift), ...base.slice(0, shift)];
    closedPath(g, jitter(rotated, s.seed + 7, amp * 1.1), 1);
    g.stroke({ color, width: width * 0.55, alpha: (s.alpha ?? 1) * 0.8, cap: 'round', join: 'round' });
  }
}

/** Wobbly outline of a rounded rectangle. */
export function sketchRect(g: Graphics, x: number, y: number, w: number, h: number, s: SketchStyle & { r?: number }): Graphics {
  strokeShape(g, roundRectPoints(x, y, w, h, s.r ?? 14), s);
  return g;
}

/** Marker fill of a rounded rectangle, shifted by (dx, dy) so it misses the outline a little. */
export function sketchFill(
  g: Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  s: { seed: number; color: number; alpha?: number; r?: number; dx?: number; dy?: number; amp?: number },
): Graphics {
  const pts = jitter(roundRectPoints(x + (s.dx ?? 5), y + (s.dy ?? 5), w, h, s.r ?? 14), s.seed + 3, s.amp ?? 3);
  closedPath(g, pts);
  g.fill({ color: s.color, alpha: s.alpha ?? 1 });
  return g;
}

/** A hand-drawn ellipse, e.g. a word circled with a pen. */
export function sketchEllipse(g: Graphics, cx: number, cy: number, rx: number, ry: number, s: SketchStyle): Graphics {
  strokeShape(g, ellipsePoints(cx, cy, rx, ry), s);
  return g;
}

export function sketchEllipseFill(g: Graphics, cx: number, cy: number, rx: number, ry: number, s: { seed: number; color: number; alpha?: number }): Graphics {
  closedPath(g, jitter(ellipsePoints(cx, cy, rx, ry), s.seed + 3, 2.5));
  g.fill({ color: s.color, alpha: s.alpha ?? 1 });
  return g;
}

/** A slightly wavy pen line, e.g. an underline. */
export function sketchLine(g: Graphics, x1: number, y1: number, x2: number, y2: number, s: SketchStyle): Graphics {
  const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 40));
  const amp = s.amp ?? 2.5;
  g.moveTo(x1, y1);
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const jx = i === n ? 0 : noise(s.seed, i * 2) * amp;
    const jy = i === n ? 0 : noise(s.seed, i * 2 + 1) * amp;
    g.lineTo(x1 + (x2 - x1) * t + jx, y1 + (y2 - y1) * t + jy);
  }
  g.stroke({ color: s.color ?? INK, width: s.width ?? 4, alpha: s.alpha ?? 1, cap: 'round', join: 'round' });
  return g;
}

/** The letter tile (drum) drawn in ink with a yellow marker fill. */
export function sketchTile(g: Graphics, size: number, seed = 11): Graphics {
  const h = size / 2;
  sketchFill(g, -h, -h, size, size, { seed, color: 0xffd84a, r: size * 0.16, dx: 7, dy: 7, amp: 4 });
  sketchRect(g, -h, -h, size, size, { seed, r: size * 0.16, width: 6, amp: 3 });
  return g;
}

/** A rubber stamp pressed in coloured ink: two rings and a light wash. */
export function sketchStamp(g: Graphics, radius: number, color: number, seed: number, wash = 0.16): Graphics {
  sketchEllipseFill(g, 0, 0, radius, radius, { seed, color, alpha: wash });
  sketchEllipse(g, 0, 0, radius, radius, { seed, color, width: 6, amp: 2, double: false });
  sketchEllipse(g, 0, 0, radius - 9, radius - 9, { seed: seed + 1, color, width: 3, amp: 1.8, double: false });
  return g;
}

export interface SketchButtonOptions {
  label: string;
  fontFamily: string;
  width?: number;
  height?: number;
  /** Marker colour; light colours (white, light grey) give an outline-only button. */
  color?: string;
  textColor?: string;
  fontSize?: number;
  resolution?: number;
  onTap?: () => void;
}

const parse = (hex: string): number => Number.parseInt(hex.replace('#', ''), 16);

function isLight(color: number): boolean {
  const r = (color >> 16) & 255;
  const g = (color >> 8) & 255;
  const b = color & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 200;
}

/**
 * A doodled button: wobbly ink outline over a marker fill that misses it a little.
 * Same surface as the kit2d Button (tick, setLabel, setColor, setEnabled), with the spring press and haptic.
 */
export class SketchButton extends Container implements AutoTick {
  readonly autoTick = true;
  enabled = true;
  private lastFrame = -1;
  private readonly press = new Spring(1, 520, 22);
  private readonly face = new Container();
  private readonly plate = new Graphics();
  private readonly caption: Text;
  private readonly opts: Required<Omit<SketchButtonOptions, 'onTap' | 'resolution'>> & SketchButtonOptions;
  private readonly seed: number;
  private down = false;
  /** An icon at the left edge of the face: it presses with the button and the label keeps clear of it. */
  private icon: Container | null = null;

  constructor(options: SketchButtonOptions) {
    super();
    this.opts = { width: 320, height: 112, color: '#2f6fde', textColor: '#ffffff', fontSize: 44, ...options };
    this.seed = seedOf(options.label);
    const style: TextStyleOptions = { fontFamily: this.opts.fontFamily, fontSize: this.opts.fontSize, fontWeight: '700', fill: this.textFill(), align: 'center', lineHeight: this.opts.fontSize * 1.05 };
    this.caption = new Text({ text: this.opts.label, style, anchor: { x: 0.5, y: 0.55 }, resolution: this.opts.resolution ?? 2 });
    this.addChild(this.face);
    this.face.addChild(this.plate, this.caption);
    this.fit();
    this.draw();
    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.on('pointerdown', () => this.setDown(true));
    this.on('pointerup', () => {
      if (this.down && this.enabled) {
        haptics.tap();
        this.opts.onTap?.();
      }
      this.setDown(false);
    });
    this.on('pointerupoutside', () => this.setDown(false));
    this.on('pointerleave', () => this.setDown(false));
  }

  setLabel(value: string): void {
    this.caption.text = value;
    this.fit();
  }

  setColor(color: string): void {
    if (color === this.opts.color) return;
    this.opts.color = color;
    this.caption.style.fill = this.textFill();
    this.draw();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.alpha = on ? 1 : 0.5;
  }

  /** Called by the scene every frame (kit2d AutoTick); a second call in the same frame does nothing. */
  tick(dt: number): void {
    const f = sceneFrame();
    if (f === this.lastFrame) return;
    this.lastFrame = f;
    const s = this.press.update(dt);
    this.face.scale.set(s);
    this.face.rotation = (1 - s) * 0.25;
  }

  private filled(): boolean {
    return !isLight(parse(this.opts.color));
  }

  /** Outline-only buttons are written in ink; filled ones keep their text colour. */
  private textFill(): number {
    return this.filled() ? parse(this.opts.textColor) : INK;
  }

  /** Puts `icon` (centred on its own origin) at the left edge; the label centres in the room right of it. */
  setIcon(icon: Container, size: number): void {
    this.icon?.destroy({ children: true });
    this.icon = icon;
    icon.position.set(-this.opts.width / 2 + 24 + size / 2, -2);
    this.face.addChild(icon);
    this.iconSize = size;
    this.fit();
  }

  private iconSize = 0;

  private fit(): void {
    this.caption.scale.set(1);
    const inset = this.icon ? this.iconSize + 24 : 0;
    const room = this.opts.width - 40 - inset;
    if (this.caption.width > room) this.caption.scale.set(room / this.caption.width);
    this.caption.x = inset / 2;
  }

  private setDown(on: boolean): void {
    if (!this.enabled) return;
    this.down = on;
    this.press.target = on ? 0.93 : 1;
    if (!on) this.press.kick(1.2);
  }

  private draw(): void {
    const { width: w, height: h } = this.opts;
    const r = Math.min(26, h * 0.3);
    this.plate.clear();
    if (this.filled()) sketchFill(this.plate, -w / 2, -h / 2, w, h, { seed: this.seed, color: parse(this.opts.color), r, dx: 6, dy: 6 });
    sketchRect(this.plate, -w / 2, -h / 2, w, h, { seed: this.seed, r, width: this.filled() ? 5 : 4 });
    this.hitArea = { contains: (x: number, y: number) => Math.abs(x) <= w / 2 + 8 && Math.abs(y) <= h / 2 + 10 };
  }
}
