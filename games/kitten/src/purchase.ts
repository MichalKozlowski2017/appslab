import { element, icon } from './hud.ts';
import { tx } from './locales/index.ts';

export interface Price {
  cost: number;
  /** What stays in the purse. */
  left: number;
}

export interface Question {
  ask: string;
  yes: string;
  /** What the answer changes. */
  note: string;
}

export interface Offer {
  picture: HTMLElement;
  title: string;
  text?: string;
  /** Paid with buttons, or anything else that should not happen by accident. */
  price: Price | Question;
}

/** A second tap of the same finger is not an answer. */
const TOO_SOON = 350;
/** Until the buttons from the purse reach the card, the same as in the styles. */
const FLIGHT = 450;

/** A question before anything is paid for or lost. */
export function offer({ picture, title, text, price }: Offer, buy: () => void): HTMLElement {
  const asked = performance.now();
  const refuse = element('button', 'plain', tx.notNow);
  const { ask, yes, note } = 'ask' in price ? price : { ask: tx.buyThis, yes: tx.buy, note: tx.buttonsLeft(price.left) };
  const accept = element('button', '', yes, ...('cost' in price ? [icon('button-coin'), String(price.cost)] : []));
  const box = element('div', '', picture, element('p', '', ask), element('strong', '', title));
  if (text) box.append(element('small', '', text));
  box.append(element('div', 'row', refuse, accept), element('small', '', note));
  const veil = element('div', 'offer', box);
  const answer = (then?: () => void) => {
    if (performance.now() - asked < TOO_SOON) return;
    veil.remove();
    then?.();
  };
  refuse.addEventListener('click', () => answer());
  accept.addEventListener('click', () => answer(buy));
  veil.addEventListener('click', (e) => {
    if (e.target === veil) answer();
  });
  return veil;
}

/** Buttons fly from the purse to the card, and it sparkles. */
export function pay(card: HTMLElement, cost: number): void {
  const purse = middle(document.querySelector('.purse img')!);
  const goal = middle(card.querySelector('img, i')!);
  const coins = Math.min(8, 3 + Math.floor(cost / 6));
  for (let i = 0; i < coins; i++) {
    const side = (i % 2 ? 1 : -1) * (14 + i * 7);
    fly('button-coin', [
      { translate: at(purse), scale: 0.7 },
      { translate: at({ x: (purse.x + goal.x) / 2 + side, y: (purse.y + goal.y) / 2 - 30 }), scale: 1.1, rotate: '160deg', easing: 'ease-in' },
      { translate: at(goal), scale: 0.5, rotate: '340deg' },
    ], FLIGHT, i * 45);
  }
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    const reach = i % 2 ? 62 : 88;
    fly('star', [
      { translate: at(goal), scale: 0.2 },
      { translate: at({ x: goal.x + Math.cos(angle) * reach, y: goal.y + Math.sin(angle) * reach }), scale: 0.8, rotate: '90deg', easing: 'ease-in' },
      { translate: at({ x: goal.x + Math.cos(angle) * reach * 1.15, y: goal.y + Math.sin(angle) * reach + 26 }), scale: 0, rotate: '160deg' },
    ], 700, FLIGHT);
  }
}

function fly(sign: string, way: Keyframe[], duration: number, delay: number): void {
  const flying = Object.assign(icon(sign), { className: 'flying' });
  document.body.append(flying);
  flying.animate(way, { duration, delay, easing: 'ease-out' }).onfinish = () => flying.remove();
}

const at = ({ x, y }: { x: number; y: number }): string => `${x}px ${y}px`;

function middle(el: Element): { x: number; y: number } {
  const { left, top, width, height } = el.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}
