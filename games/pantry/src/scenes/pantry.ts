import { Container, Text } from 'pixi.js';
import { popIn, Scene, type View } from '@funfactory/kit2d';
import { product } from '../sim/catalog.ts';
import { tr } from '../sim/i18n.ts';
import { recipe, type Trip } from '../sim/recipes.ts';
import { pantryGrid } from '../pantry-view.ts';
import { runToResume, sameTrip, startRun } from '../sim/run.ts';
import { save, saveRun } from '../state.ts';
import { button, C, emoji, fitScale, HEX, label, tickButtons } from '../ui.ts';
import { artIcon, Backdrop } from '../art.ts';

/**
 * Before shopping for yourself: what the recipes need and what is at home. The shop will not show the
 * pantry, so this is the moment to remember.
 */
export class PantryScene extends Scene {
  readonly id = 'pantry';
  private backdrop!: Backdrop;
  private readonly trip: Trip;
  private head = new Container();
  private grid!: Container;
  private hint!: Text;
  private buttons = new Container();
  private headH = 0;

  constructor(trip: Trip) {
    super();
    this.trip = trip;
  }

  override enter(): void {
    // Shopping for yourself: today's errand begins with the look at the pantry.
    const run = runToResume(save.run, save.day);
    if (!run || !sameTrip(run.trip, this.trip)) saveRun(startRun(save.day, this.trip));
    this.backdrop = new Backdrop('pantry', 0.5);
    this.addChildAt(this.backdrop, 0);
    const t = this.trip;
    const title = label(this.game, tr('pantry'), 52, C.ink, '800');
    title.y = 0;
    const dishes = t.recipes.map((id) => `${recipe(id).emoji} ${tr(`recipe_${id}`)}`).join(', ');
    const forWhat = label(this.game, tr('neededFor', { dishes }), 26, C.muted, '700');
    forWhat.y = 56;
    this.head.addChild(title, forWhat);
    // What the recipes use, in portions: one chip per ingredient.
    const needs = Object.entries(t.needs);
    const perRow = 5;
    needs.forEach(([id, n], i) => {
      const chip = new Container();
      const icon = artIcon(this.game, 'prod', id, 52, product(id).emoji);
      icon.x = -22;
      const count = label(this.game, `×${n}`, 26, C.ink, '800');
      count.anchor.set(0, 0.5);
      count.x = 4;
      chip.addChild(icon, count);
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, needs.length - row * perRow);
      chip.position.set((i % perRow - (inRow - 1) / 2) * 124, 112 + row * 58);
      this.head.addChild(chip);
    });
    this.headH = 112 + Math.ceil(needs.length / perRow) * 58;

    this.grid = pantryGrid(this.game, save.pantry, save.day, 4, Object.keys(t.needs));
    this.hint = label(this.game, tr('pantryHint'), 26, C.terracotta, '800', { wordWrap: true, wordWrapWidth: 640, align: 'center' });
    const back = button(this.game, { label: tr('back'), width: 200, color: HEX.muted, onTap: () => void this.goBack() });
    back.x = -200;
    const go = button(this.game, { label: tr('toShop'), width: 360, color: HEX.terracotta, onTap: () => void this.goShop() });
    go.x = 110;
    this.buttons.addChild(back, go);
    this.addChild(this.head, this.grid, this.hint, this.buttons);
    this.grid.children.forEach((c, i) => void popIn(this.tweens, c as Container, 0.3, 0.05 + i * 0.03));
    this.game.markReady();
  }

  private async goBack(): Promise<void> {
    saveRun(null);
    const { CookbookScene } = await import('./cookbook.ts');
    void this.game.scenes.go(new CookbookScene());
  }

  private async goShop(): Promise<void> {
    const { ShopScene } = await import('./shop.ts');
    void this.game.scenes.go(new ShopScene(this.trip));
  }

  override update(dt: number): void {
    tickButtons(this, dt);
  }

  override resize(view: View): void {
    this.backdrop.layout(view);
    const cx = view.width / 2;
    const top = view.safe.top + 60;
    const bottom = view.height - view.safe.bottom;
    this.head.position.set(cx, top);
    const gridTop = top + this.headH + 20;
    const room = bottom - 230 - gridTop;
    const k = Math.min(1, room / Math.max(1, this.grid.height));
    fitScale(this.tweens, this.grid, k);
    this.grid.position.set(cx, gridTop);
    this.hint.position.set(cx, bottom - 185);
    this.buttons.position.set(cx, bottom - 80);
  }
}
