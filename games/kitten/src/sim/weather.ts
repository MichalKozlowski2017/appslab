export const VIEWS = ['garden', 'garden-night', 'garden-sunset', 'garden-rain', 'garden-snow'] as const;
export type View = (typeof VIEWS)[number];

export interface Sky { view: View; /** 0 at night, 1 in full daylight. */ day: number }

const smoothstep = (x: number, from: number, to: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Real time of day and season behind the window. The weather is drawn once a day. */
export function skyAt(now: Date): Sky {
  const hour = now.getHours() + now.getMinutes() / 60;
  const season = Math.sin((((now.getMonth() * 30.4 + now.getDate()) - 80) / 365) * Math.PI * 2);
  const sunrise = 6.2 - 1.6 * season;
  const sunset = 18.3 + 2.7 * season;
  const day = smoothstep(hour, sunrise - 0.4, sunrise + 1) * (1 - smoothstep(hour, sunset - 0.8, sunset + 0.8));
  if (hour < sunrise - 0.2 || hour > sunset + 0.5) return { view: 'garden-night', day };
  if (hour > sunset - 1) return { view: 'garden-sunset', day };
  const draw = Math.abs(Math.sin((now.getFullYear() * 372 + now.getMonth() * 31 + now.getDate()) * 12.9898) * 43758.5453) % 1;
  const winter = [11, 0, 1].includes(now.getMonth());
  if (draw < (winter ? 0.45 : 0.2)) return { view: winter ? 'garden-snow' : 'garden-rain', day };
  return { view: 'garden', day };
}
