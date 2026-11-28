import { Container, Graphics, Text, type TextStyleOptions } from 'pixi.js';
import { Button, type ButtonOptions, type Game, setRestScale } from '@funfactory/kit2d';
import type { Tweens } from '@funfactory/core';
import { formatAmount } from './sim/prices.ts';
import { tr } from './sim/i18n.ts';

export let FONT = 'system-ui, -apple-system, sans-serif';

export async function loadFont(): Promise<void> {
  try {
    const face = new FontFace('Baloo 2', `url(${import.meta.env.BASE_URL}fonts/baloo2.ttf)`, { weight: '400 800' });
    document.fonts.add(await face.load());
    FONT = '"Baloo 2", system-ui, sans-serif';
  } catch {
    /* system font */
  }
}

/** One warm palette for the whole game. */
export const C = {
  bg: 0xf7efe2,
  bgDeep: 0xefe2cf,
  ink: 0x4a3a2e,
  muted: 0x8c7a68,
  card: 0xfffaf2,
  line: 0xe3d4bf,
  sage: 0x7fae7a,
  terracotta: 0xe07a5f,
  mustard: 0xf2c14e,
  berry: 0xc65b7c,
  sky: 0x8fc3d6,
  kraft: 0xcfa874,
  kraftDark: 0xa98250,
  kraftLight: 0xe4c79b,
  promo: 0xffd23f,
  danger: 0xd9534f,
} as const;

export const HEX = {
  sage: '#7fae7a',
  terracotta: '#e07a5f',
  mustard: '#e8b23a',
  ink: '#4a3a2e',
  cream: '#fffaf2',
  muted: '#b9a88f',
} as const;

export function label(game: Game, text: string, size: number, color: number = C.ink, weight: TextStyleOptions['fontWeight'] = '700', extra: Partial<TextStyleOptions> = {}): Text {
  return new Text({
    text,
    style: { fontFamily: FONT, fontSize: size, fontWeight: weight, fill: color, ...extra },
    anchor: 0.5,
    resolution: game.pixelRatio,
  });
}

/** Emoji at a crisp resolution (placeholder product art). */
export function emoji(game: Game, char: string, size: number): Text {
  return new Text({ text: char, style: { fontFamily: 'system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif', fontSize: size }, anchor: 0.5, resolution: game.pixelRatio * 1.5 });
}

export function card(w: number, h: number, color: number = C.card, radius = 28, shadow = true): Graphics {
  const g = new Graphics();
  if (shadow) g.roundRect(-w / 2, -h / 2 + 6, w, h, radius).fill({ color: C.ink, alpha: 0.1 });
  g.roundRect(-w / 2, -h / 2, w, h, radius).fill({ color });
  return g;
}

export function button(game: Game, opts: ButtonOptions): Button {
  return new Button({ fontFamily: FONT, resolution: game.pixelRatio, height: 104, radius: 30, fontSize: 40, ...opts });
}

export const money = (grosze: number): string => tr('money', { v: formatAmount(grosze) });

/** Scales a card to fit the screen; also the scale its pop-in and squash animations return to. */
export function fitScale(tweens: Tweens, c: Container, k: number): void {
  tweens.killOf(c.scale);
  setRestScale(c, k);
}

/** Ticks every Button in a container tree (kit2d buttons need a tick for their spring). */
export function tickButtons(root: Container, dt: number): void {
  for (const child of root.children) {
    if (child instanceof Button) child.tick(dt);
    else if (child.children.length) tickButtons(child as Container, dt);
  }
}
