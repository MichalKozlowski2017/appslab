// First: built-ins that old WebViews lack, before any module uses them.
import './polyfills.ts';
import { SaveStore } from '@appslab/core';
import { onReminder } from '@appslab/core/reminders';
import { Album } from './album.ts';
import { tryCall } from './calls.ts';
import { showDiagnostics } from './diag.ts';
import { Flat } from './flat.ts';
import { askName } from './hud.ts';
import { Kitten } from './kitten/kitten.ts';
import { Play } from './play.ts';
import { reviveLife } from './sim/life.ts';
import { NEW_SAVE, type Save, Story } from './sim/story.ts';
import { Stage } from './stage.ts';
import { startStats, track } from './stats.ts';
import { addTestPanel } from './test-panel.ts';

// Checks the boot guard in index.html: the start fails on purpose.
if (new URLSearchParams(location.search).has('bootfail')) throw new Error('boot test');
const stage = new Stage();
const store = new SaveStore<Save>('kitten', NEW_SAVE);
const [save, album, flat, kitten] = await Promise.all([
  store.load(),
  Album.load(),
  Flat.build(stage.scene, stage.renderer, stage.rng),
  Kitten.load('models/kitten.glb', stage.rng),
]);
save.life = reviveLife(save.life, Date.now());
const story = new Story(save);
/** The save was wiped: the farewell of this page must not write it again. */
let over = false;
const play = new Play(stage, kitten, flat, story, album, () => void (over || store.save(save)));
const query = new URLSearchParams(location.search);
if (query.has('diag') || import.meta.env.VITE_DIAG) showDiagnostics(stage);
if (query.has('debug')) Object.assign(window, { play, kitten, story });
if (query.has('test') || import.meta.env.VITE_TEST) {
  addTestPanel(save, {
    morning: () => play.skipNight(),
    hours: (count) => play.skipHours(count),
    wild: (value) => play.setWild(value),
    mess: () => play.nextMess(),
    call: () => void tryCall(story),
    reset: () => {
      over = true;
      void Promise.all([store.clear(), album.clear()]).then(() => location.reload());
    },
  });
}
stage.start();
document.querySelector('.loading')?.classList.add('done');
stage.markReady();

// A kitten without a name has not come home yet (closed on the naming screen, it is counted once more: rare, accepted).
const first = !save.name;
startStats(save, first);
if (query.has('name')) save.name ||= query.get('name')!;
save.name ||= await askName((coat) => (save.life!.decor.fur = coat));
if (first) track('funnel', { s: 'named' });
play.visit();
onReminder((about) => play.answerCall(about));
// From the Android app.
addEventListener('back', (e) => {
  if (play.back()) e.preventDefault();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') play.visit();
  else play.leave();
});
