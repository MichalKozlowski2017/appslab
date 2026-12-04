/**
 * Every moment in a save with its path, found by its look: milliseconds since 1970, or text that starts with a date
 * ("2026-12-04"). Tests use it to see that no date stays in the future after the phone clock is set back, so a new
 * field is checked without anybody remembering it. Pattern: templates/game/src/sim/clock.test.ts.
 */
export function moments(value: unknown, path = 'save'): [path: string, at: number][] {
  if (typeof value === 'number') return value > 1e12 ? [[path, value]] : [];
  if (typeof value === 'string') return /^\d{4}-\d\d-\d\d/.test(value) ? [[path, Date.parse(value.slice(0, 10))]] : [];
  return value && typeof value === 'object' ? Object.entries(value).flatMap(([key, v]) => moments(v, `${path}.${key}`)) : [];
}
