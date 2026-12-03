import { SaveStore } from '@appslab/core';
import { showDiagnostics } from './diag.ts';
import { askName } from './hud.ts';
import { Kitten } from './kitten/kitten.ts';
import { Play } from './play.ts';
import { buildRoom } from './room.ts';
import { NEW_SAVE, type Save, Story } from './sim/story.ts';
import { Stage } from './stage.ts';
import { addTestPanel } from './test-panel.ts';

const stage = new Stage();
const store = new SaveStore<Save>('kitten', NEW_SAVE);
const [save, room, kitten] = await Promise.all([
  store.load(),
  buildRoom(stage.scene, stage.renderer, stage.rng),
  Kitten.load('models/kitten.glb', stage.rng),
]);
const story = new Story(save);
const play = new Play(stage, kitten, room, story, () => void store.save(save));
const query = new URLSearchParams(location.search);
if (query.has('diag') || import.meta.env.VITE_DIAG) showDiagnostics(stage);
if (query.has('debug')) Object.assign(window, { play, kitten, story });
if (query.has('test') || import.meta.env.VITE_TEST) {
  addTestPanel(save, {
    morning: () => play.skipNight(),
    wild: (value) => play.setWild(value),
    reset: () => void store.clear().then(() => location.reload()),
  });
}
stage.start();
document.querySelector('.loading')?.classList.add('done');
stage.markReady();

if (query.has('name')) save.name ||= query.get('name')!;
save.name ||= await askName();
play.visit();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') play.visit();
});
