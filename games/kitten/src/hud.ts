import { pl } from './locales/pl.ts';
import type { Reaction } from './sim/story.ts';

const ICONS = {
  feed: '<path d="M8 26h32l-4 12a3 3 0 0 1-3 2H15a3 3 0 0 1-3-2z" fill="#58b0a5"/><path d="M11 26c1-7 6-11 13-11s12 4 13 11z" fill="#c07a41"/><circle cx="19" cy="21" r="2.4" fill="#9a5a2a"/><circle cx="27" cy="19" r="2.4" fill="#9a5a2a"/><circle cx="30" cy="23.500" r="2" fill="#9a5a2a"/>',
  play: '<path d="M9 41 31 10" stroke="#d99d5b" stroke-width="4" stroke-linecap="round"/><path d="M31 10c6 3 4 7 4 11" stroke="#8a6a52" stroke-width="1.800" fill="none"/><path d="M35 20c5 5 5 11 0 18-5-7-5-13 0-18z" fill="#ff7d6b"/><path d="M34 21c-5 3-8 8-6 15 5-4 7-9 6-15z" fill="#ffc24d"/>',
  basket: '<path d="M13 23C13 11 35 11 35 23" fill="none" stroke="#b97a42" stroke-width="3.200"/><path d="M7 22h34l-4 17a3 3 0 0 1-3 2.300H14A3 3 0 0 1 11 39z" fill="#e0a868"/><path d="M9 29h30M11 35h26M17 22l2 19M24 22v19M31 22l-2 19" stroke="#b97a42" stroke-width="1.800"/><rect x="5" y="19.500" width="38" height="5" rx="2.500" fill="#cd9150"/>',
};

const HAND = '<path d="M19 43c-4-5-9-9-12-14-2-3 2-6 5-4l5 4V9c0-5 7-5 7 0v12c0-4 7-4 7 0v2c0-4 6-3 6 1v2c0-3 6-3 6 1v7c0 6-4 9-5 12z" fill="#fff" stroke="#8a5136" stroke-width="2.500" stroke-linejoin="round"/>';

const CHOICES: Record<Reaction, string> = {
  cuddle: '<path d="M24 41C8 29 5 21 9 14c4-6 12-5 15 2 3-7 11-8 15-2 4 7 1 15-15 27z" fill="#ff6b74"/>',
  play: '<circle cx="35" cy="14" r="8" fill="#ffc547"/><path d="M7 39C9 26 16 19 26 17M19 13l8 4-5 7" fill="none" stroke="#4fa69b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
  take: ICONS.basket,
};

export interface HudActions { feed(): void; play(): void; basket(): void }

/** Three round buttons at the bottom and a message at the top. Petting needs no button: it is what the finger does by default. */
export class Hud {
  private readonly play: HTMLElement;
  private readonly basket: HTMLElement;
  private readonly note = document.createElement('div');
  private hideNote = 0;
  private readonly ghost = document.createElement('div');
  private cuddle: HTMLElement | null = null;

  constructor(actions: HudActions) {
    const bar = document.createElement('div');
    bar.className = 'hud';
    const button = (icon: keyof typeof ICONS) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.ariaLabel = pl[icon];
      el.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${ICONS[icon]}</svg>`;
      el.addEventListener('click', actions[icon]);
      bar.append(el);
      return el;
    };
    button('feed');
    this.play = button('play');
    this.basket = button('basket');
    this.note.className = 'note';
    this.note.setAttribute('role', 'status');
    this.ghost.className = 'ghost';
    this.ghost.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${HAND}</svg>`;
    document.body.append(bar, this.note, this.ghost);
  }

  setPlaying(on: boolean): void {
    this.play.classList.toggle('on', on);
  }

  /** The basket grows while something is dragged, and more so when it would fall in. */
  setBasket(state: 'idle' | 'open' | 'over', count: number): void {
    this.basket.classList.toggle('open', state !== 'idle');
    this.basket.classList.toggle('over', state === 'over');
    this.basket.dataset.count = count > 0 ? String(count) : '';
  }

  /** Is the point (CSS pixels) over the basket? */
  inBasket(x: number, y: number): boolean {
    const box = this.basket.getBoundingClientRect();
    const slack = 18;
    return x > box.left - slack && x < box.right + slack && y > box.top - slack;
  }

  /** A short message. Time passes in `update`, so it waits while the game is paused. */
  say(title: string, text = '', seconds = 5): void {
    const strong = document.createElement('strong');
    strong.textContent = title;
    this.note.replaceChildren(strong, text);
    this.note.classList.add('shown');
    this.hideNote = seconds;
    this.cuddle = null;
  }

  /** The gift card shows the three answers as gestures and stays until one of them is given. */
  ask(title: string, text: string): void {
    this.say(title, text, Infinity);
    const row = document.createElement('div');
    row.className = 'choices';
    for (const reaction of ['cuddle', 'play', 'take'] as const) {
      const choice = document.createElement('span');
      choice.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${CHOICES[reaction]}</svg>`;
      choice.append(pl.choices[reaction]);
      row.append(choice);
      if (reaction === 'cuddle') this.cuddle = choice;
    }
    this.note.append(row);
  }

  /** How far petting has come towards an answer, 0..1. */
  setCuddle(progress: number): void {
    this.cuddle?.style.setProperty('--done', `${Math.round(progress * 100)}%`);
  }

  /** A hand that shows how to pull the gift out, starting at a point in CSS pixels. */
  showGesture(at: { x: number; y: number } | null): void {
    this.ghost.classList.toggle('shown', at !== null);
    if (at) this.ghost.style.translate = `${at.x}px ${at.y}px`;
  }

  update(dt: number): void {
    if (this.hideNote <= 0) return;
    this.hideNote -= dt;
    if (this.hideNote <= 0) this.note.classList.remove('shown');
  }
}

/** First start: the kitten needs a name. */
export function askName(): Promise<string> {
  const card = document.createElement('form');
  card.className = 'card';
  const title = document.createElement('strong');
  title.textContent = pl.askName;
  const input = document.createElement('input');
  Object.assign(input, { maxLength: 12, autocomplete: 'off', spellcheck: false, ariaLabel: pl.nameLabel, placeholder: pl.names[0], enterKeyHint: 'done' });
  const ideas = document.createElement('div');
  ideas.className = 'ideas';
  for (const name of pl.names) {
    const idea = document.createElement('button');
    idea.type = 'button';
    idea.textContent = name;
    idea.addEventListener('click', () => (input.value = name));
    ideas.append(idea);
  }
  const done = document.createElement('button');
  done.className = 'done';
  done.textContent = pl.done;
  card.append(title, input, ideas, done);
  document.body.append(card);
  return new Promise((resolve) => {
    card.addEventListener('submit', (e) => {
      e.preventDefault();
      input.blur();
      card.remove();
      resolve(input.value.trim() || pl.names[0]!);
    });
  });
}
