import { Game } from '@funfactory/kit2d';
import { loadPrices } from './price-feed.ts';
import { loadManifest, setStyle } from './art.ts';
import { save } from './state.ts';
import { MenuScene } from './scenes/menu.ts';
import { loadSave } from './state.ts';
import { loadFont } from './ui.ts';

const game = await new Game({ background: '#f7efe2' }).start();
await Promise.all([loadFont(), loadSave(), loadPrices(), loadManifest()]);
// Art style: ?style= in playtests, otherwise the one picked in the menu.
await setStyle(new URLSearchParams(location.search).get('style') ?? save.artStyle);

// Playtests can jump straight to a screen: ?scene=home | day | pack | tempo | hunt.
const scene = new URLSearchParams(location.search).get('scene');
if (scene === 'home') await game.scenes.go(new (await import('./scenes/home.ts')).HomeScene('menu'), { fade: 0 });
else if (scene === 'day') await game.scenes.go(new (await import('./scenes/day.ts')).DayScene(), { fade: 0 });
else if (scene === 'pack') await game.scenes.go(new (await import('./scenes/pack.ts')).PackScene(), { fade: 0 });
else if (scene === 'tempo') await game.scenes.go(new (await import('./scenes/tempo.ts')).TempoScene(), { fade: 0 });
else if (scene === 'hunt') await game.scenes.go(new (await import('./scenes/hunt.ts')).HuntScene(1, false), { fade: 0 });
else await game.scenes.go(new MenuScene(), { fade: 0 });
