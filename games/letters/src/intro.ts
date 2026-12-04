/**
 * First-time cards: the rules of a mode on a sheet of paper, shown once before the player first plays it (a new
 * player must know what scores before the clock runs: owner-28). Seen ids live in the save (`progress.intro`).
 */
import { Container, Graphics, Rectangle } from 'pixi.js';
import { haptics } from '@appslab/core';
import { popIn, type Scene, type View } from '@appslab/kit2d';
import { bannerHeight } from './ads.ts';
import { tr } from './sim/i18n.ts';
import { INTRO_LINES, type IntroId, introVars } from './sim/intro.ts';
import { persist, progress } from './state.ts';
import { button, C, fitText, text } from './ui.ts';
import { sketchEllipse, sketchFill, sketchRect } from './sketch.ts';

export type { IntroId };

const CARD_W = 640;

export const introSeen = (id: string): boolean => progress.intro.includes(id);

export function markIntro(id: string): void {
  if (introSeen(id)) return;
  progress.intro = [...progress.intro, id];
  persist();
}

/** A card on screen: lay it out again when the view changes (rotation, split screen). */
export interface IntroCard {
  layout(view: View): void;
}

/**
 * Shows the card of `id` over the scene (a dim layer takes every tap; a tap outside the card is a "go" too, so the
 * card can never trap the player) and calls `onGo` when the player is ready. Returns null when the card was seen
 * already: then `onGo` is not called and the caller goes on itself. `under`: the scene's own elements behind the card,
 * hidden while it is open (they showed through the dim around its edges). `onBack`: "back" on Android closed the card
 * without playing, so it counts as not seen.
 */
export function showIntro(scene: Scene, id: IntroId, onGo: () => void, under: readonly Container[], onBack: () => void): IntroCard | null {
  if (introSeen(id)) return null;
  const res = scene.game.pixelRatio;
  const vars = introVars();
  const layer = new Container();
  const dim = new Graphics();
  dim.eventMode = 'static';
  dim.on('pointertap', () => close());
  layer.addChild(dim);

  const card = new Container();
  card.eventMode = 'static';
  const title = text(tr(`intro_${id}_title`), 52, C.ink, res, { fontWeight: '800' });
  title.anchor.set(0.5, 0);
  title.position.set(0, 34);
  fitText(title, CARD_W - 80);
  const body = new Container();
  let y = 0;
  for (let n = 1; n <= INTRO_LINES[id]; n++) {
    const line = text(tr(`intro_${id}_${n}`, vars), 30, C.ink, res, { fontWeight: '600', wordWrap: true, wordWrapWidth: CARD_W - 150, lineHeight: 40 });
    line.position.set(-CARD_W / 2 + 112, y);
    // A number circled in blue pen at the start of each rule.
    const num = text(String(n), 28, C.accent, res, { fontWeight: '800' });
    num.anchor.set(0.5);
    num.position.set(-CARD_W / 2 + 70, y + 20);
    const ring = sketchEllipse(new Graphics(), num.x, num.y + 2, 22, 22, { seed: 300 + n, color: C.accent, width: 3, amp: 1.5 });
    body.addChild(ring, num, line);
    y += line.height + 22;
  }
  body.position.set(0, title.y + title.height + 30);
  const go = button(tr('introGo'), res, () => close(), { width: 440, height: 100, fontSize: 40 });
  const cardH = body.y + y + 150;
  go.position.set(0, cardH - 84);
  const plate = new Graphics();
  sketchFill(plate, -CARD_W / 2, 0, CARD_W, cardH, { seed: 290, color: C.paper, r: 30, dx: 0, dy: 0, amp: 2 });
  sketchRect(plate, -CARD_W / 2, 0, CARD_W, cardH, { seed: 291, r: 30, width: 4, amp: 3 });
  card.addChild(plate, title, body, go);
  layer.addChild(card);
  scene.addChild(layer);

  const layout = (view: View) => {
    dim.clear().rect(0, 0, view.width, view.height).fill({ color: C.ink, alpha: 0.45 });
    dim.hitArea = new Rectangle(0, 0, view.width, view.height);
    // A short view (iPad in portrait is 720 x 960 units) shrinks the card so the button stays on screen.
    const room = view.height - view.safe.top - view.safe.bottom - bannerHeight() - 40;
    const scale = Math.min(1, room / cardH);
    card.scale.set(scale);
    card.position.set(view.width / 2, Math.max(view.safe.top + 20, (view.height - cardH * scale) / 2));
  };
  layout(scene.game.view);
  const hidden = under.filter((c) => c.visible);
  for (const c of hidden) c.visible = false;
  void popIn(scene.tweens, card, 0.4);
  haptics.tap();

  layer.on('back', () => close(false));
  let closed = false;
  function close(go = true): void {
    if (closed) return;
    closed = true;
    for (const c of hidden) if (!c.destroyed) c.visible = true;
    if (go) markIntro(id);
    haptics.tap();
    scene.tweens.to(layer, { alpha: 0 }, { duration: 0.15 });
    scene.timers.after(0.16, () => {
      layer.destroy({ children: true });
      if (go) onGo();
      else onBack();
    });
  }
  return { layout: (view) => !layer.destroyed && layout(view) };
}
