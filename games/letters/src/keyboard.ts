import { Container, type FederatedPointerEvent, Graphics, Rectangle, type Text } from 'pixi.js';
import type { Timers, Tweens } from '@appslab/core';
import { KEY_ROWS } from './sim/locales/keyboard-pl.ts';
import { tr } from './sim/i18n.ts';
import { C, text } from './ui.ts';
import { seedOf, sketchFill, sketchLine, sketchRect } from './sketch.ts';

export type KeyAction = { kind: 'char'; ch: string } | { kind: 'back' } | { kind: 'done' };

interface Key {
  id: string;
  rect: Rectangle;
  face: Container;
  plate: Graphics;
  special: boolean;
}

interface Touch {
  key: Key;
  committed: boolean;
  stopRepeat?: () => void;
}

const GAP = 6;
/**
 * Key labels in the system font: in the hand-drawn game font the l with stroke at key size reads as "t" (playtest-13, twice).
 * The phone's own keyboard font tells every Polish letter apart at a glance; the keys stay drawn.
 */
const KEY_FONT = '-apple-system, system-ui, "Segoe UI", Roboto, sans-serif';
const ROW_GAP = 10;
const SIDE = 8;

/**
 * In-game keyboard: Polish letters row, space, hyphen, backspace and "done".
 * Fast two-thumb typing: every pointer is tracked on its own, a new touch commits the previous one
 * (rollover), and a touch anywhere on the keyboard goes to the nearest key (no dead zones).
 */
export class Keyboard extends Container {
  readonly keyHeight = 92;
  onKey: (action: KeyAction, key: { x: number; y: number }) => void = () => {};
  private keys: Key[] = [];
  private readonly touches = new Map<number, Touch>();
  private readonly bg = new Graphics();
  private readonly preview = new Container();
  private readonly previewPlate = new Graphics();
  private readonly previewText: Text;
  private readonly tweens: Tweens;
  private readonly timers: Timers;
  private readonly res: number;

  constructor(tweens: Tweens, timers: Timers, resolution: number) {
    super();
    this.tweens = tweens;
    this.timers = timers;
    this.res = resolution;
    this.previewText = text('', 64, C.ink, resolution, { fontWeight: '600', fontFamily: KEY_FONT });
    this.previewText.anchor.set(0.5);
    this.preview.addChild(this.previewPlate, this.previewText);
    this.preview.visible = false;
    this.addChild(this.bg);
    this.build();
    this.addChild(this.preview);
    this.eventMode = 'static';
    this.on('pointerdown', (e) => this.down(e));
    this.on('pointermove', (e) => this.move(e));
    this.on('pointerup', (e) => this.up(e));
    // kit2d turns pointercancel into pointerupoutside, so an interrupted touch ends like a lift (code-08).
    this.on('pointerupoutside', (e) => this.up(e));
  }

  /** Total height in game units. */
  get totalHeight(): number {
    return KEY_ROWS.length * this.keyHeight + (KEY_ROWS.length - 1) * ROW_GAP + 24;
  }

  layout(width: number): void {
    const h = this.totalHeight;
    this.bg.clear().rect(0, 0, width, h + 400).fill({ color: C.keyboardBg });
    sketchLine(this.bg, 0, 2, width, 2, { seed: 97, color: C.ink, width: 3, alpha: 0.5, amp: 1.5 });
    this.hitArea = new Rectangle(0, 0, width, h);
    const unit = (width - SIDE * 2 - GAP * 9) / 10;
    let y = 12;
    let index = 0;
    for (const row of KEY_ROWS) {
      const widths = row.map((id) => (id === 'BACK' ? unit * 1.6 + GAP : id === 'SPACE' ? unit * 5 + GAP * 4 : id === 'DONE' || id === '-' ? unit * 2 + GAP : unit));
      const rowWidth = widths.reduce((a, b) => a + b, 0) + GAP * (row.length - 1);
      let x = (width - rowWidth) / 2;
      for (const kw of widths) {
        const key = this.keys[index++]!;
        key.rect = new Rectangle(x, y, kw, this.keyHeight);
        key.face.position.set(x + kw / 2, y + this.keyHeight / 2);
        this.drawKey(key, false);
        x += kw + GAP;
      }
      y += this.keyHeight + ROW_GAP;
    }
  }

  private build(): void {
    for (const row of KEY_ROWS) {
      for (const id of row) {
        const special = id === 'BACK' || id === 'SPACE' || id === 'DONE' || id === '-';
        const face = new Container();
        const plate = new Graphics();
        const label = id === 'BACK' ? '⌫' : id === 'SPACE' ? tr('space') : id === 'DONE' ? tr('done') : id;
        const size = id === 'SPACE' || id === 'DONE' ? 30 : id === 'BACK' ? 40 : 46;
        const t = text(label, size, C.ink, this.res, { fontWeight: special ? '600' : '500', fontFamily: KEY_FONT });
        t.anchor.set(0.5, 0.55);
        face.addChild(plate, t);
        this.addChild(face);
        this.keys.push({ id, rect: new Rectangle(), face, plate, special });
      }
    }
  }

  private drawKey(key: Key, pressed: boolean): void {
    const { width: w, height: h } = key.rect;
    // Keys drawn in pencil on the paper; special keys and the pressed key get a marker fill.
    const seed = seedOf(key.id);
    key.plate.clear();
    if (pressed || key.special) {
      sketchFill(key.plate, -w / 2 + 2, -h / 2 + 2, w - 4, h - 4, { seed, color: pressed ? C.keyDown : C.keySpecial, r: 12, dx: 2, dy: 2, amp: 2 });
    }
    sketchRect(key.plate, -w / 2 + 2, -h / 2 + 2, w - 4, h - 4, { seed, r: 12, width: 2.5, amp: 1.6, alpha: 0.75, double: false });
  }

  /** Nearest key to a point: distance to the key rectangle, 0 inside. */
  private keyAt(x: number, y: number): Key {
    let best = this.keys[0]!;
    let bestD = Infinity;
    for (const key of this.keys) {
      const r = key.rect;
      const dx = Math.max(r.x - x, 0, x - (r.x + r.width));
      const dy = Math.max(r.y - y, 0, y - (r.y + r.height));
      const d = dx * dx + dy * dy * 1.5;
      if (d < bestD) {
        bestD = d;
        best = key;
      }
    }
    return best;
  }

  private down(e: FederatedPointerEvent): void {
    const p = this.toLocal(e.global);
    // Rollover: a new thumb lands before the previous one lifts, so the previous key counts now.
    for (const t of this.touches.values()) if (!t.committed) this.commit(t);
    const touch: Touch = { key: this.keyAt(p.x, p.y), committed: false };
    this.touches.set(e.pointerId, touch);
    this.press(touch.key, true);
    if (touch.key.id === 'BACK') {
      this.commit(touch);
      // Hold to delete more.
      let stopEvery = () => {};
      const stopAfter = this.timers.after(0.42, () => {
        stopEvery = this.timers.every(0.065, () => this.fire(touch.key));
      });
      touch.stopRepeat = () => {
        stopAfter();
        stopEvery();
      };
    }
  }

  private move(e: FederatedPointerEvent): void {
    const touch = this.touches.get(e.pointerId);
    if (!touch || touch.committed) return;
    const p = this.toLocal(e.global);
    const key = this.keyAt(p.x, p.y);
    if (key === touch.key) return;
    this.press(touch.key, false);
    touch.key = key;
    this.press(key, true);
  }

  private up(e: FederatedPointerEvent): void {
    const touch = this.touches.get(e.pointerId);
    if (!touch) return;
    this.touches.delete(e.pointerId);
    touch.stopRepeat?.();
    if (!touch.committed) this.commit(touch);
    this.press(touch.key, false);
  }

  private commit(touch: Touch): void {
    touch.committed = true;
    this.fire(touch.key);
  }

  private fire(key: Key): void {
    const at = { x: key.rect.x + key.rect.width / 2, y: key.rect.y };
    if (key.id === 'BACK') this.onKey({ kind: 'back' }, at);
    else if (key.id === 'DONE') this.onKey({ kind: 'done' }, at);
    else this.onKey({ kind: 'char', ch: key.id === 'SPACE' ? ' ' : key.id }, at);
    this.tweens.killOf(key.face.scale);
    key.face.scale.set(0.9);
    this.tweens.to(key.face.scale, { x: 1, y: 1 }, { duration: 0.16, ease: 'backOut' });
  }

  private press(key: Key, pressed: boolean): void {
    this.drawKey(key, pressed);
    const anyDown = [...this.touches.values()].find((t) => !t.key.special);
    if (pressed && !key.special) this.showPreview(key);
    else if (!anyDown) this.preview.visible = false;
  }

  /** The letter under the thumb, shown above it (the thumb hides the key). */
  private showPreview(key: Key): void {
    const w = Math.max(key.rect.width * 1.35, 84);
    const h = 110;
    this.previewPlate.clear();
    sketchFill(this.previewPlate, -w / 2, -h / 2, w, h, { seed: seedOf(key.id) + 5, color: C.paper, r: 18, dx: 0, dy: 0, amp: 2 });
    sketchRect(this.previewPlate, -w / 2, -h / 2, w, h, { seed: seedOf(key.id) + 5, r: 18, width: 3, amp: 2 });
    this.previewText.text = key.id;
    this.preview.position.set(key.rect.x + key.rect.width / 2, key.rect.y - h / 2 - 6);
    this.preview.visible = true;
  }
}
