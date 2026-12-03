/**
 * Anonymous usage statistics for a game: a queue of events sent in batches to the game's own service.
 * Deliberately WITHOUT any install, session or device id: events can't be joined into one player's history.
 * Each event carries the coarse context the game gives (e.g. days since the first launch), plus the batch header:
 * build, platform, OS version, language, phone or tablet.
 *
 * The queue lives in localStorage (survives closing the app) and goes out when the app goes to the background,
 * every two minutes and 10 s after the start. Offline it waits. Switching statistics off clears it.
 * In the browser (playtests, dev) nothing is sent unless the URL has `?stats`.
 *
 * Active players without an id: with `today`, the queue sends one `active` event on the first event of each day
 * (flags `w` and `mo`: also the first of its week and month). Counting them gives daily, weekly and monthly active
 * players exactly, and with the `day` of the context (days since install), returns after 1, 7 or 30 days.
 * First used by Na Literę (2026-12-02); Bystrzakowo has its own older copy of the same queue.
 */
import { isNative, platformName, systemInfo } from './platform.ts';

export interface StatsEvent {
  n: string;
  t: number;
  /** Random number of this one event (not of the player): the service stores a resent batch only once. */
  u?: string;
  d: Record<string, unknown>;
}

export interface StatsOptions {
  /** POST endpoint taking { build, platform, os, lang, device, dev, events }. */
  url: string;
  /** localStorage key of the queue. */
  queueKey: string;
  build: string;
  /** The player's switch (settings). */
  on: () => boolean;
  /** Coarse context added to every event; never anything that identifies the player. */
  context: () => Record<string, unknown>;
  lang?: () => string;
  /** Test builds (dev server, previews): tagged so the summary can leave them out. */
  dev?: boolean;
  maxQueue?: number;
  /** Largest `d` (JSON characters) the service keeps; bigger events are trimmed by the caller or dropped here. */
  maxData?: number;
  /** The local date (YYYY-MM-DD) of the game; turns on the daily `active` event. */
  today?: () => string;
  /** Extra fields of the `active` event only (e.g. the exact day since install on the days returns are counted for). */
  activeData?: () => Record<string, unknown>;
}

const BATCH = 100;
const BATCH_CHARS = 150_000;
/** Browsers refuse keepalive requests over 64 KB (Polish letters take 2 bytes). */
const KEEPALIVE_CHARS = 30_000;
/** Answers that mean the batch will never pass: it is dropped. Anything else (404 of a broken deploy, 429, 5xx) waits. */
const REJECTED = new Set([400, 413, 422]);

function eventId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** iOS/Android version from the user agent, e.g. "iOS 18.1" (no phone model). Fallback when the native plugin is missing. */
export function osVersion(): string {
  const ua = navigator.userAgent;
  const ios = /OS (\d+)[._](\d+)/.exec(ua);
  if (/iPhone|iPad/.test(ua) && ios) return `iOS ${ios[1]}.${ios[2]}`;
  // iPadOS web views report themselves as a Mac; touch gives them away.
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return 'iPadOS';
  const android = /Android (\d+(?:\.\d+)?)/.exec(ua);
  if (android) return `Android ${android[1]}`;
  return 'other';
}

/** Monday of the week of a YYYY-MM-DD date (weeks as in ISO 8601). */
function weekStart(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/**
 * Whether `today` starts a new day of activity after `last` (the date of the previous `active` event), and with it
 * a new week or month. null: the player was already counted today.
 */
export function activity(last: string | undefined, today: string): { w: boolean; mo: boolean } | null {
  if (last === today) return null;
  if (!last) return { w: true, mo: true };
  // A date from the future (the clock was set forward, then back): the day counts, its week and month did already.
  if (last > today) return { w: false, mo: false };
  return { w: weekStart(last) !== weekStart(today), mo: last.slice(0, 7) !== today.slice(0, 7) };
}

const deviceClass = (): 'phone' | 'tablet' => (Math.min(screen.width, screen.height) >= 600 ? 'tablet' : 'phone');

/**
 * A count as a range: '0', '1', '2-4', ... ('100+' past the last edge). The upper bounds of the ranges are `edges`.
 * Context counters go in ranges: exact ones (41, 42, 43...) would chain the events of one player like an id.
 */
export function range(n: number, edges: readonly number[]): string {
  let low = 0;
  for (const high of edges) {
    if (n <= high) return low === high ? String(high) : `${low}-${high}`;
    low = high + 1;
  }
  return `${low}+`;
}

export class Stats {
  private readonly opts: StatsOptions;
  private queue: StatsEvent[] = [];
  private sending = false;
  private errors = 0;
  private started = false;
  private visibleSince = 0;
  private visitRounds = 0;
  private readonly allowed: boolean;
  /** Date of the last `active` event; null until read from storage. Kept here too, so a full storage cannot repeat it. */
  private lastActive: string | undefined | null = null;

  constructor(opts: StatsOptions) {
    this.opts = opts;
    this.allowed = typeof location !== 'undefined' && (isNative() || new URLSearchParams(location.search).has('stats'));
  }

  /** Records an event with the context. Does nothing when statistics are off or not allowed here. */
  track(name: string, data: Record<string, unknown> = {}): void {
    if (!this.allowed || !this.opts.on()) return;
    if (name !== 'active') this.markActive();
    if (name === 'round') this.visitRounds++;
    const d = { ...this.opts.context(), ...data };
    if (JSON.stringify(d).length > (this.opts.maxData ?? 4000)) return;
    this.queue.push({ n: name, t: Date.now(), u: eventId(), d });
    const max = this.opts.maxQueue ?? 500;
    if (this.queue.length > max) this.queue.splice(0, this.queue.length - max);
    this.save();
  }

  /** The player switched statistics off: the queue is cleared and nothing more is sent. */
  cleared(): void {
    this.queue = [];
    this.save();
    // Today's `active` went with the queue: switched on again, the player counts again (if this week's mark was
    // already sent, the week and month count them twice: rare, accepted).
    this.lastActive = undefined;
    try {
      localStorage.removeItem(`${this.opts.queueKey}.active`);
    } catch {
      /* no storage */
    }
  }

  /** Events waiting to be sent (playtests, ?diag). */
  get pending(): number {
    return this.queue.length;
  }

  /** At startup (after loading the save): restores the queue, records `launch`, starts sending in the background. */
  start(launch: Record<string, unknown> = {}): void {
    if (this.started) return;
    this.started = true;
    try {
      const raw = localStorage.getItem(this.opts.queueKey);
      if (raw) this.queue = (JSON.parse(raw) as StatsEvent[]).slice(-(this.opts.maxQueue ?? 500));
    } catch {
      this.queue = [];
    }
    if (!this.allowed) return;
    this.track('launch', launch);
    this.visibleSince = performance.now();
    window.setInterval(() => void this.flush(), 120_000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.endVisit();
        void this.flush(true);
      } else {
        this.visibleSince = performance.now();
        if (this.opts.on()) this.markActive();
      }
    });
    window.addEventListener('error', (e) => this.error(String(e.message)));
    window.addEventListener('unhandledrejection', (e) => this.error(String(e.reason)));
    window.setTimeout(() => void this.flush(), 10_000);
  }

  /** Sends the queue. `keepalive`: when the app goes to the background, so the request survives. */
  async flush(keepalive = false): Promise<void> {
    if (!this.allowed || !this.opts.on() || this.sending || this.queue.length === 0) return;
    this.sending = true;
    // At most BATCH events and about BATCH_CHARS of JSON (less for a keepalive request), below the service's body limit.
    const limit = keepalive ? KEEPALIVE_CHARS : BATCH_CHARS;
    const batch: StatsEvent[] = [];
    let chars = 0;
    for (const e of this.queue) {
      const size = JSON.stringify(e).length;
      if (batch.length > 0 && (batch.length >= BATCH || chars + size > limit)) break;
      batch.push(e);
      chars += size;
    }
    try {
      const sys = await systemInfo();
      const res = await fetch(this.opts.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        keepalive,
        body: JSON.stringify({
          build: this.opts.build,
          platform: platformName(),
          os: sys?.os ?? osVersion(),
          lang: this.opts.lang?.() ?? navigator.language.slice(0, 2),
          device: deviceClass(),
          dev: !!this.opts.dev || !!sys?.testLab,
          events: batch,
        }),
      });
      if (res.ok || REJECTED.has(res.status)) {
        this.queue.splice(0, batch.length);
        this.save();
      }
    } catch {
      /* offline: stays in the queue */
    } finally {
      this.sending = false;
    }
  }

  /** The first event of a day is preceded by `active` (once per day, see the header). */
  private markActive(): void {
    if (!this.opts.today) return;
    const key = `${this.opts.queueKey}.active`;
    const today = this.opts.today();
    if (this.lastActive === null) {
      try {
        this.lastActive = localStorage.getItem(key) ?? undefined;
      } catch {
        this.lastActive = undefined; // no storage: counted again on the next launch
      }
    }
    const flags = activity(this.lastActive, today);
    if (!flags) return;
    this.lastActive = today;
    try {
      localStorage.setItem(key, today);
    } catch {
      /* see above */
    }
    this.track('active', { ...this.opts.activeData?.(), ...(flags.w ? { w: true } : {}), ...(flags.mo ? { mo: true } : {}) });
  }

  private save(): void {
    try {
      localStorage.setItem(this.opts.queueKey, JSON.stringify(this.queue));
    } catch {
      /* no storage: the queue stays in memory */
    }
  }

  private endVisit(): void {
    if (!this.visibleSince) return;
    const sec = Math.round((performance.now() - this.visibleSince) / 1000);
    this.visibleSince = 0;
    if (sec >= 5) this.track('visit', { sec: Math.min(sec, 4 * 3600), rounds: this.visitRounds });
    this.visitRounds = 0;
  }

  /** JavaScript error (at most 5 per launch, message only). */
  private error(message: string): void {
    if (this.errors >= 5) return;
    this.errors++;
    this.track('error', { msg: message.slice(0, 200) });
  }
}
