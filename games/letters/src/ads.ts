/**
 * Ads and the purchase that removes them (owner, 2026-12-01: ads outside the round and a one-time purchase that
 * switches them off). The owner's rules (owner-15): never during a round, never in the letter of the day, never
 * rewarded. A bottom banner on the menu and the summaries only; a full-screen ad between School duels at most every
 * third duel and never right after a new weekly record.
 *
 * Real units of the owner's AdMob account (publisher pub-5398153083126511, the iOS and Android apps of this game,
 * 2026-12-02); the app ids are in Info.plist (GADApplicationIdentifier) and AndroidManifest (APPLICATION_ID).
 * Test ads (`testing`) in the dev server and in builds made with VITE_TEST_ADS=1 (our own phones: clicking a real ad
 * of our own app counts as invalid traffic).
 *
 * Playtests: ?ads=preview shows grey placeholders of both kinds; ?banner=60 fakes a 60 pt banner in the browser,
 * shown after 0.9 s like a real one (&bannerDelay=0: at once);
 * ?noads fakes a bought "no ads"; ?iapmock gives the store price and makes the purchase succeed in the browser.
 */
import { Container, Graphics } from 'pixi.js';
import { ads, type AdsConfig, isNative } from '@appslab/core';
import { buy, type BuyResult, getProduct, owns, restore } from '@appslab/core/purchases';
import type { Game } from '@appslab/kit2d';
import { params } from './data.ts';
import { tr } from './sim/i18n.ts';
import { noteFullAd } from './sim/progress.ts';
import { persist, progress } from './state.ts';
import { C, text } from './ui.ts';
import { funnel, track } from './stats.ts';

export const ADS_ENABLED = true;

export const ADS: AdsConfig = {
  ios: { banner: 'ca-app-pub-5398153083126511/4992416618', interstitial: 'ca-app-pub-5398153083126511/3679334945' },
  android: { banner: 'ca-app-pub-5398153083126511/6586193178', interstitial: 'ca-app-pub-5398153083126511/2646948163' },
  testing: !!import.meta.env.DEV || import.meta.env.VITE_TEST_ADS === '1',
};

/** One-time product in App Store Connect and Google Play Console (non-consumable): no ads, forever. */
export const NO_ADS_ID = 'letters.noads';

/**
 * A scene that may show the bottom banner says so itself (menu, stats, journal, settings, the summaries outside the
 * letter of the day): never a round, a list, or a summary in the middle of the day's three cards (owner-15).
 */
export interface BannerScene {
  readonly bannerAllowed?: boolean;
}

const bannerAllowed = (scene: unknown): boolean => !!scene && (scene as BannerScene).bannerAllowed === true;

/** Placeholders visible (playtests and layout review). */
export const adsPreview = (): boolean => params.get('ads') === 'preview';

/** The player bought "no ads" (or a playtest fakes it). */
export const adsFree = (): boolean => progress.noAds || params.has('noads');

/** Game units per CSS point (set every frame from the view): the banner reports its height in points. */
let unitsPerPoint = 1;

/** Height the bottom banner takes now (game units), 0 when none is shown. Layouts keep their buttons above it. */
export function bannerHeight(): number {
  if (adsPreview()) return 120;
  return ads.bannerHeight > 0 ? Math.ceil(ads.bannerHeight * unitsPerPoint) + 8 : 0;
}

/**
 * Starts the ads after the consent forms (GDPR, then App Tracking Transparency on iOS) and shows the banner on the
 * scenes that allow it. The forms wait for the first scene that may show a banner (the menu or a summary), never over
 * a round: on the very first launch the warm-up round comes first (simulator, 2026-12-01). Resolves when the consent
 * is settled, so sign-in dialogs (Game Center) come after it, also outside a round.
 */
/** The first banner of a launch is counted once (statistics). */
let bannerCounted = false;

export function startAds(game: Game): Promise<void> {
  ads.disabled = !ADS_ENABLED || adsFree();
  const simulated = Number(params.get('banner'));
  if (simulated > 0 && !ads.disabled) ads.simulateBanner(simulated, Number(params.get('bannerDelay') ?? 900));
  // Every banner change lays the scene out again (through the scene manager), so no button sits under the banner.
  ads.onBanner((height) => {
    if (height > 0 && !bannerCounted) {
      bannerCounted = true;
      track('ad', { k: 'banner' });
    }
    game.scenes.resize(game.view);
  });
  let started: Promise<void> | null = null;
  // A purchase made on another device or before a reinstall is checked first: a buyer never sees the consent forms.
  const begin = () =>
    (started ??= syncNoAds().then(() => {
      // The store price early, so every offer shows the store's own (localized) price.
      if (!adsFree()) void noAdsPrice();
      return !ads.disabled && isNative() ? ads.init(ADS, () => import('@appslab/core/admob')) : undefined;
    }));
  return new Promise((settled) => {
    let shownScene: unknown = null;
    const apply = () => {
      void (bannerAllowed(game.scenes.current) && !ads.disabled ? ads.showBanner() : ads.hideBanner());
    };
    game.app.ticker.add(() => {
      unitsPerPoint = game.view.width / (game.app.screen.width || game.view.width);
      const scene = game.scenes.current;
      if (scene === shownScene) return;
      shownScene = scene;
      if (!bannerAllowed(scene)) {
        apply();
        return;
      }
      // The banner of this scene once the ads are ready (the first time: after the consent forms).
      void begin().then(() => {
        settled();
        apply();
      });
    });
  });
}

/** Full-screen ad after every third School duel (counted when a duel is saved). */
export const INTERSTITIAL_EVERY = 3;
let duels = 0;
let shownFor = 0;

/** Counts a finished duel (called once per duel when it is saved). */
export function noteTrainingRound(): void {
  duels++;
}

/** True once per third duel, when a full-screen ad shows before the next one; never right after a weekly record. */
export function interstitialDue(record = false): boolean {
  if (adsFree() || (!ADS_ENABLED && !adsPreview())) return false;
  if (duels === 0 || duels % INTERSTITIAL_EVERY !== 0 || shownFor === duels) return false;
  shownFor = duels;
  return !record;
}

/** Shows the full-screen ad if one is ready (resolves when it is closed; false when nothing showed). */
export async function showInterstitial(): Promise<boolean> {
  if (adsFree()) return false;
  const shown = await ads.showInterstitial();
  track('ad', { k: 'interstitial', ok: shown });
  return shown;
}

/**
 * The player has just seen a full-screen ad (a real one or the ?ads=preview placeholder). True once, after the third:
 * the caller then shows the "no ads" card (noads-offer.ts) before going on.
 */
export function fullAdSeen(): boolean {
  const due = noteFullAd(progress);
  persist();
  return due;
}

// The purchase

let priceCache: Promise<string | null> | null = null;
let storePrice: string | null = null;
/** Localized price of "no ads" from the store, or null (no store: the browser, or the product not set up yet). */
export function noAdsPrice(): Promise<string | null> {
  if (params.has('iapmock')) return Promise.resolve(tr('noAdsPriceFallback'));
  // No price (offline, store not ready) is not remembered: the next offer asks again.
  priceCache ??= getProduct(NO_ADS_ID).then((p) => {
    if (!p) priceCache = null;
    storePrice = p?.price ?? storePrice;
    return p?.price ?? null;
  });
  return priceCache;
}

/**
 * The price every offer shows (owner, 2026-12-02: always with the price): the store's once known, until then the
 * fixed price of the product. The game is sold only in Poland, at one price (docs/na-litere-sklep.md).
 */
export const noAdsPriceNow = (): string => storePrice ?? tr('noAdsPriceFallback');

function unlock(): void {
  progress.noAds = true;
  persist();
  ads.disabled = true;
  void ads.hideBanner();
}

/** At startup: a purchase from another device or before a reinstall. */
export async function syncNoAds(): Promise<void> {
  if (progress.noAds) return;
  if (await owns(NO_ADS_ID)) unlock();
}

/** Where the player tapped the offer (statistics): the settings, the line over the menu banner, the one-time card. */
export type OfferPlace = 'settings' | 'menu' | 'card';

/** Buys "no ads": 'pending' (Ask to Buy, cash payment) unlocks later, at the next start. */
export async function buyNoAds(where: OfferPlace): Promise<BuyResult> {
  funnel('buy_tap', { at: where });
  const r = params.has('iapmock') ? 'bought' : await buy(NO_ADS_ID);
  funnel('buy', { r, at: where });
  if (r === 'bought') unlock();
  return r;
}

/** Restores the purchase (required by Apple); true when it is owned. */
export async function restoreNoAds(): Promise<boolean> {
  const ok = params.has('iapmock') || (await restore(NO_ADS_ID));
  funnel('restore', { ok });
  if (ok) unlock();
  return ok;
}

/** Grey placeholder of an ad slot with its description (?ads=preview). */
export function placeholder(width: number, height: number, label: string, resolution: number): Container {
  const view = new Container();
  const g = new Graphics()
    .rect(0, 0, width, height)
    .fill({ color: 0xd9dee6 })
    .rect(0, 0, width, height)
    .stroke({ color: C.muted, width: 3 });
  const t = text(label, 26, C.muted, resolution, { fontWeight: '700', align: 'center', wordWrap: true, wordWrapWidth: width - 40 });
  t.anchor.set(0.5);
  t.position.set(width / 2, height / 2);
  view.addChild(g, t);
  return view;
}
