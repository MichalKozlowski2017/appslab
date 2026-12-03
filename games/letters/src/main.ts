import { gameServices } from '@appslab/core';
import { Game } from '@appslab/kit2d';
import { GAME_SERVICES } from './game-services-config.ts';
import { startAds } from './ads.ts';
import { loadArt } from './art.ts';
import { flushWordReports, loadWordReports } from './word-reports.ts';
import { loadDicts, params } from './data.ts';
import { initSounds, sfx } from './sfx.ts';
import { playedToday } from './sim/progress.ts';
import { applySettings, loadProgress, progress, resubmitWeekly, today } from './state.ts';
import { loadFont, setButtonSound } from './ui.ts';
import { startStats } from './stats.ts';

// At least 1280 units tall: an iPad (4:3) gets a wider view instead of a squeezed one (the keyboard and the sheet fit).
const game = await new Game({ background: '#fffdf7', minHeight: 1280 }).start();
await Promise.all([loadFont(), loadDicts(), loadProgress(), loadArt(), loadWordReports()]);
void flushWordReports();
startStats();
applySettings(game.sound);
initSounds(game.sound);
setButtonSound(() => sfx(game.sound).ui());

// Ads first (the consent forms: GDPR, then tracking on iOS), then the leaderboards (Game Center / Play Games)
// sign-in, so the system dialogs never overlap on iOS (Play Games signs in by itself at process start, with a
// small banner only); boards without ids stay off.
gameServices.onConnected = resubmitWeekly;
void startAds(game).then(() => gameServices.init(GAME_SERVICES));

// Playtests can jump to a screen: ?scene=menu | round | daily | ranked | list | stats | journal | settings | credits | privacy | welcome | tutorial | offer (with ?fresh for a clean save).
const scene = params.get('scene');
if (scene === 'card') {
  // The share card of the last played letter of the day (or a sample when nothing was played).
  const { CardScene } = await import('./share-card.ts');
  const { currentStreak } = await import('./sim/progress.ts');
  const last = Object.keys(progress.days).sort().pop();
  const result = last ? progress.days[last]! : { letter: 'K', categories: ['country', 'city', 'animal', 'plant'], score: 310, max: 400, answers: [], levels: [0, 2, -1, 1], done: true } as const;
  await game.scenes.go(new CardScene({ ...result, categories: [...result.categories], answers: [...result.answers], levels: [...result.levels] }, last ?? today(), last ? currentStreak(progress, today()) : 3), { fade: 0 });
} else if (scene === 'stats') await game.scenes.go(new (await import('./scenes/stats.ts')).StatsScene(), { fade: 0 });
else if (scene === 'journal') await game.scenes.go(new (await import('./scenes/journal.ts')).JournalScene(), { fade: 0 });
else if (scene === 'settings') await game.scenes.go(new (await import('./scenes/settings.ts')).SettingsScene(), { fade: 0 });
else if (scene === 'credits') await game.scenes.go(new (await import('./scenes/credits.ts')).CreditsScene(), { fade: 0 });
else if (scene === 'privacy') await game.scenes.go(new (await import('./scenes/credits.ts')).CreditsScene('privacy'), { fade: 0 });
else if (scene === 'list') await game.scenes.go(new (await import('./scenes/list.ts')).ListScene(), { fade: 0 });
// The School plays the open sheet (2026-12-01): ?scene=ranked and ?scene=school open it.
else if (scene === 'ranked' || scene === 'school') await game.scenes.go(new (await import('./scenes/school-round.ts')).SchoolRoundScene(), { fade: 0 });
// The very first launch: a welcome screen, then the warm-up round.
else if (scene === 'welcome' || (!scene && !progress.tutorialDone)) await game.scenes.go(new (await import('./scenes/welcome.ts')).WelcomeScene(), { fade: 0 });
else if (scene === 'round' || (scene === 'daily' && !playedToday(progress, today())) || scene === 'tutorial') {
  const { RoundScene } = await import('./scenes/round.ts');
  const mode =
    scene === 'daily'
      ? ({ kind: 'daily', day: today() } as const)
      : scene === 'round'
        ? ({ kind: 'training' } as const)
        : ({ kind: 'tutorial' } as const);
  await game.scenes.go(new RoundScene(mode), { fade: 0 });
} else if (scene === 'offer') {
  // The one-time "no ads" card over the menu (playtests: it otherwise comes after the third full-screen ad).
  const menu = new (await import('./scenes/menu.ts')).MenuScene();
  await game.scenes.go(menu, { fade: 0 });
  (await import('./noads-offer.ts')).showNoAdsOffer(menu);
} else await game.scenes.go(new (await import('./scenes/menu.ts')).MenuScene(), { fade: 0 });
