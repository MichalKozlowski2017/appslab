import { palettes } from '@appslab/art';
import { Game } from '@appslab/kit2d';
import { PlayScene } from './scenes/play.ts';

const game = await new Game({ background: palettes.candy.bg }).start();
await game.scenes.go(new PlayScene(), { fade: 0 });
