import { type Graphics, Text, type TextStyleOptions } from 'pixi.js';
import { SketchButton } from './sketch.ts';

export type UiButton = SketchButton;

export let FONT = 'system-ui, -apple-system, sans-serif';

/** The game font: Shantell Sans, a hand-drawn variable font with clear Polish letters (owner's pick, 2026-12-01). */
export async function loadFont(): Promise<void> {
  try {
    const face = new FontFace('Shantell Sans', `url(${import.meta.env.BASE_URL}fonts/shantell-sans.ttf)`, { weight: '300 800' });
    document.fonts.add(await face.load());
    FONT = '"Shantell Sans", system-ui, sans-serif';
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
  keyDown: 0xffd84a,
  keySpecial: 0xe3e0d6,
  keyboardBg: 0xf5f0e4,
  danger: 0xe2473b,
  stamps: [0xc58a52, 0x8fa1b8, 0xe9b022] as const,
  /** Darker stamp colours for ink on paper (text and rings stay readable). */
  stampInk: [0xa0581f, 0x45607f, 0xb88200] as const,
};

export function text(value: string, size: number, color: number, resolution: number, extra: Partial<TextStyleOptions> = {}): Text {
  return new Text({
    text: value,
    style: { fontFamily: FONT, fontSize: size, fontWeight: '700', fill: color, ...extra },
    resolution,
  });
}

/** Shrinks a text that is wider than `maxWidth` (long translations, long variable labels). */
export function fitText(t: Text, maxWidth: number): Text {
  t.scale.set(1);
  if (t.width > maxWidth) t.scale.set(maxWidth / t.width);
  return t;
}

/** Sound of every game button (set once in main; kit2d Button already gives the haptic). */
let buttonSound: () => void = () => {};
export function setButtonSound(play: () => void): void {
  buttonSound = play;
}

/** A doodled game button in the game font (spring press, haptic) with the button sound. */
export function button(
  label: string,
  resolution: number,
  onTap: () => void,
  opts: { width?: number; height?: number; color?: string; textColor?: string; fontSize?: number } = {},
): SketchButton {
  return new SketchButton({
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
