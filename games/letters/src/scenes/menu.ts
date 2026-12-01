import { Container, Graphics, type Text } from 'pixi.js';
import { type Button, idleBreath, popIn, Scene, type View } from '@appslab/kit2d';
import { currentStreak, dailyTimeLeft, finalizeExpiredDaily, playedToday, weeklyBest } from '../sim/progress.ts';
import { weekKey } from '../sim/calendar.ts';
import { locale, tr } from '../sim/i18n.ts';
import { sfx } from '../sfx.ts';
import { persist, progress, today } from '../state.ts';
import { adsPreview, bannerHeight, placeholder } from '../ads.ts';
import { button, C, text } from '../ui.ts';
import { art, artSprite, Paper } from '../art.ts';

const CARD_W = 640;

/** Start screen: the letter of the day, ranked play, training, streak, stats and settings. */
export class MenuScene extends Scene {
  readonly id = 'menu';
  private readonly paper = new Paper();
  private title!: Container;
  private date!: Text;
  private streak!: Container;
  private card = new Container();
  private cardHeight = 0;
  private ranked!: Button;
  private rankedHint!: Text;
  private training!: Button;
  private stats!: Button;
  private settings!: Button;
  private play: Button | null = null;

  private allButtons(): Button[] {
    return [this.play, this.ranked, this.training, this.stats, this.settings].filter((b): b is Button => !!b);
  }

  /** kit2d buttons animate their press only when the scene ticks them. */
  private tickButtons(dt: number): void {
    for (const b of this.allButtons()) if (!b.destroyed) b.tick(dt);
  }


  private day = '';
  private nextText: Text | null = null;
  private clock = 0;
  private banner: Container | null = null;

  override enter(): void {
    const res = this.game.pixelRatio;
    const s = sfx(this.game.sound);
    const day = today();
    this.day = day;
    // A letter of the day interrupted by closing the app: over time it counts with its stamps.
    if (finalizeExpiredDaily(progress, day, Date.now())) persist();
    const interrupted = progress.days[day] && !progress.days[day]!.done ? progress.days[day]! : null;
    this.addChild(this.paper);

    // The Flux logo (game title with a pencil) when present, otherwise the title in the game font.
    const logo = artSprite('logo', 520);
    if (logo) {
      logo.anchor.set(0.5, 0);
      this.title = logo;
    } else {
      const t = text(tr('title'), 104, C.ink, res, { fontWeight: '800' });
      t.anchor.set(0.5, 0);
      this.title = t;
    }
    const [y, m, d] = day.split('-').map(Number) as [number, number, number];
    const dateLabel = new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(y, m - 1, d));
    this.date = text(dateLabel, 30, C.muted, res, { fontWeight: '600' });
    this.date.anchor.set(0.5, 0);
    this.addChild(this.title, this.date);

    // Streak pill.
    const streakN = currentStreak(progress, day);
    this.streak = new Container();
    const doneToday = !!progress.days[day]?.done;
    const streakLabel =
      streakN === 0 ? tr(doneToday ? 'streakTomorrow' : 'streakNone') : streakN === 1 ? tr('streakOne') : tr('streakDays', { n: streakN });
    const streakText = text(streakLabel, 30, streakN > 0 ? 0xffffff : C.ink, res, {
      fontWeight: '800',
    });
    streakText.anchor.set(0.5);
    const pw = streakText.width + 56;
    const flame = streakN > 0 ? artSprite('sticker-streak', 84) : null;
    if (flame) flame.position.set(-pw / 2 - 18, -4);
    this.streak.addChild(new Graphics().roundRect(-pw / 2, -30, pw, 60, 30).fill({ color: streakN > 0 ? 0xe8742c : 0xffffff }).stroke({ color: streakN > 0 ? 0xe8742c : 0xe8742c, width: 3 }), streakText);
    if (flame) this.streak.addChild(flame);
    this.addChild(this.streak);

    // Letter of the day card.
    const played = playedToday(progress, day) && !interrupted;
    const result = progress.days[day];
    const cardH = 360;
    this.cardHeight = cardH;
    const plate = new Graphics()
      .roundRect(-CARD_W / 2, 6, CARD_W, cardH, 36)
      .fill({ color: 0xc9d1dd })
      .roundRect(-CARD_W / 2, 0, CARD_W, cardH, 36)
      .fill({ color: 0xffffff })
      .stroke({ color: C.grid, width: 3 });
    const cardTitle = text(tr('daily').toLocaleUpperCase('pl'), 30, C.muted, res, { fontWeight: '800', letterSpacing: 3 });
    cardTitle.anchor.set(0.5, 0);
    cardTitle.position.set(0, 28);
    const tile = new Container();
    const tileText = text(played && result ? result.letter : '?', 104, 0xffffff, res, { fontWeight: '800' });
    tileText.anchor.set(0.5, 0.52);
    tile.addChild(artSprite('drum', 160) ?? new Graphics().roundRect(-75, -69, 150, 150, 28).fill({ color: 0x1b2638 }).roundRect(-75, -75, 150, 150, 28).fill({ color: C.ink }), tileText);
    tile.position.set(0, 140);
    this.card.addChild(plate, cardTitle, tile);
    if (played && result) {
      const score = text(tr('dailyDone', { v: result.score, max: result.max }), 38, C.ink, res, { fontWeight: '800' });
      score.anchor.set(0.5, 0);
      score.position.set(0, 236);
      const next = text(untilMidnight(), 26, C.muted, res, { fontWeight: '600' });
      next.anchor.set(0.5, 0);
      next.position.set(0, 294);
      this.nextText = next;
      this.card.addChild(score, next);
    } else {
      const label = interrupted ? tr('dailyResume', { s: Math.ceil(dailyTimeLeft(interrupted, Date.now())) }) : tr('dailyPlay');
      const play = button(label, res, () => void this.go('daily'), { width: 460, height: 104, fontSize: interrupted ? 34 : 44 });
      this.play = play;
      play.position.set(0, 286);
      this.card.addChild(play);
      idleBreath(this.tweens, play, 0.03, 1.4);
    }
    this.addChild(this.card);

    // Ranked play: random letter, 60 s, the record of the week goes to the leaderboard.
    this.ranked = button(tr('ranked'), res, () => void this.go('ranked'), { color: '#24324a', width: 560, height: 104 });
    const best = weeklyBest(progress, weekKey(new Date()));
    this.rankedHint = text(best > 0 ? tr('rankedHint', { v: best }) : tr('rankedHintNone'), 26, best > 0 ? 0xe8742c : C.muted, res, { fontWeight: '700' });
    this.rankedHint.anchor.set(0.5, 0);
    const small = { width: 210, height: 92, color: '#e4e8ef', textColor: '#24324a', fontSize: 30 };
    this.training = button(tr('training'), res, () => void this.go('training'), small);
    this.stats = button(tr('stats'), res, () => void this.go('stats'), small);
    this.settings = button(tr('settings'), res, () => void this.go('settings'), small);
    this.addChild(this.ranked, this.rankedHint, this.training, this.stats, this.settings);

    if (adsPreview()) {
      this.banner = placeholder(720, bannerHeight(), tr('adBanner'), res);
      this.addChild(this.banner);
    }

    popIn(this.tweens, this.card, 0.45, 0.05);
    popIn(this.tweens, this.streak, 0.35, 0.2);
    s.key(0.8);
    this.game.markReady();
  }

  private async go(where: 'daily' | 'ranked' | 'training' | 'stats' | 'settings'): Promise<void> {
    const fade = { fade: 0.2, color: 0xfffdf7 };
    if (where === 'daily') {
      const d = progress.days[today()];
      if (d?.done) return;
      const { RoundScene } = await import('./round.ts');
      await this.game.scenes.go(new RoundScene({ kind: 'daily', day: today() }), fade);
    } else if (where === 'ranked') {
      const { RoundScene } = await import('./round.ts');
      await this.game.scenes.go(new RoundScene({ kind: 'ranked' }), fade);
    } else if (where === 'training') {
      const { RoundScene } = await import('./round.ts');
      await this.game.scenes.go(new RoundScene({ kind: 'training' }), fade);
    } else if (where === 'stats') {
      const { StatsScene } = await import('./stats.ts');
      await this.game.scenes.go(new StatsScene(), fade);
    } else {
      const { SettingsScene } = await import('./settings.ts');
      await this.game.scenes.go(new SettingsScene(), fade);
    }
  }

  /** iOS keeps the app in memory overnight: a new day rebuilds the menu, the countdown ticks every few seconds. */
  override update(dt: number): void {
    this.tickButtons(dt);
    this.clock += dt;
    if (this.clock < 5) return;
    this.clock = 0;
    if (today() !== this.day) {
      void this.game.scenes.go(new MenuScene(), { fade: 0.2, color: 0xfffdf7 });
      return;
    }
    if (this.nextText) this.nextText.text = untilMidnight();
  }

  override resize(view: View): void {
    const w = view.width;
    this.paper.layout(w, view.height);
    const top = view.safe.top;
    const bottom = view.height - view.safe.bottom - bannerHeight();
    this.banner?.position.set(0, bottom);
    // Spread the blocks over the available height (phones are 1200..1560 units tall).
    const free = bottom - top;
    const gap = Math.max(0, (free - 1080) / 6);
    let y = top + 24 + gap;
    this.title.position.set(w / 2, y);
    y += Math.max(110, this.title.height - 6);
    this.date.position.set(w / 2, y);
    y += 70 + gap;
    this.streak.position.set(w / 2, y);
    y += 50 + gap;
    this.card.position.set(w / 2, y);
    y += this.cardHeight + 70 + gap;
    this.ranked.position.set(w / 2, y);
    this.rankedHint.position.set(w / 2, y + 60);
    y += 160 + gap;
    this.training.position.set(w / 2 - 228, y);
    this.stats.position.set(w / 2, y);
    this.settings.position.set(w / 2 + 228, y);
  }
}

/** "Next letter in X h Y min" until local midnight. */
function untilMidnight(): string {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const mins = Math.max(0, Math.ceil((midnight.getTime() - now.getTime()) / 60000));
  return tr('dailyNext', { h: Math.floor(mins / 60), m: mins % 60 });
}
