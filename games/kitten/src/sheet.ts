import { element, icon } from './hud.ts';

export interface Card {
  /** Without an icon it shows a colour swatch. */
  icon?: string;
  /** Instead of the icon. */
  photo?: string;
  title: string;
  text?: string;
  /** In the corner: how many are left, or the price. */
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
  pick?(): void;
}

let open: HTMLElement | null = null;
let scrolled = 0;

/** Cards to choose from, sliding in from the bottom. Choosing one closes the sheet. Groups with an icon get a button at the top. `again` opens it where the last one was scrolled to, `dismissed` hears that the player chose nothing. */
export function showSheet(title: string, groups: { label?: string; icon?: string; cards: Card[] }[], again = false, dismissed?: () => void): void {
  open?.remove();
  const close = () => {
    scrolled = panel.scrollTop;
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
  for (const { label, icon: sign, cards } of groups) {
    const heading = element('p', '', label ?? '');
    if (label) panel.append(heading);
    if (sign) {
      const jump = element('button', '', icon(sign, label));
      jump.addEventListener('click', () => panel.scrollTo({ top: heading.offsetTop - jumps.offsetHeight - 4, behavior: 'smooth' }));
      jumps.append(jump);
      shelves.push([heading, jump]);
    }
    const grid = element('div', 'cards');
    for (const card of cards) {
      const swatch = element('i', '');
      swatch.style.background = card.swatch ?? '';
      const picture = card.photo ? Object.assign(element('img', 'photo'), { src: card.photo, alt: '' }) : card.icon ? icon(card.icon) : swatch;
      const button = element('button', card.chosen ? 'chosen' : '', picture, element('b', '', card.title));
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
      if (card.badge) button.append(element('em', '', ...(card.coin ? [icon('button-coin')] : []), card.badge));
      button.disabled = card.off ?? false;
      const { pick } = card;
      if (pick) {
        button.addEventListener('click', () => {
          close();
          pick();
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
  const sheet = element('div', 'sheet', panel);
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) dismiss();
  });
  open = sheet;
  document.body.append(sheet);
  // Two styles in a row, so the panel slides in.
  sheet.getBoundingClientRect();
  sheet.classList.add('shown');
  if (again) panel.scrollTop = scrolled;
  mark();
}

/** The part of the screen it covers, 0..1. */
export function sheetHeight(): number {
  return open ? open.firstElementChild!.getBoundingClientRect().height / innerHeight : 0;
}

export function hideSheet(): void {
  open?.remove();
  open = null;
}

/** The player goes back without choosing. True when there was a sheet. */
export function dismissSheet(): boolean {
  const shown = open !== null;
  open?.querySelector<HTMLElement>('.shut')!.click();
  return shown;
}
