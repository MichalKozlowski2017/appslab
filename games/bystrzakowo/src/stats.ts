/**
 * Anonymous usage statistics (which activities children play, where the parent's path to the purchase ends, errors).
 * Deliberately WITHOUT any install, session or device id: events can't be joined into one child's history.
 * Each event carries only coarse context: days since the first launch, full version / trial state.
 * Never sent: the child's name, age, creations, answers or anything typed.
 *
 * Events wait in a queue (localStorage, survives closing the app) and go in batches to `services/bystrzakowo-stats`
 * (endpoint /api/events, own Neon database): when the app goes to the background and every two minutes. Offline they wait.
 * The parent can switch it off in the parent zone (Settings); switching off clears the queue.
 * In the browser (playtests, dev) nothing is sent unless the URL has `?stats`.
 */
import { isNative, platformName, systemInfo } from '@funfactory/core';
import { today } from './log.ts';
import { daysSince, statsContext } from './sim/stats.ts';
import { saveState, state } from './state.ts';

const URL_EVENTS = 'https://bystrzakowo-stats.vercel.app/api/events';

export type StatsEvent = 'launch' | 'open' | 'asleep' | 'round' | 'funnel' | 'visit' | 'error';

interface Queued {
  n: StatsEvent;
  t: number;
  d: Record<string, unknown>;
}

const QUEUE_KEY = 'bystrzakowo-stats-queue';
const MAX_QUEUE = 500;
const BATCH = 100;

const allowed = typeof location !== 'undefined' && (isNative() || new URLSearchParams(location.search).has('stats'));
/** Owner's test builds (preview on the phone, dev server): tagged so the summary can leave them out. */
const DEV = !!import.meta.env.DEV || !!import.meta.env.VITE_PREVIEW || !!import.meta.env.VITE_AUTOPLAY || !!import.meta.env.VITE_TOUR;

let queue: Queued[] = [];
let sending = false;
let errors = 0;
let started = false;
let visibleSince = 0;
let visitRounds = 0;

export const statsOn = (): boolean => state.progress.stats !== false;

/** iOS/Android version from the user agent, e.g. "iOS 18.1" (no phone model). Fallback when the native plugin is missing. */
function osVersion(): string {
  const ua = navigator.userAgent;
  const ios = /OS (\d+)[._](\d+)/.exec(ua);
  if (/iPhone|iPad/.test(ua) && ios) return `iOS ${ios[1]}.${ios[2]}`;
  // iPadOS web views report themselves as a Mac; touch gives them away.
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return 'iPadOS';
  const android = /Android (\d+(?:\.\d+)?)/.exec(ua);
  if (android) return `Android ${android[1]}`;
  return 'other';
}

const device = (): 'phone' | 'tablet' => (Math.min(screen.width, screen.height) >= 600 ? 'tablet' : 'phone');

function persist(): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    /* no storage: the queue stays in memory */
  }
}

/** Records an event (with the coarse context). Does nothing when statistics are off. */
export function track(name: StatsEvent, data: Record<string, unknown> = {}): void {
  if (!allowed || !statsOn()) return;
  if (name === 'round') visitRounds++;
  queue.push({ n: name, t: Date.now(), d: { ...statsContext(state.progress, today()), ...data } });
  if (queue.length > MAX_QUEUE) queue.splice(0, queue.length - MAX_QUEUE);
  persist();
}

/** The parent switched statistics on or off (off: the queue is cleared, nothing more is sent). */
export function setStats(on: boolean): void {
  state.progress.stats = on;
  if (!on) {
    queue = [];
    persist();
  }
  void saveState();
}

/** Sends the queue. `keepalive`: when the app goes to the background, so the request survives. */
async function flush(keepalive = false): Promise<void> {
  if (!allowed || !statsOn() || sending || queue.length === 0) return;
  sending = true;
  const batch = queue.slice(0, BATCH);
  try {
    const sys = await systemInfo();
    const res = await fetch(URL_EVENTS, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      keepalive,
      body: JSON.stringify({
        build: __APP_VERSION__,
        platform: platformName(),
        os: sys?.os ?? osVersion(),
        lang: state.progress.lang ?? navigator.language.slice(0, 2),
        device: device(),
        dev: DEV || !!sys?.testLab,
        events: batch,
      }),
    });
    // 4xx: the batch will never pass (e.g. an old format), drop it. 5xx / offline: try again later.
    if (res.ok || (res.status >= 400 && res.status < 500)) {
      queue.splice(0, batch.length);
      persist();
    }
  } catch {
    /* offline: stays in the queue */
  } finally {
    sending = false;
  }
}

function endVisit(): void {
  if (!visibleSince) return;
  const sec = Math.round((performance.now() - visibleSince) / 1000);
  visibleSince = 0;
  if (sec >= 5) track('visit', { sec: Math.min(sec, 4 * 3600), rounds: visitRounds });
  visitRounds = 0;
}

/** At startup (after loading the save): first launch day, the launch event, sending in the background. */
export function startStats(): void {
  if (started) return;
  started = true;
  if (!state.progress.firstDay) {
    state.progress.firstDay = today();
    void saveState();
  }
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (raw) queue = (JSON.parse(raw) as Queued[]).slice(-MAX_QUEUE);
  } catch {
    queue = [];
  }
  if (!allowed) return;
  track('launch', { first: daysSince(state.progress.firstDay, today()) === 0 && state.progress.rounds === 0 });
  visibleSince = performance.now();
  window.setInterval(() => void flush(), 120_000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      endVisit();
      void flush(true);
    } else visibleSince = performance.now();
  });
  window.addEventListener('error', (e) => error(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => error(String(e.reason)));
  window.setTimeout(() => void flush(), 10_000);
}

/** JavaScript error (at most 5 per launch, message only). */
function error(message: string): void {
  if (errors >= 5) return;
  errors++;
  track('error', { msg: message.slice(0, 200) });
}
