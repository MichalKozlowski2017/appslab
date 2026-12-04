/**
 * Tasks of the day on screen (sim/tasks.ts): a sticky note at the top when a round met one, and the card with the
 * three tasks from the menu. The note sits at the top of a summary, away from the keyboard (owner-26).
 */
import { Container, Graphics, Rectangle } from 'pixi.js';
import { haptics } from '@appslab/core';
import { popIn, type Scene } from '@appslab/kit2d';
import { bannerHeight } from './ads.ts';
import { tr } from './sim/i18n.ts';
import { dailyTasks, type TaskId, tasksDone } from './sim/tasks.ts';
import { progress, today } from './state.ts';
import { sfx } from './sfx.ts';
import { button, C, fitText, text } from './ui.ts';
import { sketchFill, sketchLine, sketchRect } from './sketch.ts';

/** A note "✓ Task of the day: …" at the top for a few seconds, one line per task met. */
export function showTaskNote(scene: Scene, ids: readonly TaskId[], delay = 0.6): void {
  if (!ids.length) return;
  scene.timers.after(delay, () => {
    if (scene.destroyed) return;
    const res = scene.game.pixelRatio;
    const view = scene.game.view;
    const note = new Container();
    const lines = ids.map((id) => tr('taskDone', { task: tr(`task_${id}`) })).join('\n');
    const t = text(lines, 28, C.ink, res, { fontWeight: '700', align: 'center', lineHeight: 38, wordWrap: true, wordWrapWidth: 560 });
    t.anchor.set(0.5);
    const w = Math.min(640, t.width + 60);
    const h = t.height + 36;
    const plate = new Graphics();
    sketchFill(plate, -w / 2, -h / 2, w, h, { seed: 600, color: 0xffd84a, r: 18, dx: 6, dy: 6, amp: 3 });
    sketchFill(plate, -w / 2, -h / 2, w, h, { seed: 601, color: C.paper, r: 18, dx: 0, dy: 0, amp: 2 });
    sketchRect(plate, -w / 2, -h / 2, w, h, { seed: 602, r: 18, width: 4 });
    note.addChild(plate, t);
    note.rotation = -0.015;
    note.eventMode = 'none';
    note.position.set(view.width / 2, view.safe.top + 24 + h / 2);
    scene.addChild(note);
    void popIn(scene.tweens, note, 0.35);
    sfx(scene.game.sound).key(1.5);
    haptics.success();
    scene.timers.after(3.2, () => {
      if (note.destroyed) return;
      scene.tweens.to(note, { alpha: 0 }, { duration: 0.3 });
      scene.timers.after(0.31, () => note.destroy({ children: true }));
    });
  });
}

/** "Zadania dnia 1/3 ›" for the menu. */
export function tasksLine(): string {
  const day = today();
  return tr('tasksLine', { n: tasksDone(progress, day).length, of: dailyTasks(day).length });
}

/** The card with today's three tasks, ticked in red pen when met. A tap anywhere closes it. */
export function showTasksCard(scene: Scene, under: readonly Container[] = []): () => void {
  const res = scene.game.pixelRatio;
  const view = scene.game.view;
  const day = today();
  const done = tasksDone(progress, day);
  const layer = new Container();
  const dim = new Graphics().rect(0, 0, view.width, view.height).fill({ color: C.ink, alpha: 0.45 });
  dim.eventMode = 'static';
  dim.hitArea = new Rectangle(0, 0, view.width, view.height);
  const W = 620;
  const card = new Container();
  const title = text(tr('tasksTitle'), 48, C.ink, res, { fontWeight: '800' });
  title.anchor.set(0.5, 0);
  title.position.set(0, 30);
  const sub = text(tr('tasksSub'), 24, C.muted, res, { fontWeight: '600', align: 'center', wordWrap: true, wordWrapWidth: W - 80 });
  sub.anchor.set(0.5, 0);
  sub.position.set(0, 96);
  card.addChild(title, sub);
  let y = sub.y + sub.height + 30;
  for (const id of dailyTasks(day)) {
    const met = done.includes(id);
    const box = sketchRect(new Graphics(), -W / 2 + 40, y, 44, 44, { seed: 610 + y, r: 8, width: 3, amp: 1.2, double: false });
    if (met) {
      // A tick in red pen over the box.
      sketchLine(box, -W / 2 + 46, y + 22, -W / 2 + 60, y + 38, { seed: 620 + y, color: C.danger, width: 6, amp: 1 });
      sketchLine(box, -W / 2 + 60, y + 38, -W / 2 + 92, y - 6, { seed: 630 + y, color: C.danger, width: 6, amp: 1 });
    }
    const t = text(tr(`task_${id}`), 30, met ? C.muted : C.ink, res, { fontWeight: '700', wordWrap: true, wordWrapWidth: W - 160 });
    t.position.set(-W / 2 + 110, y + 2);
    card.addChild(box, t);
    y += Math.max(64, t.height + 26);
  }
  const close = button(tr('close'), res, () => shut(), { width: 300, height: 92, fontSize: 34, color: '#24324a' });
  close.position.set(0, y + 70);
  const H = y + 140;
  const plate = new Graphics();
  sketchFill(plate, -W / 2, 0, W, H, { seed: 640, color: C.paper, r: 30, dx: 0, dy: 0, amp: 2 });
  sketchRect(plate, -W / 2, 0, W, H, { seed: 641, r: 30, width: 4, amp: 3 });
  card.addChildAt(plate, 0);
  card.addChild(close);
  const room = view.height - view.safe.top - view.safe.bottom - bannerHeight() - 40;
  const k = Math.min(1, room / H);
  card.scale.set(k);
  card.position.set(view.width / 2, Math.max(view.safe.top + 20, (view.height - bannerHeight() - H * k) / 2));
  layer.addChild(dim, card);
  scene.addChild(layer);
  // The scene's own buttons under the card showed through the dim and doubled its frame: hidden while it is open.
  const hidden = under.filter((c) => c.visible);
  for (const c of hidden) c.visible = false;
  void popIn(scene.tweens, card, 0.35);
  haptics.tap();
  let closed = false;
  function shut(): void {
    if (closed) return;
    closed = true;
    for (const c of hidden) if (!c.destroyed) c.visible = true;
    haptics.tap();
    scene.tweens.to(layer, { alpha: 0 }, { duration: 0.15 });
    scene.timers.after(0.16, () => layer.destroy({ children: true }));
  }
  dim.on('pointertap', () => {
    sfx(scene.game.sound).ui();
    shut();
  });
  layer.on('back', shut);
  return shut;
}

