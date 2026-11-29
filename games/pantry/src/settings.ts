/**
 * Settings: a small panel over the day screen (sound later). For now the art style under test, where the
 * prices come from and starting over from day one.
 */
import { Container, Graphics } from 'pixi.js';
import { haptics, type Tweens } from '@funfactory/core';
import { popIn, type Game } from '@funfactory/kit2d';
import { tr } from './sim/i18n.ts';
import { priceInfo } from './sim/prices.ts';
import { availableStyles, currentStyle, setStyle } from './art.ts';
import { persist, resetSave, save } from './state.ts';
import { sfx } from './sfx.ts';
import { button, C, card, HEX, label } from './ui.ts';

export interface SettingsActions {
  /** The style changed or the game started over: redraw the screen. */
  redraw: () => void;
  close: () => void;
}

export function settingsPanel(game: Game, tweens: Tweens, act: SettingsActions): Container {
  const p = new Container();
  const dim = new Graphics().rect(-2000, -2000, 4000, 4000).fill({ color: C.ink, alpha: 0.4 });
  dim.eventMode = 'static';
  dim.on('pointertap', act.close);
  const panel = card(600, 640, C.card, 40);
  panel.eventMode = 'static';
  const title = label(game, tr('settings'), 50, C.ink, '800');
  title.y = -240;

  const style = button(game, {
    label: tr('artStyle', { name: tr(`style_${currentStyle()}`) }),
    width: 460,
    height: 96,
    fontSize: 30,
    color: HEX.terracotta,
    onTap: async () => {
      const list = availableStyles();
      const next = list[(list.indexOf(currentStyle()) + 1) % list.length]!;
      await setStyle(next);
      save.artStyle = next;
      persist();
      act.redraw();
    },
  });
  style.y = -120;

  let armed = false;
  const reset = button(game, {
    label: tr('resetGame'),
    width: 460,
    height: 96,
    fontSize: 30,
    color: HEX.muted,
    onTap: () => {
      if (!armed) {
        // A second tap confirms: starting over throws away the piggy bank and the pantry.
        armed = true;
        reset.setLabel(tr('resetConfirm'));
        haptics.tap();
        sfx(game, 'nope');
        return;
      }
      resetSave();
      haptics.success();
      act.redraw();
    },
  });
  reset.y = 0;

  const pi = priceInfo();
  const prices = label(game, pi ? tr('pricesFrom', { source: pi.source, date: pi.updated }) : tr('pricesBundled'), 22, C.muted, '700');
  prices.y = 100;
  const close = button(game, { label: tr('close'), width: 300, color: HEX.sage, onTap: act.close });
  close.y = 210;
  p.addChild(dim, panel, title, style, reset, prices, close);
  p.position.set(game.view.width / 2, game.view.height / 2);
  void popIn(tweens, panel, 0.25);
  return p;
}
