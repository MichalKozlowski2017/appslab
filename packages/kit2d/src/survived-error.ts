const MAX_REPEATS = 3;
const MAX_TOTAL = 100;
const seen = new Map<string, number>();
let total = 0;

/**
 * Reports an error the game survives (frame logic, scene change) without stopping it:
 * `console.error` (the playtest `pnpm shot` fails on it) and a window `error` event (Game restarts its ticker).
 * Capped per message, so a scene that throws every frame does not hide a different error that comes later.
 */
export function reportSurvivedError(e: unknown): void {
  const message = e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e);
  const key = e instanceof Error ? `${e.name}: ${e.message}` : message;
  const count = (seen.get(key) ?? 0) + 1;
  seen.set(key, count);
  if (count > MAX_REPEATS || total >= MAX_TOTAL) return;
  total++;
  console.error(e);
  if (count === MAX_REPEATS) console.warn(`Further repeats of this error are not reported: ${key}`);
  window.dispatchEvent(new ErrorEvent('error', { message, error: e }));
}
