import { Container, Text } from 'pixi.js';
import { haptics } from '@funfactory/core';
import { dotTexture, idleBreath, Particles, popIn, pulse, Scene, type View } from '@funfactory/kit2d';
import { tr } from '../sim/i18n.ts';
import { NEIGHBOR_TIP, NEIGHBORS, recipe, type Trip } from '../sim/recipes.ts';
import { product } from '../sim/catalog.ts';
import { pantryProducts } from '../pantry-view.ts';
import { have } from '../sim/pantry.ts';
import { sfx } from '../sfx.ts';
import { persist, save } from '../state.ts';
import { button, C, emoji, HEX, label, money, tickButtons } from '../ui.ts';
import { artIcon, Backdrop } from '../art.ts';

/**
 * End of the day: the dish is ready, the neighbour thanks you, savings go to the piggy bank.
 * (A cooking mini-game comes later; for now the dish simply appears.)
 */
export interface CookResult {
  /** Saved on promos (grosze). */
  saved: number;
  /** Paid extra at the corner shop (grosze). */
  extraCost: number;
  /** Every ingredient was there. */
  complete: boolean;
}

export class CookedScene extends Scene {
  readonly id = 'cooked';
  private backdrop!: Backdrop;
  private readonly trip: Trip;
  private readonly result: CookResult;
  private body = new Container();
  private buttons = new Container();
  private particles!: Particles;
  private title!: Text;

  constructor(trip: Trip, result: CookResult) {
    super();
    this.trip = trip;
    this.result = result;
  }

  override enter(): void {
    this.backdrop = new Backdrop('kitchen', 0.5);
    this.addChildAt(this.backdrop, 0);
    const t = this.trip;
    const tip = t.neighbor ? NEIGHBOR_TIP : 0;
    const net = this.result.saved - this.result.extraCost + tip;
    save.piggy = Math.max(0, save.piggy + net);
    if (t.neighbor) save.neighborDishes[t.neighbor] = (save.neighborDishes[t.neighbor] ?? 0) + 1;
    save.day += 1;
    persist();

    this.particles = new Particles(dotTexture(this.game.app.renderer, 8), this.game.rng);
    this.title = label(this.game, tr('dishReady'), 72, C.ink, '800');
    this.body.addChild(this.title);
    this.title.y = -330;
    t.recipes.forEach((id, i) => {
      const dish = artIcon(this.game, 'dish', id, 230, recipe(id).emoji);
      dish.position.set((i - (t.recipes.length - 1) / 2) * 220, -150);
      this.body.addChild(dish);
      void popIn(this.tweens, dish, 0.5, 0.2 + i * 0.15);
      this.timers.after(0.8, () => idleBreath(this.tweens, dish, 0.04, 1.8));
    });
    const names = label(this.game, t.recipes.map((id) => tr(`recipe_${id}`)).join(tr('and')), 36, C.ink, '700');
    names.y = 0;
    this.body.addChild(names);

    const n = t.neighbor ? NEIGHBORS.find((x) => x.id === t.neighbor) : null;
    if (n) {
      const face = new Container();
      const who = artIcon(this.game, 'npc', n.id, 130, n.emoji);
      who.x = -30;
      const heart = emoji(this.game, '❤️', 56);
      heart.position.set(55, 20);
      face.addChild(who, heart);
      face.y = 110;
      const thanks = label(this.game, tr('neighborThanks', { name: tr(`neighbor_${n.id}`) }), 34, C.terracotta, '800');
      thanks.y = 200;
      const tipText = label(this.game, tr('tip', { v: money(tip) }), 26, C.sage, '800');
      tipText.y = 238;
      this.body.addChild(face, thanks, tipText);
      void popIn(this.tweens, face, 0.4, 0.7);
    } else {
      const enjoy = label(this.game, this.result.complete ? tr('enjoy') : tr('notQuite'), this.result.complete ? 44 : 30, C.terracotta, '800', { wordWrap: true, wordWrapWidth: 620, align: 'center' });
      enjoy.y = 80;
      this.body.addChild(enjoy);
      // What is left at home for the next days.
      const left = label(this.game, tr('leftInPantry'), 24, C.muted, '700');
      left.y = 140;
      const items = pantryProducts(save.pantry, save.day).slice(0, 8).map((id) => `${product(id).emoji}${have(save.pantry, id)}`).join('  ');
      const shelf = label(this.game, items || tr('pantryEmpty'), 30, C.ink, '700');
      shelf.y = 186;
      this.body.addChild(left, shelf);
    }
    if (this.result.extraCost > 0) {
      const extra = label(this.game, tr('extraCost', { v: money(this.result.extraCost) }), 24, C.danger, '700');
      extra.y = 240;
      this.body.addChild(extra);
    }
    const piggy = net >= 0 ? label(this.game, tr('savedToPiggy', { v: money(net) }), 32, C.sage, '800') : label(this.game, tr('fromPiggy', { v: money(-net) }), 32, C.danger, '800');
    piggy.y = 290;
    const total = label(this.game, tr('piggy', { v: money(save.piggy) }), 26, C.muted, '700');
    total.y = 336;
    this.body.addChild(piggy, total);
    this.timers.after(1.1, () => void pulse(this.tweens, piggy, 0.2, 0.3));

    const next = button(this.game, { label: tr('nextDay'), width: 360, color: HEX.terracotta, onTap: () => void this.nextDay() });
    next.x = 110;
    const menu = button(this.game, { label: tr('menu'), width: 200, color: HEX.muted, onTap: () => void this.menu() });
    menu.x = -200;
    this.buttons.addChild(menu, next);
    this.addChild(this.body, this.particles.view, this.buttons);

    sfx(this.game, 'done');
    haptics.success();
    this.timers.after(0.3, () =>
      this.particles.burst(this.game.view.width / 2, this.body.y - 150, {
        count: 70,
        speed: [200, 700],
        life: [0.7, 1.4],
        scale: [0.5, 1.1],
        gravity: 700,
        colors: [C.terracotta, C.mustard, C.sage, C.sky, C.berry],
      }),
    );
    this.game.markReady();
  }

  private async nextDay(): Promise<void> {
    const { DayScene } = await import('./day.ts');
    void this.game.scenes.go(new DayScene());
  }

  private async menu(): Promise<void> {
    const { MenuScene } = await import('./menu.ts');
    void this.game.scenes.go(new MenuScene());
  }

  override update(dt: number): void {
    tickButtons(this, dt);
    this.particles.update(dt);
  }

  override resize(view: View): void {
    this.backdrop.layout(view);
    const top = view.safe.top;
    const bottom = view.height - view.safe.bottom;
    const k = Math.min(1, (bottom - top - 200) / 760);
    this.body.scale.set(k);
    this.body.position.set(view.width / 2, top + 60 + 380 * k);
    this.buttons.position.set(view.width / 2, bottom - 80);
  }
}
