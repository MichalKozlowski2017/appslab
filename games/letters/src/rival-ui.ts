import { Container, Graphics, type Text } from 'pixi.js';
import { C, text } from './ui.ts';
import { sketchEllipse, sketchEllipseFill, sketchFill, sketchLine, sketchRect } from './sketch.ts';

/**
 * The opponent's face and thought bubble in the School (owner, 2026-12-02: "what the bot is doing, which word it
 * thinks over, how it is going, for more emotion"). The opponent is a bot and always shown as one: a little robot.
 */

export type RivalMood = 'idle' | 'think' | 'type' | 'happy' | 'sad' | 'shock';

const HEAD = 0xe4e8ef;
const SWEAT = 0x7fb2ef;

/** A sketched robot head that pulls faces: thinking, typing, glad of a word, sad over a blank, shocked by yours. */
export class RivalFace extends Container {
  private readonly shell = new Graphics();
  private readonly face = new Graphics();
  private readonly bulb = new Graphics();
  private mood: RivalMood = 'idle';
  private time = 0;
  private blinking = false;

  constructor() {
    super();
    sketchLine(this.shell, 0, -26, 1, -33, { seed: 501, width: 3, amp: 1, double: false });
    sketchFill(this.shell, -30, -26, 60, 50, { seed: 502, color: HEAD, r: 14, dx: 3, dy: 3, amp: 2 });
    sketchRect(this.shell, -30, -26, 60, 50, { seed: 503, r: 14, width: 3.5, amp: 1.8 });
    // Ears: the robot's bolts.
    sketchRect(this.shell, -38, -8, 8, 16, { seed: 504, r: 3, width: 3, amp: 1, double: false });
    sketchRect(this.shell, 30, -8, 8, 16, { seed: 505, r: 3, width: 3, amp: 1, double: false });
    this.addChild(this.shell, this.bulb, this.face);
    this.draw();
  }

  get current(): RivalMood {
    return this.mood;
  }

  setMood(mood: RivalMood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    this.draw();
  }

  /** Blinks now and then, the antenna bulb glows while it thinks. */
  tick(dt: number): void {
    this.time += dt;
    const blink = this.time % 3.1 > 2.98 && (this.mood === 'idle' || this.mood === 'think' || this.mood === 'type');
    if (blink !== this.blinking) {
      this.blinking = blink;
      this.draw();
    }
    this.bulb.alpha = this.mood === 'think' ? 0.45 + 0.55 * Math.abs(Math.sin(this.time * 5)) : 1;
    this.face.y = this.mood === 'type' ? Math.sin(this.time * 18) * 1.2 : 0;
  }

  private draw(): void {
    const g = this.face.clear();
    const bulbColor = this.mood === 'happy' ? C.stamps[2] : this.mood === 'sad' ? C.faint : this.mood === 'shock' ? C.danger : C.accent;
    this.bulb.clear().circle(1, -37, 5).fill({ color: bulbColor }).circle(1, -37, 5).stroke({ color: C.ink, width: 2.5 });
    const ink = { color: C.ink, width: 3.5, cap: 'round' as const };
    const eyes = (dx: number, dy: number, r = 4.5) => {
      if (this.blinking) {
        g.moveTo(-17 + dx, -6 + dy).lineTo(-7 + dx, -6 + dy).moveTo(7 + dx, -6 + dy).lineTo(17 + dx, -6 + dy).stroke(ink);
      } else g.circle(-12 + dx, -6 + dy, r).circle(12 + dx, -6 + dy, r).fill({ color: C.ink });
    };
    switch (this.mood) {
      case 'idle':
        eyes(0, 0);
        g.moveTo(-9, 11).lineTo(9, 11).stroke(ink);
        break;
      case 'think':
        // Eyes up and aside, mouth pushed to one side.
        eyes(4, -4);
        g.moveTo(-2, 12).lineTo(11, 9).stroke(ink);
        break;
      case 'type':
        // Eyes down on the sheet, lips pressed in a zigzag.
        eyes(0, 4, 4);
        g.moveTo(-10, 13).lineTo(-5, 10).lineTo(0, 13).lineTo(5, 10).lineTo(10, 13).stroke(ink);
        break;
      case 'happy':
        arc(g, -12, -3, 6, 1.1, 1.9);
        arc(g, 12, -3, 6, 1.1, 1.9);
        arc(g, 0, 5, 10, 0.15, 0.85);
        g.stroke(ink);
        break;
      case 'sad':
        eyes(0, 2, 4);
        // Brows raised in the middle: sorry, not cross.
        g.moveTo(-18, -11).lineTo(-7, -15).moveTo(18, -11).lineTo(7, -15).stroke({ ...ink, width: 3 });
        arc(g, 0, 19, 9, 1.2, 1.8);
        g.stroke(ink);
        sketchEllipseFill(g, 33, -20, 4, 6, { seed: 507, color: SWEAT });
        break;
      case 'shock':
        sketchEllipse(g, -12, -7, 7, 7, { seed: 508, width: 3, amp: 0.6, double: false });
        sketchEllipse(g, 12, -7, 7, 7, { seed: 509, width: 3, amp: 0.6, double: false });
        g.circle(-12, -7, 2.5).circle(12, -7, 2.5).fill({ color: C.ink });
        sketchEllipse(g, 0, 12, 5, 6, { seed: 510, width: 3, amp: 0.6, double: false });
        break;
    }
  }
}

/** Size of the robot on the sheet. */
const FACE_SCALE = 0.8;
/** Most dots the bubble shows while typing. */
const MAX_DOTS = 10;
/** Where the thought bubble starts, right of the robot. */
const CLOUD_X = 56;

/**
 * The opponent at the column it works on: the robot's face and its thought bubble, dots while it thinks, then the
 * round's letter and a dot per letter while it types. Never the word itself (it shows in the summary).
 */
export class RivalBubble extends Container {
  readonly face = new RivalFace();
  private readonly thought = new Container();
  private readonly cloud = new Graphics();
  private readonly note: Text;
  private shownWidth = 0;
  private time = 0;
  private thinking = false;

  constructor(res: number) {
    super();
    this.note = text('', 24, C.muted, res, { fontWeight: '800', letterSpacing: 1 });
    this.note.anchor.set(0, 0.5);
    this.face.scale.set(FACE_SCALE);
    this.face.position.set(26, 3);
    this.thought.x = CLOUD_X;
    this.thought.addChild(this.cloud, this.note);
    this.addChild(this.thought, this.face);
  }

  /** A face pulled at an event: a bounce of the robot. */
  bounce(): void {
    this.face.scale.set(FACE_SCALE * 1.3);
  }

  get faceScale(): number {
    return FACE_SCALE;
  }

  /** The end of the round: only the face stays, the thinking is over. */
  faceOnly(): void {
    this.thought.visible = false;
  }

  /** Thinking: three dots that fill one by one. */
  think(): void {
    this.thought.visible = true;
    this.thinking = true;
    this.setLabel('•••');
  }

  /** Typing: the round's letter and one dot for each further letter typed so far. */
  type(letter: string, typed: number): void {
    this.thought.visible = true;
    this.thinking = false;
    this.note.alpha = 1;
    // A long name (a city of two long words) would run over your stamp: ten dots at most, then an ellipsis.
    const dots = Math.max(0, typed - 1);
    this.setLabel(letter + '•'.repeat(Math.min(dots, MAX_DOTS)) + (dots > MAX_DOTS ? '…' : ''));
  }

  tick(dt: number): void {
    this.time += dt;
    this.face.tick(dt);
    if (this.thinking) this.note.alpha = 0.35 + 0.65 * Math.abs(Math.sin(this.time * 4));
  }

  private setLabel(value: string): void {
    if (this.note.text === value) return;
    this.note.text = value;
    const w = Math.max(56, this.note.width + 30);
    this.note.x = 15;
    if (Math.abs(w - this.shownWidth) < 1) return;
    this.shownWidth = w;
    const g = this.cloud.clear();
    sketchEllipseFill(g, w / 2, 0, w / 2, 21, { seed: 520, color: 0xffffff, alpha: 0.9 });
    sketchEllipse(g, w / 2, 0, w / 2, 21, { seed: 521, color: C.muted, width: 2.5, amp: 1.2, double: false });
    // The trail of small circles back to the robot's head, as in a comic.
    g.circle(-6, -8, 4).circle(-14, -14, 2.5).fill({ color: 0xffffff }).circle(-6, -8, 4).circle(-14, -14, 2.5).stroke({ color: C.muted, width: 2 });
  }
}

/** An arc as its own stroke (start and end in turns of pi), not joined to the pen's last point. */
function arc(g: Graphics, cx: number, cy: number, r: number, from: number, to: number): void {
  g.moveTo(cx + r * Math.cos(Math.PI * from), cy + r * Math.sin(Math.PI * from)).arc(cx, cy, r, Math.PI * from, Math.PI * to);
}
