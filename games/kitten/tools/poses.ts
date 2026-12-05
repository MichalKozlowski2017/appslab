/**
 * Pictures of the kitten for the instructions: cut out of the running game, in every coat.
 *   node games/kitten/tools/poses.ts
 */
import { execFileSync } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { COAT_IDS } from '../src/kitten/coats.ts';

const SIZE = 168;
const root = resolve(import.meta.dirname, '..');
const server = await createServer({ root, configFile: resolve(root, 'vite.config.ts'), server: { port: 5392, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 560, height: 560 } });
page.on('pageerror', (e) => console.error(String(e)));
await page.goto(`http://localhost:${server.config.server.port}/?seed=5&name=Luna&debug`);
await page.waitForFunction('window.__ff?.ready && window.play');
const work = await mkdtemp(join(tmpdir(), 'poses-'));

for (const pose of ['front', 'leap'] as const) {
  for (const coat of COAT_IDS) {
    const png = await page.evaluate(`(${cut})(${JSON.stringify(pose)}, ${JSON.stringify(coat)})`) as string;
    const file = join(work, `${pose}-${coat}.png`);
    await writeFile(file, Buffer.from(png.split(',')[1]!, 'base64'));
    execFileSync('magick', [file, '-trim', '+repage', '-filter', 'Lanczos', '-resize', `${SIZE}x${SIZE}`, '-gravity', 'south', '-background', 'none', '-extent', `${SIZE}x${SIZE}`, '-quality', '88', '-define', 'webp:alpha-quality=95', join(root, `public/art/coats/${pose}-${coat}.webp`)]);
  }
}
await browser.close();
await server.close();

/** Runs in the page. Drawn on black and on white, the difference is how much of it can be seen through. */
function cut(pose: string, coat: string): string {
  const { play } = window as unknown as { play: any };
  const { stage, kitten, mind } = play;
  const { renderer, scene } = stage;
  renderer.setAnimationLoop(null);
  const step = (seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      mind.update(1 / 60, { touch: null, stroke: 0, toy: null });
      play.look.set(mind.pos.x + (pose === 'leap' ? 4 : 0), mind.pos.y + 0.5, 6);
      kitten.update(1 / 60, mind, { look: play.look, touch: null });
    }
  };
  kitten.dye(coat);
  kitten.dress('#4fa69b', false, false, null, null, false);
  // The soft spot under the paws belongs to the floor.
  kitten.shade.visible = false;
  mind.gift = mind.mouth = null;
  play.toybox.group.visible = false;
  mind.leave();
  mind.attend = { x: mind.base, z: 0.2 };
  mind.call({ x: mind.base, z: 0.2 });
  step(5);
  if (pose === 'leap') {
    mind.attend = null;
    mind.heading = Math.PI / 2;
    mind.vault(1.15, 0.46, 0.8);
    step(0.36);
  }
  for (const child of scene.children) if (!child.isLight && child !== kitten.group) child.visible = false;
  const { pos } = mind;
  const camera = stage.camera.clone();
  camera.aspect = 1;
  camera.fov = 22;
  camera.position.set(pos.x, pos.y + 0.75, pos.z + 4.4);
  camera.lookAt(pos.x, pos.y + 0.42, pos.z);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  renderer.setPixelRatio(1);
  renderer.setSize(560, 560);
  scene.background = null;
  const draw = (color: number) => {
    renderer.setClearColor(color, 1);
    renderer.render(scene, camera);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 560;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(renderer.domElement, 0, 0, 560, 560);
    return { canvas, ctx, image: ctx.getImageData(0, 0, 560, 560) };
  };
  const black = draw(0x000000);
  const white = draw(0xffffff);
  const { data } = black.image;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = Math.max(0, Math.min(1, 1 - (white.image.data[i + 1]! - data[i + 1]!) / 255));
    for (let c = 0; c < 3; c++) data[i + c] = alpha > 0 ? Math.min(255, data[i + c]! / alpha) : 0;
    data[i + 3] = alpha * 255;
  }
  black.ctx.putImageData(black.image, 0, 0);
  return black.canvas.toDataURL('image/png');
}
