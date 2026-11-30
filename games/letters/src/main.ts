import { Game } from '@appslab/kit2d';
import { loadDicts } from './data.ts';
import { RoundScene } from './scenes/round.ts';
import { loadFont } from './ui.ts';

const game = await new Game({ background: '#fffdf7' }).start();
await Promise.all([loadFont(), loadDicts()]);
// Prototype stage 1: straight into a round; every next letter is free and unlimited.
await game.scenes.go(new RoundScene(), { fade: 0 });
