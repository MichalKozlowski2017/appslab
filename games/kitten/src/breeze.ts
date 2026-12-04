import type { Material, Object3D } from 'three';

/** Shared by everything that moves in the air. */
const clock = { value: 0 };

export const breathe = (dt: number): void => {
  clock.value += dt;
};

/** How far a point moves, from its own `position`: cloth held by a tie, leaves above the pot or below it. */
const BEND = {
  curtain: '(1.0 - smoothstep(-0.95, -0.34, position.y)) * 0.032 + (1.0 - smoothstep(0.4, 0.95, position.y)) * smoothstep(-0.28, 0.2, position.y) * 0.012',
  plant: 'pow(max(0.0, position.y - 0.3), 1.5) * 0.05',
  vine: 'max(0.0, 0.05 - position.y) * 0.07',
};

export function sway(material: Material, kind: keyof typeof BEND): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uAir = clock;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uAir;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float bend = ${BEND[kind]};
      float gust = 0.65 + 0.35 * sin(uAir * 0.37);
      transformed.x += bend * gust * sin(uAir * 1.25 + position.x * 2.3);
      // Only away from the wall: behind the cloth is the frame of the window.
      transformed.z += bend * gust * (0.6 + 0.6 * sin(uAir * 0.95 + position.x * 5.0));`);
  };
  material.customProgramCacheKey = () => `air-${kind}`;
}

export function swayAll(model: Object3D, kind: keyof typeof BEND): void {
  const seen = new Set<Material>();
  model.traverse((o) => {
    const { material } = o as Object3D & { material?: Material };
    if (!material || seen.has(material)) return;
    seen.add(material);
    sway(material, kind);
  });
}
