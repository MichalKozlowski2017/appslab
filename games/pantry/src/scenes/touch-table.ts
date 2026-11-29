import { Container, Graphics, Rectangle, Sprite, Text } from 'pixi.js';
import { haptics } from '@funfactory/core';
import { type Button, MATERIALS, motion, Scene, Squishy, Touchable, type View } from '@funfactory/kit2d';
import { product } from '../sim/catalog.ts';
import { tr } from '../sim/i18n.ts';
import { materialOf, type MaterialId } from '../sim/materials.ts';
import { landSound, play, pressSound } from '../sounds.ts';
import { button, C, emoji, HEX, label, tickButtons } from '../ui.ts';
import { artTexture, Backdrop } from '../art.ts';

/** One product of each material. */
const PRODUCTS = ['bread', 'flour', 'apples', 'butter', 'milk', 'eggs'] as const;
/** Largest side of a product picture (units). */
const SIZE = 180;
/** How high a carried product floats above the table. */
const LIFT = 28;

interface Item {
  id: string;
  material: MaterialId;
  /** Stands on the table at its ground point; takes the touches (its touch area never squishes). */
  root: Container;
  shadow: Graphics;
  /** The picture, anchored at its bottom: this is what squishes. */
  pic: Container;
  squishy: Squishy;
  touch: Touchable;
  lift: { v: number };
  grab: { x: number; y: number };
  placed: boolean;
}

/**
 * A table with groceries to play with: no goal, no score. The prototype of the touch feel (phase 0 of the
 * redesign): tap pokes, a hold squeezes without doing anything, a drag carries the product and puts it down.
 */
export class TouchTableScene extends Scene {
  readonly id = 'touchTable';
  private backdrop!: Backdrop;
  private title!: Text;
  private hint!: Text;
  private readonly table = new Graphics();
  private readonly layer = new Container();
  private items: Item[] = [];
  private motionBtn!: Button;
  private back!: Button;
  private area = { left: 0, right: 0, top: 0, bottom: 0 };

  override enter(): void {
    this.backdrop = new Backdrop('kitchen', 0.35);
    this.addChildAt(this.backdrop, 0);
    this.title = label(this.game, tr('touchTitle'), 48, C.ink, '700');
    this.hint = label(this.game, tr('touchHint'), 26, C.muted, '600');
    this.layer.sortableChildren = true;
    this.addChild(this.title, this.hint, this.table, this.layer);
    for (const id of PRODUCTS) this.items.push(this.makeItem(id));
    this.motionBtn = button(this.game, { label: this.motionLabel(), width: 320, height: 88, fontSize: 28, color: HEX.muted, onTap: () => this.toggleMotion() });
    this.back = button(this.game, { label: tr('back'), width: 240, height: 88, fontSize: 30, color: HEX.sage, onTap: () => void this.goBack() });
    this.addChild(this.motionBtn, this.back);
    this.game.markReady();
  }

  private makeItem(id: string): Item {
    const material = materialOf(id);
    const root = new Container();
    const shadow = new Graphics();
    const pic = this.picture(id);
    root.addChild(shadow, pic);
    // A fixed touch area around the picture at rest, a bit larger than the picture for a forgiving touch.
    const w = Math.max(120, pic.width + 20);
    const h = Math.max(120, pic.height + 30);
    root.hitArea = new Rectangle(-w / 2, -h + 10, w, h);
    shadow.ellipse(0, 0, pic.width * 0.42, 16).fill({ color: C.ink, alpha: 0.18 });
    const item: Item = {
      id,
      material,
      root,
      shadow,
      pic,
      squishy: new Squishy(pic, MATERIALS[material]),
      touch: new Touchable(root, { draggable: true, space: this.layer }),
      lift: { v: 0 },
      grab: { x: 0, y: 0 },
      placed: false,
    };
    this.wire(item);
    this.layer.addChild(root);
    return item;
  }

  /** The product's art standing on its bottom edge (or its emoji when there is no art). */
  private picture(id: string): Container {
    const t = artTexture('prod', id);
    if (t) {
      const s = new Sprite(t);
      s.anchor.set(0.5, 0.96);
      s.scale.set(SIZE / Math.max(t.width, t.height));
      return s;
    }
    const wrap = new Container();
    const e = emoji(this.game, product(id).emoji, SIZE * 0.75);
    e.y = -SIZE * 0.4;
    wrap.addChild(e);
    return wrap;
  }

  private wire(it: Item): void {
    it.touch.on('press', () => {
      it.squishy.press();
      pressSound(it.material);
      haptics.tap();
    });
    it.touch.on('dragStart', (p) => {
      it.squishy.release();
      it.grab = { x: it.root.x - p.x, y: it.root.y - p.y };
      it.root.zIndex = 100000;
      play('pop', 0.6, 1.15);
      this.tweens.killOf(it.lift);
      this.tweens.to(it.lift, { v: LIFT }, { duration: 0.15, ease: 'quadOut' });
    });
    it.touch.on('drag', (p) => {
      it.root.position.set(this.clampX(p.x + it.grab.x), this.clampY(p.y + it.grab.y));
      it.squishy.dragged(p.vx, p.vy);
    });
    it.touch.on('end', (e) => {
      if (e.outcome === 'drag') {
        this.drop(it, Math.min(1.5, Math.hypot(e.vx, e.vy) / 1000));
        return;
      }
      it.squishy.release();
      // A tap pokes; a hold only springs back (it never "does" anything); a cancel just lets go.
      if (e.outcome === 'tap') {
        it.squishy.poke(1);
        play('pop', 0.8);
      }
    });
  }

  /** Put down: sink back to the table, then land by its material. */
  private drop(it: Item, speed: number): void {
    it.root.zIndex = it.root.y;
    this.tweens.killOf(it.lift);
    const fall = this.tweens.to(it.lift, { v: 0 }, { duration: 0.12, ease: 'quadIn' });
    void fall.done.then(() => {
      if (fall.killed || this.items.indexOf(it) < 0) return;
      it.squishy.land(0.7 + speed * 0.4);
      landSound(it.material, speed);
      haptics.tap();
    });
  }

  private toggleMotion(): void {
    motion.reduced = !motion.reduced;
    this.motionBtn.setLabel(this.motionLabel());
  }

  private motionLabel(): string {
    return tr(motion.reduced ? 'motionReduced' : 'motionFull');
  }

  private clampX(x: number): number {
    return Math.max(this.area.left, Math.min(this.area.right, x));
  }

  private clampY(y: number): number {
    return Math.max(this.area.top, Math.min(this.area.bottom, y));
  }

  private async goBack(): Promise<void> {
    const { DayScene } = await import('./day.ts');
    void this.game.scenes.go(new DayScene());
  }

  override update(dt: number): void {
    tickButtons(this, dt);
    for (const it of this.items) {
      it.touch.update(dt);
      it.squishy.update(dt);
      it.pic.y = -it.lift.v;
      // A lifted product's shadow shrinks and fades.
      const k = it.lift.v / LIFT;
      it.shadow.scale.set(1 - 0.25 * k);
      it.shadow.alpha = 1 - 0.45 * k;
    }
  }

  override exit(): void {
    for (const it of this.items) it.touch.destroy();
  }

  override resize(view: View): void {
    this.backdrop.layout(view);
    const cx = view.width / 2;
    const top = view.safe.top;
    const bottom = view.height - view.safe.bottom;
    this.title.position.set(cx, top + 80);
    this.hint.position.set(cx, top + 136);
    const tableTop = top + 200;
    const tableBottom = bottom - 150;
    this.drawTable(24, tableTop, view.width - 48, tableBottom - tableTop);
    this.area = { left: 90, right: view.width - 90, top: tableTop + SIZE * 0.9, bottom: tableBottom - 30 };
    // Two rows of three, the first time; afterwards products stay where they were put (kept on the table).
    const rows = [tableTop + (tableBottom - tableTop) * 0.42, tableTop + (tableBottom - tableTop) * 0.85];
    this.items.forEach((it, i) => {
      if (!it.placed) {
        it.root.position.set(cx + ((i % 3) - 1) * 215, rows[Math.floor(i / 3)]!);
        it.placed = true;
      }
      it.root.position.set(this.clampX(it.root.x), this.clampY(it.root.y));
      it.root.zIndex = it.root.y;
    });
    this.motionBtn.position.set(cx - 150, bottom - 70);
    this.back.position.set(cx + 180, bottom - 70);
  }

  /** A wooden tabletop: planks, a lighter front edge and a soft shadow under it. */
  private drawTable(x: number, y: number, w: number, h: number): void {
    const g = this.table.clear();
    g.roundRect(x + 6, y + 14, w, h, 36).fill({ color: C.ink, alpha: 0.12 });
    g.roundRect(x, y, w, h, 36).fill({ color: C.kraft });
    const plank = 96;
    for (let py = y + plank; py < y + h - 20; py += plank) g.rect(x + 18, py, w - 36, 3).fill({ color: C.kraftDark, alpha: 0.35 });
    g.roundRect(x, y, w, 18, 9).fill({ color: C.kraftLight, alpha: 0.7 });
    g.roundRect(x, y, w, h, 36).stroke({ color: C.kraftDark, width: 4, alpha: 0.6 });
  }
}
