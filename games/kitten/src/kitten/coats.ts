/** Colours of the fur: the belly, the back, the stripes, and the eyes. The model itself is ginger. */
export const COATS = {
  ginger: null,
  silver: ['#f4f2f0', '#a3acba', '#5f6878', '#6d9b3a'],
  soot: ['#f6efe8', '#5a5058', '#2f282e', '#d99a1f'],
  snow: ['#fffaf5', '#fbeee0', '#ecd3bd', '#3f8fd0'],
  cocoa: ['#f3dfca', '#a26f4c', '#5e3a26', '#4f9aa8'],
  rose: ['#fff3ee', '#f2b8ae', '#d98a86', '#8b6fc0'],
} as const satisfies Record<string, readonly [string, string, string, string] | null>;
export type CoatId = keyof typeof COATS;
export const COAT_IDS = Object.keys(COATS) as CoatId[];
