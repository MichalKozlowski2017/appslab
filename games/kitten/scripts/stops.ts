/**
 * Every game of the kitten, started from several states of the kitten and put away at several moments.
 * Afterwards the kitten has to stand in its room, on the floor or on furniture, not in the air, not in a wall,
 * and in sight it must never have jumped further than a leap in one frame (lesson code-51: four repeats in one day).
 * Out of sight, between rooms, it skips the way on purpose (`Resident`, `unseen`), and in hide and seek it hides in the dark.
 *   node games/kitten/scripts/stops.ts [tool,tool…] [seed]
 * Exit code 1 and a list of problems when something is wrong. Run after every change to a game or to how the kitten moves.
 */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { PITCH } from '../src/sim/home.ts';

/** Games that take the finger, by room. Menus (food, tricks, clinic) and the lamp are not games. */
const GAMES: Record<string, readonly string[]> = {
  bath: ['scoop', 'wash', 'brush', 'clipper'],
  kitchen: ['fish'],
  living: ['wand', 'laser', 'ball', 'easel'],
  bedroom: ['mouse', 'hide', 'cups'],
  balcony: ['garden', 'bubbles', 'hurdles', 'wheel'],
};
/** Where the kitten is when the game starts. */
const STATES = ['floor', 'furniture', 'asleep', 'carrying', 'coming'] as const;
/** Seconds of play before the game is put away. */
const AFTER = [0, 0.4, 1.2, 3];
/** A leap is about 4 m/s; more than this in one frame is a jump through the flat. */
const MAX_STEP = 0.35;

const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : undefined;
const seed = process.argv[3] ?? '5';
const repo = join(import.meta.dirname, '../../..');

// Runs in the page, with `play` from `?debug`. One eval per game, so no step runs for too long.
const setup = `window.__stops={problems:[],step:0};
const u=play.update.bind(play);let last=null;
play.update=(dt)=>{u(dt);const p=play.mind.pos,b=play.mind.base,seen=(x)=>Math.abs(x-b)<${PITCH / 2};if(last&&seen(last.x)&&seen(p.x)&&!play.seek.on){const d=Math.hypot(p.x-last.x,p.y-last.y,p.z-last.z);if(d>__stops.step){__stops.step=d;__stops.how=play.mind.activity+' '+[last.x-b,last.y,last.z].map(v=>v.toFixed(2)).join(',')+' > '+[p.x-b,p.y,p.z].map(v=>v.toFixed(2)).join(',')+(play.tool?' in '+play.tool.constructor.name:' after')}}last={x:p.x,y:p.y,z:p.z}};
window.run=(s)=>{for(let i=0;i<s*60;i++)play.update(1/60)};
window.scribble=(s)=>{const n=Math.round(s*60);let k='down';for(let i=0;i<n;i++){const a=i/12;play.point(k,{ndc:{x:Math.sin(a)*0.35,y:Math.cos(a*0.7)*0.25-0.1},x:0,y:0});k='move';play.update(1/60)}if(n)play.point('up',{ndc:{x:0,y:-0.1},x:0,y:0})};
play.story.save.calls=false;
for(const id of ${JSON.stringify(Object.values(GAMES).flat())}.concat(['tidy','heal']))play.world.life.tips.push('guide:'+id);
play.world.life.tips.push(...${JSON.stringify(Object.keys(GAMES))});
1`;

function game(room: string, tool: string, other: string): string {
  return `(()=>{const out=[];
for(const state of ${JSON.stringify(STATES)})for(const after of ${JSON.stringify(AFTER)}){
 try{
  const life=play.world.life;Object.assign(life,{food:1,fun:0.5,love:1,clean:1,ill:null,blunt:0});life.messes.length=0;play.messes.sync(life.messes);
  play.finish();run(0.5);
  if(state==='coming'){play.go('${other}',false);run(6);play.go('${room}',false)}
  else{play.go('${room}',false);run(6)}
  const m=play.mind;
  if(state==='furniture'){const s=STATIONS.find(s=>s.room==='${room}');if(s){m.goUse(s.id,600);for(let i=0;i<3600&&!(m.trip?.used>1);i++)play.update(1/60)}}
  if(state==='asleep')m.enter('sleep');
  if(state==='carrying'){const t=play.toybox.get('sock');m.hold(t)}
  __stops.step=0;
  play.use('${tool}');
  const started=Boolean(play.tool)||play.seek.on;
  scribble(after);run(0.2);
  play.finish();run(4);
  const p=m.pos;const where=[p.x-m.base,p.y,p.z].map(v=>v.toFixed(2)).join(' ');
  const bad=[];
  if(m.hung)bad.push('hangs');if(m.flying)bad.push('in the air');if(m.roll)bad.push('upside down');
  if(Math.abs(p.x-m.base)>${PITCH / 2}||p.z<-2.2||p.z>0.9||p.y<-0.01||p.y>2.6)bad.push('outside the room at '+where);
  if(__stops.step>${MAX_STEP})bad.push('jumped '+__stops.step.toFixed(2)+' m in one frame ('+__stops.how+')');
  if(play.tool||play.seek.on)bad.push('the game did not end');
  if(bad.length)out.push('${tool} '+state+' '+after+(started?'':' (did not start)')+': '+bad.join(', '));
 }catch(e){out.push('${tool} '+state+' '+after+': '+e)}
}
return out.join(' | ')||'ok'})()`;
}

const rooms = Object.keys(GAMES);
const steps = ['wait:1500', `eval:${setup.replaceAll('\n', ' ')}`, `eval:import('/src/sim/home.ts').then((h)=>{window.STATIONS=h.STATIONS.filter((s)=>!s.needs&&!s.via);return 1})`];
for (const [room, tools] of Object.entries(GAMES)) {
  const other = rooms[(rooms.indexOf(room) + 2) % rooms.length]!;
  for (const tool of tools) if (!only || only.includes(tool)) steps.push(`eval:${game(room, tool, other).replaceAll('\n', ' ')}`);
}
const res = spawnSync('node', ['tools/playtest/shot.ts', 'games/kitten', '--query', `debug&name=Luna&seed=${seed}`, '--out', join(repo, '.shots/kitten-stops'), '--steps', steps.join('\n')], { cwd: repo, encoding: 'utf8' });
const results = (res.stdout + res.stderr).split('\n').filter((l) => l.startsWith('eval:')).slice(2).map((l) => l.slice(6).replace(/^"|"$/g, ''));
const problems = results.filter((r) => r !== 'ok');
for (const r of problems) for (const one of r.split(' | ')) console.log(one);
if (res.status) console.log(res.stdout + res.stderr);
console.log(`${results.length} games, ${STATES.length} states, ${AFTER.length} moments: ${problems.length ? 'problems above' : 'all fine'}`);
if (res.status || problems.length || !results.length) process.exit(1);
