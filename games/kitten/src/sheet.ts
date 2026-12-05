import { element, icon } from './hud.ts';
import { offer, pay, type Price, type Question } from './purchase.ts';

export interface Card {
  /** Without an icon it shows a colour swatch. */
  icon?: string;
  /** Instead of the icon. */
  photo?: string;
  title: string;
  text?: string;
  /** Paid with buttons: it asks first. */
  price?: Price;
  /** It asks this first, when there is no price. */
  question?: Question;
  /** In the corner, when there is no price: how many are left. */
  badge?: string;
  coin?: boolean;
  off?: boolean;
  chosen?: boolean;
  /** The swatch, a CSS background. */
  swatch?: string;
  /** How many stars it has, and how many there are. */
  stars?: readonly [number, number];
  /** A bar instead of a button, 0..1. */
  meter?: number;
  /** The sheet stays open: `pick` shows it again with what has changed. */
  stay?: boolean;
  pick?(): void;
}

let open: HTMLElement | null = null;
/** The card that brought the changes. */
let picked: { key: string; price: Price | undefined } | null = null;

/** Cards to choose from, sliding in from the bottom. Choosing one closes the sheet, unless it is one to `stay`. Groups with an icon get a button at the top. `again` changes the cards of the open sheet and nothing moves, `dismissed` hears that the player chose nothing. */
/** `pairs`: two cards in a row, for four answers. */
export function showSheet(title: string, groups: { label?: string; icon?: string; pairs?: boolean; cards: Card[] }[], again = false, dismissed?: () => void): void {
  const last = again ? open : null;
  if (!last) open?.remove();
  const sheet = last ?? element('div', 'sheet');
  const close = () => {
    sheet.classList.remove('shown');
    sheet.addEventListener('transitionend', () => sheet.remove(), { once: true });
    if (open === sheet) open = null;
  };
  const panel = element('div', 'panel');
  const shut = element('button', 'shut', '×');
  const dismiss = () => {
    close();
    dismissed?.();
  };
  shut.addEventListener('click', dismiss);
  panel.append(shut, element('strong', '', title));
  const jumps = element('div', 'jumps');
  if (groups.some((g) => g.icon)) panel.append(jumps);
  const shelves: [HTMLElement, HTMLElement][] = [];
  let fresh: { button: HTMLElement; cost: number } | null = null;
  for (const { label, icon: sign, pairs, cards } of groups) {
    const heading = element('p', '', label ?? '');
    if (label) panel.append(heading);
    if (sign) {
      const jump = element('button', '', icon(sign, label));
      jump.addEventListener('click', () => panel.scrollTo({ top: heading.offsetTop - jumps.offsetHeight - 4, behavior: 'smooth' }));
      jumps.append(jump);
      shelves.push([heading, jump]);
    }
    const grid = element('div', pairs ? 'cards pairs' : 'cards');
    for (const card of cards) {
      const swatch = element('i', '');
      swatch.style.background = card.swatch ?? '';
      const show = () => (card.photo ? Object.assign(element('img', 'photo'), { src: card.photo, alt: '' }) : card.icon ? icon(card.icon) : (swatch.cloneNode() as HTMLElement));
      const button = element('button', card.chosen ? 'chosen' : '', show(), element('b', '', card.title));
      if (card.meter !== undefined) {
        const bar = element('u', '');
        bar.style.setProperty('--fill', `${Math.round(card.meter * 100)}%`);
        bar.style.setProperty('--bar', card.coin ? '#f5a93b' : card.meter < 0.34 ? '#f2604f' : card.meter < 0.6 ? '#f5a93b' : '#58b48a');
        button.append(bar);
      }
      if (card.stars) {
        const row = element('span', 'stars');
        for (let i = 0; i < card.stars[1]; i++) row.append(Object.assign(icon('star'), { className: i < card.stars[0] ? '' : 'missing' }));
        button.append(row);
      }
      if (card.text) button.append(element('small', '', card.text));
      const { pick, price } = card;
      const badge = price ? String(price.cost) : card.badge;
      if (badge) button.append(element('em', '', ...(price || card.coin ? [icon('button-coin')] : []), badge));
      button.disabled = card.off || (price !== undefined && price.left < 0);
      const key = `${label}/${card.title}`;
      if (picked?.key === key) {
        button.classList.add(picked.price ? 'bought' : 'picked');
        fresh = { button, cost: picked.price?.cost ?? 0 };
      }
      if (pick) {
        const choose = () => {
          if (!card.stay) close();
          picked = card.stay ? { key, price } : null;
          pick();
          picked = null;
        };
        button.addEventListener('click', () => {
          const asked = price ?? card.question;
          if (!asked) return choose();
          const text = card.text || (card.swatch && label);
          sheet.append(offer({ picture: show(), title: card.title, price: asked, ...(text ? { text } : {}) }, choose));
        });
      } else button.classList.add('fact');
      grid.append(button);
    }
    panel.append(grid);
  }
  const mark = () => {
    const line = panel.scrollTop + jumps.offsetHeight + 60;
    const at = panel.scrollTop + panel.clientHeight > panel.scrollHeight - 4 ? shelves.length - 1 : shelves.filter(([heading]) => heading.offsetTop < line).length - 1;
    shelves.forEach(([, jump], i) => jump.classList.toggle('on', i === Math.max(0, at)));
  };
  panel.addEventListener('scroll', mark);
  // A finger that opened the sheet from the room still sends a click when it goes up: only one that began here counts.
  let pressed = false;
  sheet.onpointerdown = (e) => (pressed = e.target === sheet);
  sheet.onclick = (e) => {
    if (pressed && e.target === sheet) dismiss();
  };
  if (last) {
    const before = last.firstElementChild!;
    const { scrollTop } = before;
    // Without a blink of empty pictures.
    for (const img of panel.querySelectorAll('img')) img.decoding = 'sync';
    before.replaceWith(panel);
    panel.scrollTop = scrollTop;
  } else {
    sheet.append(panel);
    open = sheet;
    document.body.append(sheet);
    // Two styles in a row, so the panel slides in.
    sheet.getBoundingClientRect();
    sheet.classList.add('shown');
  }
  mark();
  if (fresh?.cost) pay(fresh.button, fresh.cost);
}

/** A button with an "i" at the top of the open sheet. */
export function offerHelp(label: string, show: () => void): void {
  const help = element('button', 'help', 'i');
  help.ariaLabel = label;
  help.addEventListener('click', show);
  open?.firstElementChild!.prepend(help);
}

/** The part of the screen it covers, 0..1. */
export function sheetHeight(): number {
  return open ? open.firstElementChild!.getBoundingClientRect().height / innerHeight : 0;
}

export function hideSheet(): void {
  open?.remove();
  open = null;
}

/** The player goes back without choosing, first from the question about the price. True when there was a sheet. */
export function dismissSheet(): boolean {
  const question = open?.querySelector('.offer');
  if (question) {
    question.remove();
    return true;
  }
  const shown = open !== null;
  open?.querySelector<HTMLElement>('.shut')!.click();
  return shown;
}
