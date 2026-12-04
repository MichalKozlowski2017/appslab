/**
 * Monkey test: random taps and drags in every room, also on the buttons and cards, with hours passing in between.
 * Exit code ≠ 0 from `pnpm shot` = JS error or the scene never got ready.
 *   node games/kitten/scripts/monkey.ts [room,room…] [--taps 60] [--seed 1]
 * Screenshots: .shots/kitten-monkey/<room>/
 */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { Rng } from '@appslab/core';
import { ROOMS } from '../src/sim/home.ts';

const args = process.argv.slice(2);
const opt = (name: string, standard: number) => (args.includes(name) ? Number(args[args.indexOf(name) + 1]) : standard);
const only = args[0] && !args[0].startsWith('--') ? args[0].split(',') : [...ROOMS];
const taps = opt('--taps', 60);
const repo = join(import.meta.dirname, '../../..');
const W = 720;
const H = 1561;

let failed = 0;
for (const [i, room] of only.entries()) {
  const rng = new Rng(opt('--seed', 1) * 100 + i);
  const x = () => rng.int(20, W - 20);
  const y = () => rng.int(120, H - 20);
  const steps = ['wait:1500', `eval:play.world.life.buttons=200;play.go('${room}');0`, 'wait:1500'];
  for (let t = 0; t < taps; t++) {
    const r = rng.next();
    // The buttons of the room are in one row above the bar with the rooms.
    if (r < 0.25) steps.push(`tap:${x()}:${rng.int(1290, 1400)}`);
    else if (r < 0.65) steps.push(`tap:${x()}:${y()}`);
    else if (r < 0.93) steps.push(`drag:${x()}:${y()}:${x()}:${y()}`);
    else steps.push(`eval:play.skipHours(${rng.int(1, 30)});0`);
    steps.push(`wait:${rng.int(100, 900)}`);
    if (t % 20 === 19) steps.push(`shot:t${t + 1}`);
  }
  const res = spawnSync('node', ['tools/playtest/shot.ts', 'games/kitten', '--gpu', '--query', 'debug&name=Luna', '--seed', String(i + 1), '--out', join(repo, '.shots/kitten-monkey', room), '--steps', steps.join('\n')], { cwd: repo, encoding: 'utf8' });
  const errors = (res.stdout + res.stderr).split('\n').slice(-8).filter((line) => res.status !== 0 && !line.startsWith('zrzut'));
  if (res.status !== 0) failed++;
  console.log(`${res.status === 0 ? 'OK  ' : 'FAIL'} ${room}${errors.length ? `\n    ${errors.join('\n    ')}` : ''}`);
}
process.exit(failed);
