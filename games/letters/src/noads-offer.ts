/**
 * The one-time "no ads" card (owner, 2026-12-02): after the third full-screen ad the player saw, before the game goes
 * on, a sheet asks once whether they would rather play without ads, always with the price. Never during a round: it
 * comes on a summary, right after the ad closed. Seen once (`progress.intro`), never again, also after a reset.
 */
import { Container, Graphics, Rectangle } from 'pixi.js';
import { haptics } from '@appslab/core';
import { popIn, type Scene, type View } from '@appslab/kit2d';
import { bannerHeight, buyNoAds, noAdsPrice, noAdsPriceNow } from './ads.ts';
import { markIntro } from './intro.ts';
import { sfx } from './sfx.ts';
import { tr } from './sim/i18n.ts';
import { NO_ADS_OFFER_ID } from './sim/progress.ts';
import { funnel } from './stats.ts';
import { button, C, fitText, text } from './ui.ts';
import { sketchFill, sketchRect } from './sketch.ts';

const CARD_W = 640;

/** The card on screen: `layout` from the scene's resize (rotation, split screen, the banner coming back). */
export interface NoAdsOffer {
  layout(view: View): void;
  /** Resolves when the player bought or said "not now". */
  finished: Promise<void>;
}

/**
 * Shows the card over the scene (a tap outside the card is a "not now", so the card never traps the player).
 * `under`: the scene's own elements, hidden while the card is open.
 */
export function showNoAdsOffer(scene: Scene, under: readonly Container[] = []): NoAdsOffer {
  markIntro(NO_ADS_OFFER_ID);
  funnel('offer', { at: 'card' });
  const res = scene.game.pixelRatio;
  const layer = new Container();
  const dim = new Graphics();
  dim.eventMode = 'static';
  layer.addChild(dim);

  const card = new Container();
  card.eventMode = 'static';
  const title = text(tr('noAdsOfferTitle'), 48, C.ink, res, { fontWeight: '800' });
  title.anchor.set(0.5, 0);
  title.position.set(0, 40);
  fitText(title, CARD_W - 80);
  const body = text(tr('noAdsOfferBody', { price: noAdsPriceNow() }), 30, C.ink, res, {
    fontWeight: '600',
    align: 'center',
    wordWrap: true,
    wordWrapWidth: CARD_W - 110,
    lineHeight: 40,
  });
  body.anchor.set(0.5, 0);
  body.position.set(0, title.y + title.height + 26);
  const note = text('', 24, C.muted, res, { fontWeight: '600', align: 'center', wordWrap: true, wordWrapWidth: CARD_W - 110 });
  note.anchor.set(0.5, 0);
  let busy = false;
  const buy = button(tr('noAdsBuyPrice', { price: noAdsPriceNow() }), res, () => void onBuy(), { width: 540, height: 100, color: '#e8742c', fontSize: 36 });
  const later = button(tr('noAdsLater'), res, () => close(), { width: 300, height: 88, color: '#e4e8ef', textColor: '#24324a', fontSize: 30 });
  buy.position.set(0, body.y + body.height + 90);
  note.position.set(0, buy.y + 62);
  // Room for two lines of the note ("pending", "failed") between the two buttons.
  later.position.set(0, buy.y + 190);
  const cardH = later.y + 84;
  const plate = new Graphics();
  sketchFill(plate, -CARD_W / 2, 0, CARD_W, cardH, { seed: 310, color: C.paper, r: 30, dx: 0, dy: 0, amp: 2 });
  sketchRect(plate, -CARD_W / 2, 0, CARD_W, cardH, { seed: 311, r: 30, width: 4, amp: 3 });
  card.addChild(plate, title, body, buy, note, later);
  layer.addChild(card);
  scene.addChild(layer);

  // The store's own price replaces the fixed one once it answers.
  void noAdsPrice().then((price) => {
    if (!price || buy.destroyed) return;
    buy.setLabel(tr('noAdsBuyPrice', { price }));
    body.text = tr('noAdsOfferBody', { price });
  });

  const layout = (view: View) => {
    if (layer.destroyed) return;
    dim.clear().rect(0, 0, view.width, view.height).fill({ color: C.ink, alpha: 0.45 });
    dim.hitArea = new Rectangle(0, 0, view.width, view.height);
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

  let done: () => void = () => {};
  const finished = new Promise<void>((resolve) => (done = resolve));
  dim.on('pointertap', () => close());
  layer.on('back', () => close());

  let closed = false;
  function close(): void {
    if (closed || busy) return;
    closed = true;
    for (const c of hidden) if (!c.destroyed) c.visible = true;
    sfx(scene.game.sound).ui();
    haptics.tap();
    scene.tweens.to(layer, { alpha: 0 }, { duration: 0.15 });
    scene.timers.after(0.16, () => {
      layer.destroy({ children: true });
      done();
    });
  }

  async function onBuy(): Promise<void> {
    if (busy) return;
    busy = true;
    const r = await buyNoAds('card');
    busy = false;
    if (layer.destroyed) return;
    if (r === 'bought') {
      sfx(scene.game.sound).key(1.4);
      haptics.success();
      close();
    } else if (r === 'pending' || r === 'failed') note.text = tr(r === 'pending' ? 'noAdsPending' : 'noAdsFailed');
  }

  return { layout, finished };
}
