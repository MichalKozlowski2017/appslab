/** Polyomino shapes on the bag grid: cells [x, y], y pointing down, normalised to start at 0. */
export type Shape = readonly (readonly [number, number])[];

export function normalize(shape: Shape): Shape {
  const minX = Math.min(...shape.map((c) => c[0]));
  const minY = Math.min(...shape.map((c) => c[1]));
  return shape
    .map(([x, y]) => [x - minX, y - minY] as const)
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** Quarter turn clockwise. */
export function rotate(shape: Shape): Shape {
  const h = Math.max(...shape.map((c) => c[1]));
  return normalize(shape.map(([x, y]) => [h - y, x] as const));
}

/** Shape after `turns` quarter turns clockwise. */
export function rotated(shape: Shape, turns: number): Shape {
  let s = normalize(shape);
  for (let i = 0; i < ((turns % 4) + 4) % 4; i++) s = rotate(s);
  return s;
}

export function bounds(shape: Shape): { w: number; h: number } {
  return { w: Math.max(...shape.map((c) => c[0])) + 1, h: Math.max(...shape.map((c) => c[1])) + 1 };
}

export const sameShape = (a: Shape, b: Shape): boolean => {
  const na = normalize(a);
  const nb = normalize(b);
  return na.length === nb.length && na.every((c, i) => c[0] === nb[i]?.[0] && c[1] === nb[i]?.[1]);
};

/** Distinct orientations (a square has one, a domino two). */
export function orientations(shape: Shape): number[] {
  const out: number[] = [];
  const seen: Shape[] = [];
  for (let t = 0; t < 4; t++) {
    const s = rotated(shape, t);
    if (seen.some((o) => sameShape(o, s))) continue;
    seen.push(s);
    out.push(t);
  }
  return out;
}
