import type { Stage } from './stage.ts';

/**
 * Frame rate read-out for test builds (`?diag` in the browser, VITE_DIAG=1 on a phone). It also goes to the
 * console, which `xcrun devicectl device process launch --console` shows on the Mac.
 */
export function showDiagnostics(stage: Stage): void {
  const label = document.createElement('div');
  label.className = 'diag';
  document.body.append(label);
  let last = performance.now();
  let since = last;
  let frames = 0;
  let worst = 0;
  const sample = (now: number) => {
    frames++;
    worst = Math.max(worst, now - last);
    last = now;
    if (now - since >= 2000) {
      const { render, memory } = stage.renderer.info;
      const fps = ((frames * 1000) / (now - since)).toFixed(0);
      const text = `${fps} fps · worst ${worst.toFixed(0)} ms · ${render.calls} calls · ${(render.triangles / 1000).toFixed(0)}k tris · ${memory.textures} tex`;
      label.textContent = text;
      console.log(`[diag] ${text}`);
      since = now;
      frames = worst = 0;
    }
    requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
}
