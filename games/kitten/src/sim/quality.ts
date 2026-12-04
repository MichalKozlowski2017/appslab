const STEP = 0.25;
const LEAST = 1.25;
/** Seconds of frames that count as one look at the speed. */
const LOOK = 3;
const SLOW = 1 / 50;

/** Lowers the resolution while frames are late, and puts it back when that does not help (a phone in low power mode). */
export class Quality {
  ratio: number;
  private time = 0;
  private frames = 0;
  private before = 0;
  private late = 0;
  private settled = false;

  constructor(ratio: number) {
    this.ratio = ratio;
  }

  /** Feed every frame. True when `ratio` has just changed. */
  frame(dt: number): boolean {
    // One very long frame is loading or a return from the background.
    if (this.settled || dt > 0.25) return false;
    this.time += dt;
    this.frames++;
    if (this.time < LOOK) return false;
    const mean = this.time / this.frames;
    this.time = this.frames = 0;
    if (this.before && mean > this.before * 0.93) {
      this.settled = true;
      this.ratio += STEP;
      return true;
    }
    this.before = 0;
    // Once may be a room that has just loaded.
    this.late = mean < SLOW ? 0 : this.late + 1;
    if (this.late < 2 || this.ratio - STEP < LEAST) return false;
    this.before = mean;
    this.ratio -= STEP;
    return true;
  }
}
