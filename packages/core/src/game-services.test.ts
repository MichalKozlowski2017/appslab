import { beforeEach, describe, expect, it, vi } from 'vitest';

const signIn = vi.hoisted(() => vi.fn());
vi.mock('@capacitor/core', () => ({ registerPlugin: () => ({ signIn }) }));
vi.mock('./platform.ts', () => ({ isNative: () => true, platformName: () => 'ios' }));

const { GameServices } = await import('./game-services.ts');
const CONFIG = { ios: {}, android: {} };
const IN = { authenticated: true, playerId: 'p', alias: 'a' };
const OUT = { authenticated: false, playerId: '', alias: '' };

describe('GameServices.connect', () => {
  beforeEach(() => signIn.mockReset());

  it('waits for the sign-in that still runs instead of reporting the player signed out', async () => {
    let answer!: (p: typeof IN) => void;
    signIn.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const s = new GameServices();
    void s.init(CONFIG);
    const connected = s.connect();
    answer(IN);
    expect(await connected).toBe(true);
    expect(signIn).toHaveBeenCalledTimes(1);
  });

  it('tries again after a failed start and reports the sign-in once', async () => {
    signIn.mockResolvedValueOnce(OUT).mockResolvedValueOnce(IN);
    const s = new GameServices();
    s.onConnected = vi.fn();
    await s.init(CONFIG);
    expect(s.available).toBe(false);
    expect(await s.connect()).toBe(true);
    expect(await s.connect()).toBe(true);
    expect(s.onConnected).toHaveBeenCalledTimes(1);
  });

  it('gives up when the system never answers', async () => {
    signIn.mockResolvedValueOnce(OUT).mockReturnValueOnce(new Promise(() => {}));
    const s = new GameServices();
    await s.init(CONFIG);
    expect(await s.connect(20)).toBe(false);
  });
});
