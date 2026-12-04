/**
 * Contact sheet: the kitten at every place of the flat, one after another, to see a paw or a head inside the furniture.
 *   node games/kitten/scripts/places.ts [place,place…]
 * The sheet: .shots/kitten-places/sheet.png
 */
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { STATIONS } from '../src/sim/home.ts';

const only = process.argv[2]?.split(',');
const places = STATIONS.filter((s) => !only || only.includes(s.id));
const repo = join(import.meta.dirname, '../../..');
const out = join(repo, '.shots/kitten-places');
rmSync(out, { recursive: true, force: true });

// Everything that can be bought stands in the flat.
const extras = Object.fromEntries(STATIONS.filter((s) => s.needs).map((s) => [s.needs, s.needs]));
const steps = ['wait:1500', `eval:Object.assign(play.world.life.decor,${JSON.stringify(extras)});play.flat.dress(play.world.life).then(()=>0)`, 'wait:800'];
for (const { id, room } of places) {
  // The piano takes the place of the aquarium.
  const decor = id === 'piano' || id === 'aquarium' ? `play.world.life.decor.aquarium='${id}';play.flat.dress(play.world.life);` : '';
  // The game runs as fast as the computer can, until the kitten is there.
  steps.push(`eval:${decor}play.go('${room}',false);play.mind.goUse('${id}',600);for(let i=0;i<3600&&!(play.mind.trip?.used>1);i++)play.update(1/60);play.mind.trip?.used??'not there'`);
  steps.push('wait:900', `shot:${id}`);
}
const res = spawnSync('node', ['tools/playtest/shot.ts', 'games/kitten', '--gpu', '--query', 'debug&name=Luna', '--out', out, '--steps', steps.join('\n')], { cwd: repo, encoding: 'utf8' });
console.log(res.stdout + res.stderr);
if (res.status) process.exit(1);
const files = places.flatMap((s, i) => ['-label', s.id, join(out, `${i + 1}-${s.id}.png`)]);
spawnSync('montage', [...files, '-tile', '8x', '-geometry', '260x+4+4', join(out, 'sheet.png')], { stdio: 'inherit' });
