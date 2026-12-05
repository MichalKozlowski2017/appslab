import { haptics } from '@appslab/core';
import { type CoatId, COAT_IDS } from './kitten/coats.ts';
import { tx } from './locales/index.ts';
import type { RoomId } from './sim/home.ts';
import type { Need } from './sim/life.ts';
import type { Reaction } from './sim/story.ts';

/** What the buttons at the bottom do, room by room. */
export const TOOLS = {
  bath: ['scoop', 'wash', 'brush', 'clipper', 'heal'],
  kitchen: ['feed', 'treat', 'tricks', 'fish'],
  living: ['wand', 'laser', 'ball', 'easel', 'basket'],
  bedroom: ['mouse', 'hide', 'cups', 'lamp'],
  balcony: ['garden', 'bubbles', 'hurdles', 'wheel'],
} as const satisfies Record<RoomId, readonly string[]>;
export type ToolId = (typeof TOOLS)[RoomId][number];

export const ICONS: Record<ToolId, string> = {
  scoop: 'scoop', wash: 'shampoo', brush: 'brush', heal: 'stethoscope', feed: 'bowl', treat: 'treats', tricks: 'paw',
  wand: 'wand', laser: 'laser', ball: 'ball', basket: 'basket', mouse: 'mouse', hide: 'carton', lamp: 'lamp', garden: 'watering-can', bubbles: 'bubble-bottle', fish: 'fish', cups: 'cup', wheel: 'wheel', clipper: 'clipper', easel: 'easel', hurdles: 'hurdle',
};
const ROOM_ICONS: Record<RoomId, string> = { bath: 'bathtub', kitchen: 'fridge', living: 'sofa', bedroom: 'bed', balcony: 'sunflower' };
export const NEED_ICONS: Record<Need, string> = { food: 'bowl', litter: 'litter-box', fun: 'wand', love: 'heart' };
const NEEDS = ['food', 'litter', 'fun', 'love'] as const;
/** Below this a need shows up by itself. */
const LOW = 0.34;
const READ_SECONDS = 9;

export const HAND = '<path d="M19 43c-4-5-9-9-12-14-2-3 2-6 5-4l5 4V9c0-5 7-5 7 0v12c0-4 7-4 7 0v2c0-4 6-3 6 1v2c0-3 6-3 6 1v7c0 6-4 9-5 12z" fill="#fff" stroke="#8a5136" stroke-width="2.500" stroke-linejoin="round"/>';
const CHOICES: Record<Reaction, string> = { cuddle: 'heart', play: 'ball', take: 'basket' };

export function icon(name: string, alt = ''): HTMLImageElement {
  const img = document.createElement('img');
  Object.assign(img, { src: `art/icons/${name}.webp`, alt, draggable: false });
  return img;
}

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  if (el instanceof HTMLButtonElement) el.type = 'button';
  el.append(...children);
  return el;
}

export interface HudActions { use(tool: ToolId): void; go(room: RoomId): void; needs(): void; shop(): void; finish(): void; camera(): void; help(): void; snap(): void; answer(reaction: Reaction): void }

/** Buttons of the room at the bottom, needs and the purse at the top, messages below them. Petting needs no button. */
export class Hud {
  private readonly tools = new Map<ToolId, HTMLElement>();
  private readonly tabs = new Map<RoomId, HTMLElement>();
  private readonly needs = new Map<Need, HTMLElement>();
  private readonly bar = element('div', 'tools');
  private readonly nav = element('nav', 'rooms');
  private readonly status = element('button', 'status');
  private readonly purse = element('button', 'purse');
  private readonly coins = element('b', '');
  private readonly wish = element('i', 'wish');
  private readonly note = element('div', 'note');
  private readonly ghost = element('div', 'ghost');
  private readonly gauges: HTMLElement[] = [];
  private readonly bubble = element('div', 'bubble');
  private readonly signs = new Map<string, HTMLElement>();
  private readonly finish = element('div', 'finish');
  private readonly camera = element('button', 'camera', icon('camera', tx.photo));
  private readonly help = element('button', 'help', 'i');
  /** What the photo will show. */
  private readonly finder = element('div', 'finder');
  private readonly inHand = element('div', 'in-hand');
  private carried: string | null = null;
  private hideNote = 0;
  private shrinkIn = 0;
  private hideBubble = 0;
  private cuddle: HTMLElement | null = null;
  /** The gift card comes back after other messages. */
  private asked: [string, string] | null = null;
  /** The kitten is not here to hear the answer. */
  waits = false;
  /** The room on the screen. */
  viewed: RoomId = 'living';

  private readonly answer: HudActions['answer'];

  constructor(actions: HudActions) {
    this.answer = actions.answer;
    for (const [room, tools] of Object.entries(TOOLS) as [RoomId, readonly ToolId[]][]) {
      const tab = element('button', '', icon(ROOM_ICONS[room]), element('span', '', tx.rooms[room]));
      tab.addEventListener('click', () => actions.go(room));
      this.tabs.set(room, tab);
      this.nav.append(tab);
      for (const id of tools) {
        if (this.tools.has(id)) continue;
        const tool = element('button', '', icon(ICONS[id]), element('span', '', tx.tools[id]));
        tool.addEventListener('click', () => {
          tool.classList.remove('nudge');
          actions.use(id);
        });
        this.tools.set(id, tool);
        this.bar.append(tool);
      }
    }
    for (const need of NEEDS) {
      const ring = element('i', '', icon(NEED_ICONS[need], tx.needs[need]));
      this.needs.set(need, ring);
      this.status.append(ring);
    }
    const face = element('i', 'face', icon('paw', tx.allNeeds));
    this.status.prepend(face, this.wish);
    this.status.addEventListener('click', actions.needs);
    this.purse.append(icon('button-coin', tx.shop), element('span', '', this.coins, element('small', '', tx.shopSign)));
    this.purse.addEventListener('click', actions.shop);
    this.note.setAttribute('role', 'status');
    this.ghost.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${HAND}</svg>`;
    const done = element('button', '', tx.done);
    done.addEventListener('click', actions.finish);
    const shutter = element('button', 'shutter');
    shutter.ariaLabel = tx.photo;
    shutter.addEventListener('click', actions.snap);
    this.finish.append(element('p', ''), done, shutter);
    this.camera.addEventListener('click', actions.camera);
    this.help.ariaLabel = tx.howTo;
    this.help.addEventListener('click', actions.help);
    document.body.append(this.bar, this.nav, this.status, this.purse, this.note, this.camera, this.help, this.finder, this.bubble, this.finish, this.inHand, this.ghost);
    this.setRoom('living');
  }

  setRoom(room: RoomId): void {
    this.viewed = room;
    for (const [id, tab] of this.tabs) tab.classList.toggle('on', id === room);
    for (const [id, tool] of this.tools) tool.hidden = !(TOOLS[room] as readonly ToolId[]).includes(id);
    this.bar.classList.toggle('full', TOOLS[room].length > 4);
  }

  /** While the player does one thing, only its hint and a way out are on the screen. */
  setTask(hint: string | null): void {
    document.body.classList.toggle('busy', hint !== null);
    if (hint !== null) this.finish.firstElementChild!.textContent = hint;
  }

  setCamera(on: boolean): void {
    document.body.classList.toggle('photo', on);
  }

  /** The part of the screen that gets into the photo. */
  get framed(): DOMRect {
    return this.finder.getBoundingClientRect();
  }

  /** Hide-and-seek: the rooms stay within reach. */
  setSearch(task: string | null): void {
    document.body.classList.toggle('seeking', task !== null);
    const [text, button] = this.finish.children;
    if (task !== null) text!.textContent = task;
    button!.textContent = task === null ? tx.done : tx.giveUp;
  }

  /** Points at a button until it is used. */
  nudge(tool: ToolId): void {
    this.tools.get(tool)!.classList.add('nudge');
  }

  setOn(tool: ToolId, on: boolean): void {
    this.tools.get(tool)!.classList.toggle('on', on);
  }

  /** A dot on the rooms where something waits for the player. */
  setCall(room: RoomId, on: boolean): void {
    this.tabs.get(room)!.classList.toggle('calls', on);
  }

  setCoins(count: number): void {
    const text = String(count);
    if (this.coins.textContent === text) return;
    const gain = count - Number(this.coins.textContent || count);
    if (gain !== 0) this.purse.animate([{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], 320);
    if (gain !== 0) {
      const change = element('span', gain > 0 ? 'gain' : 'gain loss', gain > 0 ? `+${gain}` : `−${-gain}`);
      this.purse.append(change);
      change.addEventListener('animationend', () => change.remove());
    }
    this.coins.textContent = text;
  }

  setNeed(need: Need, value: number): void {
    const ring = this.needs.get(need)!;
    const percent = `${Math.round(value * 100)}%`;
    if (ring.style.getPropertyValue('--fill') === percent) return;
    ring.style.setProperty('--fill', percent);
    ring.style.setProperty('--tint', value < LOW ? '#f2604f' : value < 0.6 ? '#f5a93b' : '#58b48a');
    ring.classList.toggle('low', value < LOW);
  }

  /** What the kitten dreams of, beside its paw. */
  setWish(name: string | null): void {
    if (this.wish.dataset.icon === (name ?? '')) return;
    this.wish.dataset.icon = name ?? '';
    this.wish.replaceChildren(...(name ? [icon(name)] : []));
    this.wish.classList.toggle('low', name !== null);
  }

  /** The basket grows while something is dragged, and more so when it would fall in. */
  setBasket(state: 'idle' | 'open' | 'over', count: number): void {
    const basket = this.tools.get('basket')!;
    basket.hidden = state === 'idle' && this.viewed !== 'living';
    basket.classList.toggle('open', state !== 'idle');
    basket.classList.toggle('over', state === 'over');
    basket.dataset.count = count > 0 ? String(count) : '';
  }

  /** Is the point (CSS pixels) over the basket? */
  inBasket(x: number, y: number): boolean {
    const box = this.tools.get('basket')!.getBoundingClientRect();
    const slack = 18;
    return box.width > 0 && x > box.left - slack && x < box.right + slack && y > box.top - slack;
  }

  /** A short message. Time passes in `update`, so it waits while the game is paused. */
  say(title: string, text = '', seconds = 5, picture?: string): void {
    this.note.replaceChildren(...(picture ? [icon(picture)] : []), element('strong', '', title), element('p', '', text));
    this.note.classList.add('shown');
    this.note.classList.remove('small');
    this.shrinkIn = 0;
    this.hideNote = seconds;
    this.cuddle = null;
  }

  /** The message that was about the last room goes away. A question stays. */
  hush(): void {
    if (this.hideNote !== Infinity) this.hideNote = Math.min(this.hideNote, 0.01);
  }

  /** No message on the screen. */
  get quiet(): boolean {
    return this.hideNote <= 0;
  }

  /** The gift card shows the three answers as gestures. Once read, only the gestures stay. */
  ask(title: string, text: string): void {
    this.asked = [title, text];
    this.say(title, text, Infinity);
    const row = element('div', 'choices');
    for (const reaction of ['cuddle', 'play', 'take'] as const) {
      const choice = element('button', '', icon(CHOICES[reaction]), tx.choices[reaction]);
      choice.addEventListener('click', () => this.answer(reaction));
      row.append(choice);
      if (reaction === 'cuddle') this.cuddle = choice;
    }
    this.note.append(row);
    this.shrinkIn = READ_SECONDS;
  }

  /** The player reads about the gift. */
  get asking(): boolean {
    return this.asked !== null && this.shrinkIn > 0;
  }

  /** The kitten waits for an answer before anything else. */
  remind(): void {
    if (!this.asked) return;
    this.ask(...this.asked);
    this.note.animate([{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], 320);
  }

  /** The question has its answer. */
  settle(): void {
    this.asked = null;
  }

  /** How far petting has come towards an answer, 0..1. */
  setCuddle(progress: number): void {
    this.cuddle?.style.setProperty('--done', `${Math.round(progress * 100)}%`);
  }

  /** A hand that shows how to pull the gift out, starting at a point in CSS pixels. */
  showGesture(at: Point | null): void {
    this.ghost.classList.toggle('shown', at !== null);
    if (at) this.ghost.style.translate = `${at.x}px ${at.y}px`;
  }

  /** What the kitten thinks of. */
  think(name: string, seconds = 3): void {
    if (this.hideBubble <= 0 || this.bubble.dataset.icon !== name) this.bubble.replaceChildren(icon(name));
    this.bubble.dataset.icon = name;
    this.bubble.classList.add('shown');
    this.hideBubble = seconds;
  }

  /** A bubble with the right tool over everything that waits to be cleaned up. */
  sign(id: string, name: string, at: Point, pick: () => void): void {
    let sign = this.signs.get(id);
    if (!sign) {
      sign = element('button', 'sign', icon(name, tx.clean));
      sign.addEventListener('click', pick);
      this.signs.set(id, sign);
      document.body.prepend(sign);
    }
    sign.style.translate = `${Math.min(Math.max(at.x, 40), innerWidth - 40)}px ${at.y}px`;
  }

  /** Takes down the ones that are no longer needed. */
  keepSigns(ids: readonly string[]): void {
    for (const [id, sign] of this.signs) {
      if (ids.includes(id)) continue;
      sign.remove();
      this.signs.delete(id);
    }
  }

  placeBubble({ x, y }: Point): void {
    if (this.hideBubble > 0) this.bubble.style.translate = `${Math.min(Math.max(x, 10), innerWidth - 90)}px ${Math.max(y, 100)}px`;
  }

  /** Something flies from its button to the kitten. */
  toss(tool: ToolId, { x, y }: Point): void {
    const from = this.tools.get(tool)!.getBoundingClientRect();
    const flying = icon(ICONS[tool]);
    flying.className = 'tossed';
    document.body.append(flying);
    const start = `${from.left + from.width / 2}px ${from.top + 20}px`;
    flying.animate(
      [{ translate: start, scale: 0.9 }, { translate: `${(from.left + x) / 2}px ${Math.min(y, from.top) - 70}px`, scale: 1.15, rotate: '160deg', easing: 'ease-in' }, { translate: `${x}px ${y}px`, scale: 0.35, rotate: '330deg' }],
      { duration: 620, easing: 'ease-out' },
    ).onfinish = () => flying.remove();
  }

  setStock(tool: ToolId, count: number): void {
    this.tools.get(tool)!.dataset.count = String(count);
  }

  /** Little signs under the pots on the balcony. */
  setGauges(gauges: readonly Gauge[]): void {
    while (this.gauges.length > gauges.length) this.gauges.pop()!.remove();
    gauges.forEach(({ at, sign, fill }, i) => {
      const gauge = (this.gauges[i] ??= document.body.appendChild(element('div', 'gauge', element('i', ''))));
      gauge.className = `gauge ${sign}${sign === 'water' && fill < 0.15 ? ' dry' : ''}`;
      gauge.style.translate = `${at.x}px ${at.y}px`;
      gauge.style.setProperty('--fill', `${Math.round(fill * 100)}%`);
    });
  }

  /** The thing the player works with follows the finger, with a ring that fills up. */
  hold(name: string | null, at: Point | null, progress: number): void {
    this.carry(name);
    if (name) this.moveHand(at, progress);
  }

  carry(name: string | null): void {
    if (this.carried === name) return;
    this.carried = name;
    this.inHand.replaceChildren(...(name ? [icon(name)] : []));
    this.inHand.classList.toggle('shown', name !== null);
    this.inHand.style.setProperty('--fill', '0%');
    this.moveHand(null);
  }

  moveHand(at: Point | null, progress = 0): void {
    const { x, y } = at ?? { x: innerWidth / 2, y: innerHeight * 0.74 };
    this.inHand.classList.toggle('resting', at === null);
    this.inHand.style.translate = `${x}px ${y}px`;
    this.inHand.style.setProperty('--fill', `${Math.round(progress * 100)}%`);
  }

  update(dt: number): void {
    if (this.hideNote > 0 && (this.hideNote -= dt) <= 0) {
      this.note.classList.remove('shown');
    }
    if (this.asked && this.hideNote <= 0 && !this.waits) {
      this.ask(...this.asked);
      this.shrinkIn = 0.01;
    }
    if (this.shrinkIn > 0 && (this.shrinkIn -= dt) <= 0) this.note.classList.add('small');
    if (this.hideBubble > 0 && (this.hideBubble -= dt) <= 0) this.bubble.classList.remove('shown');
  }
}

/** CSS pixels. */
export interface Point { x: number; y: number }

/** What a pot needs: water, a seed, or somebody to pick the plant. */
export interface Gauge { at: Point; sign: 'water' | 'empty' | 'ripe'; fill: number }

/** First start: the kitten needs a name. */
export function askName(wear: (coat: CoatId) => void): Promise<string> {
  const card = element('form', 'card');
  const input = document.createElement('input');
  Object.assign(input, { maxLength: 12, autocomplete: 'off', spellcheck: false, ariaLabel: tx.nameLabel, placeholder: tx.names[0], enterKeyHint: 'done' });
  input.addEventListener('focus', () => card.classList.add('typing'));
  const ideas = element('div', 'ideas');
  for (const name of tx.names) {
    const idea = element('button', '', name);
    idea.addEventListener('click', () => (input.value = name));
    ideas.append(idea);
  }
  const done = element('button', 'done', tx.done);
  done.type = 'submit';
  const portrait = element('img', 'portrait');
  Object.assign(portrait, { src: 'art/welcome.webp', alt: '' });
  const coats = element('div', 'coats');
  for (const id of COAT_IDS) {
    const face = element('img', '');
    Object.assign(face, { src: `art/coats/${id}.webp`, alt: '' });
    const coat = element('button', id === 'ginger' ? 'chosen' : '', face);
    Object.assign(coat, { type: 'button', ariaLabel: tx.coats[id] });
    coat.addEventListener('click', () => {
      for (const other of coats.children) other.classList.toggle('chosen', other === coat);
      Object.assign(portrait, { src: id === 'ginger' ? 'art/welcome.webp' : `art/welcome-${id}.webp` });
      wear(id);
      haptics.tap();
    });
    coats.append(coat);
  }
  card.append(portrait, coats, element('strong', '', tx.askName), input, ideas, done);
  document.body.append(card);
  return new Promise((resolve) => {
    card.addEventListener('submit', (e) => {
      e.preventDefault();
      input.blur();
      card.remove();
      resolve(input.value.trim() || tx.names[0]!);
    });
  });
}
