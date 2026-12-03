import { Container, Graphics, type Sprite, type Text } from 'pixi.js';
import { idleBreath, popIn, Scene, type View } from '@appslab/kit2d';
import { tr } from '../sim/i18n.ts';
import { sfx } from '../sfx.ts';
import { button, C, fitText, text, type UiButton } from '../ui.ts';
import { artSprite, Paper } from '../art.ts';
import { sketchLine, sketchRect, sketchTile } from '../sketch.ts';
import { funnel } from '../stats.ts';

/** The columns of the warm-up round, in its order (round.ts), each with a sample word in the locale (welcome_*). */
const SAMPLE = ['country', 'city', 'name', 'fruitveg'] as const;
const CARD_W = 640;
const ROW_H = 88;
const CARD_H = SAMPLE.length * ROW_H + 36;
const BUTTON_H = 116;

/**
 * First launch only: what the game is, shown on a filled sheet, before the warm-up round. Without it the game opened
 * straight in a round, which surprised the owner (2026-12-03). No banner here, so the consent forms wait for the summary of that round.
 */
export class WelcomeScene extends Scene {
  readonly id = 'welcome';
  private readonly paper = new Paper();
  private readonly title = new Container();
  private tagline!: Text;
  private readonly card = new Container();
  private note!: Text;
  private play!: UiButton;
  private hero: Sprite | null = null;
  private leaving = false;

  override enter(): void {
    const res = this.game.pixelRatio;
    const s = sfx(this.game.sound);

    const name = text(tr('title'), 116, C.ink, res, { fontWeight: '700' });
    name.anchor.set(0.5, 0);
    const lines = new Graphics();
    sketchLine(lines, -name.width / 2 + 10, name.height - 10, name.width / 2 - 4, name.height - 16, { seed: 5, color: C.accent, width: 7, amp: 3 });
    sketchLine(lines, -name.width / 2 + 40, name.height + 2, name.width / 2 - 50, name.height - 2, { seed: 9, color: C.accent, width: 4, amp: 3 });
    this.title.addChild(lines, name);

    this.tagline = text(tr('welcomeTagline'), 40, C.ink, res, { fontWeight: '700', align: 'center' });
    this.tagline.anchor.set(0.5, 0);
    fitText(this.tagline, 620);

    // A sheet being filled in: the letter, then one word after another.
    const tile = new Container();
    const letter = text(tr('welcomeLetter'), 104, C.ink, res, { fontWeight: '700' });
    letter.anchor.set(0.5);
    tile.addChild(sketchTile(new Graphics(), 140), letter);
    tile.rotation = -0.04;
    tile.position.set(-CARD_W / 2 + 118, CARD_H / 2);
    this.card.addChild(sketchRect(new Graphics(), -CARD_W / 2, 0, CARD_W, CARD_H, { seed: 31, r: 30, width: 4, amp: 3.5 }), tile);
    SAMPLE.forEach((category, i) => {
      const x = -CARD_W / 2 + 236;
      const y = 20 + i * ROW_H;
      const label = text(tr(`cat_${category}`), 22, C.muted, res, { fontWeight: '700' });
      label.position.set(x, y);
      const word = text(tr(`welcome_${category}`), 46, C.ink, res, { fontWeight: '700' });
      word.position.set(x, y + 24);
      fitText(word, CARD_W - 236 - 30);
      word.alpha = 0;
      this.card.addChild(label, word);
      this.timers.after(0.6 + i * 0.4, () => {
        s.key(1 + i * 0.08);
        this.tweens.to(word, { alpha: 1 }, { duration: 0.18 });
      });
    });

    this.note = text(tr('welcomeNote'), 28, C.muted, res, { fontWeight: '600', align: 'center' });
    this.note.anchor.set(0.5, 1);
    fitText(this.note, 620);
    this.play = button(tr('dailyPlay'), res, () => void this.start(), { width: 520, height: BUTTON_H });
    this.hero = artSprite('menu-hero', 720);

    this.addChild(this.paper, this.title, this.tagline, this.card, this.note, this.play);
    if (this.hero) {
      this.hero.anchor.set(0.5, 0);
      this.hero.alpha = 0.95;
      this.addChildAt(this.hero, 1);
    }
    popIn(this.tweens, this.card, 0.45, 0.05);
    idleBreath(this.tweens, this.play, 0.03, 1.4);
    this.game.markReady();
  }

  private async start(): Promise<void> {
    if (this.leaving) return;
    this.leaving = true;
    funnel('welcome');
    const { RoundScene } = await import('./round.ts');
    await this.game.scenes.go(new RoundScene({ kind: 'tutorial' }), { fade: 0.2, color: 0xfffdf7 });
  }

  override resize(view: View): void {
    const w = view.width;
    this.paper.layout(w, view.height);
    const top = view.safe.top + 24;
    const buttonY = view.height - view.safe.bottom - 48 - BUTTON_H / 2;
    this.play.position.set(w / 2, buttonY);
    this.note.position.set(w / 2, buttonY - BUTTON_H / 2 - 24);
    // The title, the tagline, the sheet and (with room for it) the desk doodle share the height over the note.
    const bottom = this.note.y - this.note.height;
    const blocks = [this.title.height, this.tagline.height, CARD_H];
    const free = bottom - top - blocks.reduce((a, b) => a + b, 0);
    // The doodle is twice as wide as tall and keeps clear of the red margin; the gaps come first.
    const heroH = Math.min(free - 5 * 28, (w - 72) / 2, 320);
    const showHero = !!this.hero && heroH >= 150;
    const gap = showHero ? (free - heroH) / 5 : free / 4;
    let y = top + gap;
    this.title.position.set(w / 2, y);
    y += blocks[0]! + gap;
    this.tagline.position.set(w / 2, y);
    y += blocks[1]! + gap;
    this.card.position.set(w / 2, y);
    y += CARD_H + gap;
    if (this.hero) {
      this.hero.visible = showHero;
      this.hero.scale.set(Math.max(heroH, 1) / (this.hero.texture.height || 1));
      this.hero.position.set(w / 2 + 12, y);
    }
  }
}
