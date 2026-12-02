import { Container, Graphics, Rectangle, type Text } from 'pixi.js';
import { gestures, Scene, type View } from '@appslab/kit2d';
import { tr } from '../sim/i18n.ts';
import { C, text } from '../ui.ts';
import { Paper } from '../art.ts';
import { sketchLine } from '../sketch.ts';
import { bannerHeight } from '../ads.ts';
import { backButton } from './stats.ts';

/** Sections of the screen: a heading and its body (paragraphs split on a blank line); small = the shouted disclaimer. */
type Section = { head: string; body: string[]; small?: string };
const CREDITS: Section[] = [
  { head: 'credits_dict_head', body: ['credits_dict'] },
  { head: 'credits_sgjp_head', body: ['credits_sgjp'], small: 'credits_sgjp_disclaimer' },
  { head: 'credits_freq_head', body: ['credits_freq'] },
  { head: 'credits_font_head', body: ['credits_font'] },
  { head: 'credits_sound_head', body: ['credits_sound'] },
];
/** The privacy policy in short (the full text: mkdev.com.pl/privacy-letters); both stores want it inside the app. */
const PRIVACY: Section[] = ['intro', 'device', 'boards', 'words', 'stats', 'ads', 'rights'].map((k) => ({ head: `privacy_${k}_head`, body: [`privacy_${k}`] }));
/** Which text the screen shows: the licences or the privacy policy. */
export type InfoPage = 'credits' | 'privacy';
const WIDTH = 620;
/** How fast a fling slows down (per second, as a fraction of the speed kept). */
const FRICTION = 0.04;

/**
 * Licences and sources, or the privacy policy (`page`).
 * Licences: the notices the data licences ask the app to carry (SGJP under BSD, GeoNames under CC BY, wordfreq under CC BY-SA).
 * One Text per paragraph, not one tall text: a texture taller than the GPU limit comes out blank on an iPhone.
 */
export class CreditsScene extends Scene {
  readonly id: InfoPage;
  /** The bottom ad banner may show here (src/ads.ts). */
  readonly bannerAllowed = true;
  private readonly paper = new Paper();
  private back!: Container;
  private title!: Text;
  /** The scrolled column of texts and the window it shows through. */
  private readonly content = new Container();
  private readonly window = new Graphics();
  private readonly touch = new Container();
  private scroll = 0;
  private maxScroll = 0;
  /** Height of the column (the mask clips its bounds, so it is not read from them). */
  private total = 0;
  private speed = 0;
  private dragging = false;
  private top = 0;
  private readonly page: InfoPage;

  constructor(page: InfoPage = 'credits') {
    super();
    this.page = page;
    this.id = page;
  }

  override enter(): void {
    const res = this.game.pixelRatio;
    this.addChild(this.paper);
    this.back = backButton(res, () => void this.toSettings());
    this.title = text(tr(this.page === 'privacy' ? 'privacyTitle' : 'creditsTitle'), 56, C.ink, res, { fontWeight: '800' });
    this.title.anchor.set(0.5, 0);
    let y = 0;
    for (const [i, s] of (this.page === 'privacy' ? PRIVACY : CREDITS).entries()) {
      if (i > 0) {
        this.content.addChild(sketchLine(new Graphics(), 40, y + 8, WIDTH - 40, y + 8, { seed: 300 + i, color: C.faint, width: 2, amp: 1.5 }));
        y += 40;
      }
      const head = text(tr(s.head), 34, C.ink, res, { fontWeight: '800', wordWrap: true, wordWrapWidth: WIDTH });
      head.y = y;
      this.content.addChild(head);
      y += head.height + 14;
      const paragraphs = s.body.flatMap((key) => tr(key).split('\n\n'));
      for (const p of paragraphs) {
        const t = text(p, 24, C.ink, res, { fontWeight: '600', wordWrap: true, wordWrapWidth: WIDTH, lineHeight: 32 });
        t.y = y;
        this.content.addChild(t);
        y += t.height + 14;
      }
      if (s.small) {
        const t = text(tr(s.small), 18, C.muted, res, { fontWeight: '600', wordWrap: true, wordWrapWidth: WIDTH, lineHeight: 24 });
        t.y = y;
        this.content.addChild(t);
        y += t.height + 14;
      }
    }
    this.total = y;
    this.content.mask = this.window;
    this.addChild(this.touch, this.content, this.window, this.back, this.title);
    const g = gestures(this.touch, { dragThreshold: 6 });
    g.on('dragStart', () => {
      this.dragging = true;
      this.speed = 0;
    });
    g.on('drag', ({ dy }) => this.scrollTo(this.scroll - dy));
    g.on('dragEnd', ({ vy }) => {
      this.dragging = false;
      this.speed = -vy;
    });
    this.touch.on('wheel', (e) => this.scrollTo(this.scroll + e.deltaY));
    this.game.markReady();
  }

  private scrollTo(value: number): void {
    this.scroll = Math.max(0, Math.min(this.maxScroll, value));
    this.content.y = this.top - this.scroll;
  }

  override update(dt: number): void {
    if (this.dragging || Math.abs(this.speed) < 5) return;
    this.scrollTo(this.scroll + this.speed * dt);
    this.speed *= FRICTION ** dt;
    if (this.scroll <= 0 || this.scroll >= this.maxScroll) this.speed = 0;
  }

  private async toSettings(): Promise<void> {
    const { SettingsScene } = await import('./settings.ts');
    await this.game.scenes.go(new SettingsScene(), { fade: 0.2, color: 0xfffdf7 });
  }

  override resize(view: View): void {
    this.paper.layout(view.width, view.height);
    const top = view.safe.top + 20;
    this.back.position.set(130, top + 48);
    this.title.position.set(view.width / 2, top + 116);
    this.top = top + 200;
    const bottom = view.height - view.safe.bottom - bannerHeight() - 16;
    const left = (view.width - WIDTH) / 2;
    this.window.clear().rect(0, this.top - 8, view.width, Math.max(0, bottom - this.top + 8)).fill(0xffffff);
    this.touch.hitArea = new Rectangle(0, this.top, view.width, Math.max(0, bottom - this.top));
    this.content.x = left;
    this.maxScroll = Math.max(0, this.total - (bottom - this.top) + 24);
    this.scrollTo(this.scroll);
  }
}
