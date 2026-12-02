import { Game } from '@appslab/kit2d';
import { BootScene } from './scenes/boot.ts';

// At least 1280 units tall: an iPad (4:3) gets a wider view instead of a squeezed one (lesson code-05).
const game = await new Game({ background: '#000000', minHeight: 1280 }).start();
await game.scenes.go(new BootScene(), { fade: 0 });
