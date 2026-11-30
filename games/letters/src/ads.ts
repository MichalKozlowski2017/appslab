/**
 * Ad slots, switched off. The owner's rules (owner-15): never during a round, never in the letter of the day,
 * never rewarded. Places prepared: a bottom banner on the menu and the summary, and a full-screen ad between
 * training rounds at most every third round.
 *
 * ?ads=preview shows grey placeholders, so the layout can be judged before an ad SDK exists.
 * Turning ads on needs: the AdMob plugin in games/letters (the kit has `ads` in @appslab/core), consent,
 * store declarations and replacing the placeholders below with real calls.
 */
import { Container, Graphics } from 'pixi.js';
import { params } from './data.ts';
import { C, text } from './ui.ts';

export const ADS_ENABLED = false;

/** Placeholders visible (playtests and layout review). */
export const adsPreview = (): boolean => params.get('ads') === 'preview';

/** Height reserved for the bottom banner (game units), 0 when no banner is shown. */
export const bannerHeight = (): number => (ADS_ENABLED || adsPreview() ? 120 : 0);

/** Full-screen ad after every third training round (never after the letter of the day or the tutorial). */
export const INTERSTITIAL_EVERY = 3;
let trainingRounds = 0;
let shownFor = 0;

/** Counts a finished training round (called once per round when it is saved). */
export function noteTrainingRound(): void {
  trainingRounds++;
}

/** True once per third training round, when a full-screen ad would show before the next one. */
export function interstitialDue(): boolean {
  if (!ADS_ENABLED && !adsPreview()) return false;
  if (trainingRounds === 0 || trainingRounds % INTERSTITIAL_EVERY !== 0 || shownFor === trainingRounds) return false;
  shownFor = trainingRounds;
  return true;
}

/** Grey placeholder of an ad slot with its description. */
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
