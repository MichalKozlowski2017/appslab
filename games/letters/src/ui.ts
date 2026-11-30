import { Text, type TextStyleOptions } from 'pixi.js';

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
