import { type Graphics, Text, type TextStyleOptions } from 'pixi.js';
import { Button } from '@appslab/kit2d';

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

/** Grey prototype palette: squared notebook paper and ink. */
export const C = {
  bg: 0xf4f1ea,
  paper: 0xfffdf7,
  grid: 0xdfe6ef,
  margin: 0xf2a5a5,
  ink: 0x24324a,
  muted: 0x8a93a3,
  faint: 0xc3c9d3,
  accent: 0x2f6fde,
  active: 0xfff4c2,
  key: 0xffffff,
  keyDown: 0xd5dbe5,
  keySpecial: 0xc9d1dd,
  keyboardBg: 0xd9dee6,
  danger: 0xe2473b,
  stamps: [0xc58a52, 0x8fa1b8, 0xe9b022] as const,
};

export function text(value: string, size: number, color: number, resolution: number, extra: Partial<TextStyleOptions> = {}): Text {
  return new Text({
    text: value,
    style: { fontFamily: FONT, fontSize: size, fontWeight: '700', fill: color, ...extra },
    resolution,
  });
}

/** Sound of every game button (set once in main; kit2d Button already gives the haptic). */
let buttonSound: () => void = () => {};
export function setButtonSound(play: () => void): void {
  buttonSound = play;
}

/** A game button in the game font (kit2d Button: spring press, shadow, haptic) with the button sound. */
export function button(
  label: string,
  resolution: number,
  onTap: () => void,
  opts: { width?: number; height?: number; color?: string; textColor?: string; fontSize?: number } = {},
): Button {
  return new Button({
    label,
    width: opts.width ?? 520,
    height: opts.height ?? 116,
    color: opts.color ?? '#2f6fde',
    textColor: opts.textColor ?? '#ffffff',
    fontFamily: FONT,
    fontSize: opts.fontSize ?? 44,
    resolution,
    onTap: () => {
      buttonSound();
      onTap();
    },
  });
}

/** Squared notebook paper with a red margin, drawn in code (the art style can replace it). */
export function drawPaper(g: Graphics, width: number, height: number): void {
  g.clear().rect(0, 0, width, height).fill({ color: C.paper });
  for (let x = 36; x < width; x += 36) g.moveTo(x, 0).lineTo(x, height);
  for (let y = 36; y < height; y += 36) g.moveTo(0, y).lineTo(width, y);
  g.stroke({ color: C.grid, width: 2 });
  g.moveTo(28, 0).lineTo(28, height).stroke({ color: C.margin, width: 3 });
}
