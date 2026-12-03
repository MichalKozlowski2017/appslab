import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Stats, activity, range, type StatsEvent } from './stats.ts';

const store = new Map<string, string>();
let bodies: { events: StatsEvent[] }[] = [];
let status = 200;

beforeEach(() => {
  store.clear();
  bodies = [];
  status = 200;
  vi.stubGlobal('location', { search: '?stats' });
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  vi.stubGlobal('navigator', { userAgent: 'test', language: 'pl-PL', maxTouchPoints: 0 });
  vi.stubGlobal('screen', { width: 390, height: 844 });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init: { body: string }) => {
      bodies.push(JSON.parse(init.body) as { events: StatsEvent[] });
      return { ok: status < 300, status };
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const make = (on = () => true) =>
  new Stats({ url: 'https://example.test/api/events', queueKey: 'q', build: '1.0.0', on, context: () => ({ day: 3 }) });

describe('Stats', () => {
  it('adds the context to every event and keeps the queue in storage', () => {
    const s = make();
    s.track('round', { score: 12 });
    expect(s.pending).toBe(1);
    const saved = JSON.parse(store.get('q') ?? '[]') as StatsEvent[];
    expect(saved[0]).toMatchObject({ n: 'round', d: { day: 3, score: 12 } });
  });

  it('records nothing when the player switched statistics off', () => {
    const s = make(() => false);
    s.track('round', {});
    expect(s.pending).toBe(0);
  });

  it('records nothing in the browser without ?stats', () => {
    vi.stubGlobal('location', { search: '' });
    const s = make();
    s.track('round', {});
    expect(s.pending).toBe(0);
  });

  it('drops an event bigger than the service keeps', () => {
    const s = make();
    s.track('round', { words: 'x'.repeat(5000) });
    expect(s.pending).toBe(0);
  });

  it('sends a batch with the header and empties the queue', async () => {
    const s = make();
    s.track('round', { score: 1 });
    s.track('share', { w: 'day' });
    await s.flush();
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toMatchObject({ build: '1.0.0', platform: 'web', lang: 'pl', device: 'phone', dev: false });
    expect(bodies[0]?.events.map((e) => e.n)).toEqual(['round', 'share']);
    expect(s.pending).toBe(0);
  });

  it('keeps the batch on a server error or a missing endpoint and drops it on a rejected one', async () => {
    const s = make();
    s.track('round', {});
    status = 500;
    await s.flush();
    expect(s.pending).toBe(1);
    status = 404;
    await s.flush();
    expect(s.pending).toBe(1);
    status = 400;
    await s.flush();
    expect(s.pending).toBe(0);
  });

  it('splits a large queue so one request stays under the body limit', async () => {
    const s = make();
    for (let i = 0; i < 80; i++) s.track('round', { words: 'x'.repeat(3500) });
    await s.flush();
    const first = bodies[0]?.events.length ?? 0;
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(80);
    expect(JSON.stringify(bodies[0]).length).toBeLessThan(200_000);
    expect(s.pending).toBe(80 - first);
  });

  it('sends a smaller batch when the app goes to the background (keepalive)', async () => {
    const s = make();
    for (let i = 0; i < 40; i++) s.track('round', { words: 'x'.repeat(3500) });
    await s.flush(true);
    expect(JSON.stringify(bodies[0]).length).toBeLessThan(32_000);
  });

  it('gives every event its own number', () => {
    const s = make();
    s.track('round', {});
    s.track('round', {});
    const saved = JSON.parse(store.get('q') ?? '[]') as StatsEvent[];
    expect(saved[0]?.u).toMatch(/^[0-9a-f]{16}$/);
    expect(saved[0]?.u).not.toBe(saved[1]?.u);
  });

  it('keeps only the newest events over the queue limit', () => {
    const s = new Stats({ url: 'x', queueKey: 'q', build: '1', on: () => true, context: () => ({}), maxQueue: 3 });
    for (let i = 0; i < 5; i++) s.track('round', { i });
    const saved = JSON.parse(store.get('q') ?? '[]') as StatsEvent[];
    expect(saved.map((e) => e.d.i)).toEqual([2, 3, 4]);
  });

  it('cleared() empties the queue', () => {
    const s = make();
    s.track('round', {});
    s.cleared();
    expect(s.pending).toBe(0);
    expect(store.get('q')).toBe('[]');
  });
});

describe('range', () => {
  it('puts a count into its range', () => {
    const edges = [0, 1, 4, 9, 29, 99];
    expect([0, 1, 2, 4, 5, 30, 99, 100, 5000].map((n) => range(n, edges))).toEqual(['0', '1', '2-4', '2-4', '5-9', '30-99', '30-99', '100+', '100+']);
  });

  it('counts an active player once a day, before the first event of the day, without any id', () => {
    let date = '2026-12-02';
    const s = new Stats({ url: 'https://example.test/api/events', queueKey: 'q', build: '1', on: () => true, context: () => ({ day: 3 }), today: () => date });
    s.track('round');
    s.track('round');
    date = '2026-12-03';
    s.track('share');
    const names = (JSON.parse(store.get('q') ?? '[]') as StatsEvent[]).map((e) => `${e.n}${e.d.w ? ':w' : ''}${e.d.mo ? ':mo' : ''}`);
    expect(names).toEqual(['active:w:mo', 'round', 'round', 'active', 'share']);
  });

  it('a full storage does not repeat the active event, and switching statistics off and on counts the player again', () => {
    const date = '2026-12-02';
    let on = true;
    const s = new Stats({ url: 'https://example.test/api/events', queueKey: 'q', build: '1', on: () => on, context: () => ({}), today: () => date });
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (k.endsWith('.active')) throw new Error('full');
        store.set(k, v);
      },
      removeItem: (k: string) => void store.delete(k),
    });
    s.track('round');
    s.track('round');
    expect((JSON.parse(store.get('q') ?? '[]') as StatsEvent[]).map((e) => e.n)).toEqual(['active', 'round', 'round']);
    on = false;
    s.cleared();
    s.track('round');
    on = true;
    s.track('setting');
    const names = (JSON.parse(store.get('q') ?? '[]') as StatsEvent[]).map((e) => e.n);
    expect(names).toEqual(['active', 'setting']);
  });

  it('fields of the active event only', () => {
    const s = new Stats({ url: 'https://example.test/api/events', queueKey: 'q', build: '1', on: () => true, context: () => ({ days: '2-3' }), today: () => '2026-12-02', activeData: () => ({ day: 3 }) });
    s.track('round');
    const [active, round] = JSON.parse(store.get('q') ?? '[]') as StatsEvent[];
    expect(active!.d).toEqual({ days: '2-3', day: 3, w: true, mo: true });
    expect(round!.d).toEqual({ days: '2-3' });
  });

  it('without `today` there is no active event', () => {
    const s = make();
    s.track('round');
    expect(s.pending).toBe(1);
  });

  it('new day, week (from Monday) and month', () => {
    expect(activity(undefined, '2026-12-02')).toEqual({ w: true, mo: true });
    expect(activity('2026-12-02', '2026-12-02')).toBeNull();
    // Wednesday to Sunday: the same week; Sunday to Monday: a new one.
    expect(activity('2026-12-02', '2026-12-06')).toEqual({ w: false, mo: false });
    expect(activity('2026-12-06', '2026-12-07')).toEqual({ w: true, mo: false });
    // Monday 30 November to Tuesday 1 December: the same week, a new month.
    expect(activity('2026-11-30', '2026-12-01')).toEqual({ w: false, mo: true });
    expect(activity('2026-12-31', '2027-01-01')).toEqual({ w: false, mo: true });
    // A date from the future: the day counts again, the week and month do not.
    expect(activity('2026-12-20', '2026-12-03')).toEqual({ w: false, mo: false });
  });
});
