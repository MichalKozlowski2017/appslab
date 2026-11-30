import { Container, Graphics, Text } from 'pixi.js';
import { popIn, Scene, type View } from '@appslab/kit2d';
import { product } from '../sim/catalog.ts';
import { tr } from '../sim/i18n.ts';
import { recipe, type Trip } from '../sim/recipes.ts';
import { runToResume, sameTrip, startRun } from '../sim/run.ts';
import { save, saveRun } from '../state.ts';
import { button, C, HEX, label, tickButtons } from '../ui.ts';
import { artIcon, Backdrop } from '../art.ts';

/** The shopping list built from the chosen recipes, on a sheet of paper. */
export class ListScene extends Scene {
  readonly id = 'list';
  private backdrop!: Backdrop;
  private readonly trip: Trip;
  private paper = new Container();
  private paperH = 0;
  private buttons = new Container();

  constructor(trip: Trip) {
    super();
    this.trip = trip;
  }

  override enter(): void {
    // Today's errand begins here (kept when the app is reopened on this screen).
    const run = runToResume(save.run, save.day);
    if (!run || !sameTrip(run.trip, this.trip)) saveRun(startRun(save.day, this.trip));
    this.backdrop = new Backdrop('street', 0.55);
    this.addChildAt(this.backdrop, 0);
    const t = this.trip;
    const w = 600;
    const content = new Container();
    let y = 40;
    const title = label(this.game, tr('shoppingList'), 48, C.ink, '800');
    title.y = y;
    content.addChild(title);
    y += 56;
    const dishes = t.recipes.map((id) => `${recipe(id).emoji} ${tr(`recipe_${id}`)}`).join(', ');
    const forWhom = t.neighbor ? `${tr(`neighbor_${t.neighbor}`)}: ${dishes}` : tr('listFor', { dishes });
    const sub = label(this.game, forWhom, 26, C.muted, '700', { wordWrap: true, wordWrapWidth: w - 60, align: 'center' });
    sub.anchor.set(0.5, 0);
    sub.y = y;
    content.addChild(sub);
    y += sub.height + 30;
    const rows: Container[] = [];
    for (const [id, n] of Object.entries(t.list)) {
      const row = new Container();
      const box = new Graphics().roundRect(-w / 2 + 36, -16, 32, 32, 8).stroke({ color: C.muted, width: 3 });
      const icon = artIcon(this.game, 'prod', id, 52, product(id).emoji);
      icon.x = -w / 2 + 110;
      const name = label(this.game, n > 1 ? `${tr(id)} ×${n}` : tr(id), 30, C.ink, '600');
      name.anchor.set(0, 0.5);
      name.x = -w / 2 + 150;
      row.addChild(box, icon, name);
      row.y = y;
      content.addChild(row);
      rows.push(row);
      y += 62;
    }
    if (t.has?.length) {
      // What the neighbour already has: icons only, no need to remember them.
      const has = new Container();
      const head = label(this.game, tr('neighborHas'), 24, C.muted, '700');
      head.anchor.set(0, 0.5);
      head.x = -w / 2 + 60;
      has.addChild(head);
      t.has.forEach((id, i) => {
        const icon = artIcon(this.game, 'prod', id, 44, product(id).emoji);
        icon.x = -w / 2 + 60 + head.width + 40 + i * 52;
        has.addChild(icon);
      });
      has.y = y + 10;
      content.addChild(has);
      y += 56;
    }
    y += 14;
    // No prices: the list is about remembering what to buy, not what it costs.
    const hint = label(this.game, tr('listMemo'), 24, C.sage, '700', { wordWrap: true, wordWrapWidth: w - 80, align: 'center' });
    hint.anchor.set(0.5, 0);
    hint.y = y;
    content.addChild(hint);
    y += hint.height + 40;

    this.paperH = y;
    const paper = new Graphics();
    paper.roundRect(-w / 2, 0, w, y, 18).fill({ color: 0xfffdf6 });
    // Ruled lines and a red margin, like a notepad page.
    for (let ly = 140; ly < y - 20; ly += 62) paper.rect(-w / 2 + 20, ly + 31, w - 40, 2).fill({ color: 0xd9e6f2 });
    paper.rect(-w / 2 + 84, 0, 2, y).fill({ color: 0xf0b9b0 });
    const shadow = new Graphics().roundRect(-w / 2 + 6, 8, w, y, 18).fill({ color: C.ink, alpha: 0.08 });
    this.paper.addChild(shadow, paper, content);
    this.addChild(this.paper, this.buttons);
    rows.forEach((r, i) => void popIn(this.tweens, r, 0.3, 0.1 + i * 0.05));

    const back = button(this.game, { label: tr('back'), width: 200, color: HEX.muted, onTap: () => void this.goBack() });
    back.x = -200;
    const go = button(this.game, { label: tr('gotIt'), width: 360, color: HEX.terracotta, onTap: () => void this.goShop() });
    go.x = 110;
    this.buttons.addChild(back, go);
    this.game.markReady();
  }

  private async goBack(): Promise<void> {
    // A changed mind: today's errand starts again from the day screen.
    saveRun(null);
    if (this.trip.kind === 'self') {
      const { CookbookScene } = await import('./cookbook.ts');
      void this.game.scenes.go(new CookbookScene());
    } else {
      const { DayScene } = await import('./day.ts');
      void this.game.scenes.go(new DayScene());
    }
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
    const top = view.safe.top + 30;
    const bottom = view.height - view.safe.bottom - 170;
    const k = Math.min(1, (bottom - top) / this.paperH);
    this.paper.scale.set(k);
    this.paper.position.set(view.width / 2, top);
    this.buttons.position.set(view.width / 2, view.height - view.safe.bottom - 80);
  }
}
