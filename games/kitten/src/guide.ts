import { element, HAND, icon } from './hud.ts';
import { type Actor, type Guide, type GuideId, GUIDES, type Step } from './guides.ts';
import type { CoatId } from './kitten/coats.ts';
import { tx } from './locales/index.ts';

/** The touch that opened it is not an answer. */
const TOO_SOON = 350;

let open: HTMLElement | null = null;

/** The world waits while somebody reads. */
export const explaining = (): boolean => open !== null;

let read: () => void = () => {};

/** Something more important came: it was not read. */
export function hideGuide(): void {
  open?.remove();
  open = null;
}

/** The player has read it. False when there was none. */
export function closeGuide(): boolean {
  if (!open) return false;
  hideGuide();
  read();
  return true;
}

/** A little play that shows what to do, with the player's own kitten in it, and a few words under pictures. */
export function showGuide(id: GuideId, coat: CoatId, first: boolean, done: () => void): void {
  hideGuide();
  read = done;
  const { icons, color, seconds, cast }: Guide = GUIDES[id];
  const [title, ...lines] = tx.guides[id];
  const scene = element('div', 'scene', element('div', '', ...cast.flatMap((actor) => [act(actor, coat, seconds), ...taps(actor, seconds)])));
  scene.style.setProperty('--sky', color);
  const steps = element('div', 'steps', ...lines.map((line, i) => element('span', '', icon(icons[i]!), line)));
  const start = element('button', '', first ? tx.letsGo : tx.gotIt);
  const asked = performance.now();
  start.addEventListener('click', () => performance.now() - asked > TOO_SOON && closeGuide());
  open = element('div', 'guide', element('div', '', scene, element('strong', '', title), steps, start));
  open.setAttribute('role', 'dialog');
  document.body.append(open);
}

/** A ring spreads wherever the hand presses. */
function taps({ what, way }: Actor, seconds: number): HTMLElement[] {
  if (what !== '@hand') return [];
  const pressed = ([, , , size = 1]: Step) => size < 0.85;
  return way.filter((step, i) => pressed(step) && i > 0 && !pressed(way[i - 1]!)).map(([at, x, y]) => {
    const ring = element('i', 'tap');
    const frame = (offset: number, scale: number, opacity: number) => ({ offset, opacity, transform: `translate(${x}px, ${y}px) scale(${scale})` });
    ring.animate([frame(0, 0.2, 0), frame(at, 0.2, 0), frame(at + 0.01, 0.3, 1), frame(Math.min(0.99, at + 0.6 / seconds), 1, 0), frame(1, 1, 0)], { duration: seconds * 1000, iterations: Infinity });
    return ring;
  });
}

const LIGHTS = new Set(['glow', 'film', 'dot']);

function act({ what, size, way, steady }: Actor, coat: CoatId, seconds: number): HTMLElement {
  const name = what.slice(1);
  let actor: HTMLElement;
  if (!what.startsWith('@')) actor = icon(what);
  else if (LIGHTS.has(name)) actor = element('i', name);
  else if (name === 'hand') {
    actor = element('i', name);
    actor.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${HAND}</svg>`;
  } else actor = Object.assign(element('img', ''), { src: `art/coats/${name}-${coat}.webp`, alt: '' });
  Object.assign(actor.style, { width: `${size}px`, height: `${size}px`, margin: `${-size / 2}px` });
  actor.animate(
    way.map(([offset, x, y, scale = 1, turn = 0, opacity = 1]) => ({ offset, opacity, transform: `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${scale})`, easing: steady ? 'linear' : 'ease-in-out' })),
    { duration: seconds * 1000, iterations: Infinity },
  );
  return actor;
}
