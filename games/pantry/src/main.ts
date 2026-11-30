import { Game, motion } from '@appslab/kit2d';
import { loadPrices } from './price-feed.ts';
import { DEFAULT_STYLE, loadManifest, setStyle } from './art.ts';
import { loadSave } from './state.ts';
import { loadFont } from './ui.ts';
import { initSounds } from './sounds.ts';
import { resumeScene } from './resume.ts';

const game = await new Game({ background: '#f7efe2' }).start();
await Promise.all([loadFont(), loadSave(), loadPrices(), loadManifest()]);
// Calm by design: follow the phone's "reduce motion" setting (a switch in the game comes with the settings).
motion.followSystem();
initSounds(game);
// Art: the cartoon3d style (?style=emoji in playtests shows the placeholders).
await setStyle(new URLSearchParams(location.search).get('style') ?? DEFAULT_STYLE);

// Playtests can jump straight to a screen: ?scene=home | pack | tempo | hunt | touch | shop (&anchors shows the layout). The game itself starts on the day.
const scene = new URLSearchParams(location.search).get('scene');
if (scene === 'shop') {
  // A neighbour's trip straight into the shop (playtests).
  const { neighborOfDay, neighborTrip } = await import('./sim/recipes.ts');
  const { difficulty, trimTrip } = await import('./sim/difficulty.ts');
  const { save } = await import('./state.ts');
  const trip = trimTrip(neighborTrip(neighborOfDay(save.day)), difficulty(save.level).maxKinds);
  await game.scenes.go(new (await import('./scenes/shop.ts')).ShopScene(trip), { fade: 0 });
} else if (scene === 'touch') await game.scenes.go(new (await import('./scenes/touch-table.ts')).TouchTableScene(), { fade: 0 });
else if (scene === 'home') await game.scenes.go(new (await import('./scenes/home.ts')).HomeScene(), { fade: 0 });
else if (scene === 'pack') await game.scenes.go(new (await import('./scenes/pack.ts')).PackScene(), { fade: 0 });
else if (scene === 'tempo') await game.scenes.go(new (await import('./scenes/tempo.ts')).TempoScene(), { fade: 0 });
else if (scene === 'hunt') await game.scenes.go(new (await import('./scenes/hunt.ts')).HuntScene(1, false), { fade: 0 });
else await game.scenes.go((await resumeScene()) ?? new (await import('./scenes/day.ts')).DayScene(), { fade: 0 });
