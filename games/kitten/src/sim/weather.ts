export const VIEWS = ['garden', 'garden-night', 'garden-sunset', 'garden-rain', 'garden-snow', 'snow-sun', 'snow-night', 'snow-sunset', 'spring', 'autumn', 'autumn-night'] as const;
export type View = (typeof VIEWS)[number];
export type Falling = 'rain' | 'snow' | 'leaves' | 'petals' | 'fireflies';

export interface Sky {
  view: View;
  /** 0 at night, 1 in full daylight. */
  day: number;
  /** The sun shines into the room. */
  sunny: boolean;
  falling: Falling | null;
}

const smoothstep = (x: number, from: number, to: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** It rains or snows that day. Drawn once a day. */
export function isWet(now: Date): boolean {
  const draw = Math.abs(Math.sin((now.getFullYear() * 372 + now.getMonth() * 31 + now.getDate()) * 12.9898) * 43758.5453) % 1;
  return draw < (SEASONS[now.getMonth()] === 'winter' ? 0.45 : 0.2);
}

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
const SEASONS: readonly Season[] = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
export const seasonOf = (now: Date): Season => SEASONS[now.getMonth()]!;
const NIGHT: Record<Season, View> = { winter: 'snow-night', spring: 'garden-night', summer: 'garden-night', autumn: 'autumn-night' };
/** What is in the air when it neither rains nor snows. */
const DRIFT: Record<Season, Falling | null> = { winter: null, spring: 'petals', summer: null, autumn: 'leaves' };
const FINE: Record<Season, View> = { winter: 'snow-sun', spring: 'spring', summer: 'garden', autumn: 'autumn' };

/** Real time of day and season behind the window. The weather is drawn once a day. */
export function skyAt(now: Date): Sky {
  const hour = now.getHours() + now.getMinutes() / 60;
  const turn = Math.sin((((now.getMonth() * 30.4 + now.getDate()) - 80) / 365) * Math.PI * 2);
  const sunrise = 6.2 - 1.6 * turn;
  const sunset = 18.3 + 2.7 * turn;
  const day = smoothstep(hour, sunrise - 0.4, sunrise + 1) * (1 - smoothstep(hour, sunset - 0.8, sunset + 0.8));
  const season = seasonOf(now);
  const winter = season === 'winter';
  const wet = isWet(now);
  // Snow falls under the moon too.
  const air = wet && winter ? 'snow' : DRIFT[season];
  if (hour < sunrise - 0.2 || hour > sunset + 0.5) return { view: NIGHT[season], day, sunny: false, falling: season === 'summer' ? 'fireflies' : air };
  if (hour > sunset - 1) return { view: winter ? 'snow-sunset' : 'garden-sunset', day, sunny: false, falling: air };
  if (wet) return { view: winter ? 'garden-snow' : 'garden-rain', day, sunny: false, falling: winter ? 'snow' : 'rain' };
  return { view: FINE[season], day, sunny: true, falling: air };
}
