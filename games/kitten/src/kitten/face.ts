import { type MeshStandardMaterial, Vector2 } from 'three';

/** What the face shows. The eyes, eyelids, mouth and cheeks are drawn by the fur material, so they bend with the head. */
export interface Face {
  /** Eyelids, 0 closed, 1 open: left and right side of the screen. */
  open: Vector2;
  gaze: Vector2;
  /** 0 = closed lids curve down like in sleep, 1 = curve up like in a smile. */
  happy: { value: number };
  pupil: { value: number };
  mouth: { value: number };
  blush: { value: number };
}

const HEADER = /* glsl */ `
varying vec3 vRest;
uniform vec2 uOpen;
uniform vec2 uGaze;
uniform float uHappy;
uniform float uPupil;
uniform float uMouth;
uniform float uBlush;

float cover(float d) { return clamp(0.5 + d / max(fwidth(d), 1e-4), 0.0, 1.0); }
float disc(vec2 p, vec2 c, vec2 r) { return cover(1.0 - length((p - c) / r)); }

// Eye in its own space: the painted rim is the unit circle. Returns colour and coverage; light is added as glow.
vec4 drawEye(vec2 p, float open, out float light) {
  const float rim = 0.1;
  light = 0.0;
  if (abs(p.x) > 1.12 || abs(p.y) > 1.12) return vec4(0.0);
  float arc = mix(-0.34 + 0.42 * p.x * p.x, 0.22 - 0.62 * p.x * p.x, uHappy);
  float taper = 0.11 * sqrt(max(0.0, 1.0 - p.x * p.x));
  float outer = sqrt(max(0.0, 1.0 - p.x * p.x));
  float ix = p.x / (1.0 - rim);
  float inner = (1.0 - rim) * sqrt(max(0.0, 1.0 - ix * ix));
  float shape = min(mix(arc + taper, outer, open) - p.y, p.y - mix(arc - taper, -outer, open));
  float hole = min(mix(arc - 0.02, inner - 0.05, open) - p.y, p.y - mix(arc + 0.02, -inner, open));
  float cut = cover(1.0 - abs(p.x));
  float ball = cover(hole) * cover(1.0 - abs(ix)) * step(0.02, open);

  vec2 look = uGaze * vec2(0.24, 0.2);
  vec2 q = p - look;
  float r = length(q);
  vec3 iris = mix(vec3(0.36, 0.115, 0.03), vec3(0.06, 0.014, 0.008), smoothstep(-0.75, 0.45, q.y));
  iris = mix(iris, vec3(0.62, 0.24, 0.06), 0.65 * smoothstep(0.42, 0.75, r) * smoothstep(0.2, -0.7, q.y));
  iris *= 1.0 - 0.75 * smoothstep(0.78, 1.0, r);
  vec3 color = mix(iris, vec3(0.006, 0.003, 0.004), disc(q, vec2(0.0), vec2(0.56 * uPupil)));
  // Shadow of the upper lid.
  color *= 0.55 + 0.45 * smoothstep(0.0, 0.4, mix(arc, inner, open) - p.y);
  vec2 s = p - look * 0.45;
  light = disc(s, vec2(-0.26, 0.36), vec2(0.23, 0.27)) + 0.8 * disc(s, vec2(0.34, -0.36), vec2(0.12)) + 0.5 * disc(s, vec2(0.1, 0.56), vec2(0.09));
  light *= ball;
  return vec4(mix(vec3(0.02, 0.006, 0.005), color, ball), cover(shape) * cut);
}
`;

const COLOR = /* glsl */ `
float eyeLight = 0.0;
float eyeMask = 0.0;
if (vRest.z > 0.2) {
  float side = step(0.0, vRest.x);
  float light;
  vec4 eye = drawEye((vRest.xy - vec2(mix(-0.166, 0.166, side), 0.114)) / vec2(0.08, 0.077), mix(uOpen.x, uOpen.y, side), light);
  vec2 cheek = (vec2(abs(vRest.x), vRest.y) - vec2(0.215, 0.012)) / vec2(0.062, 0.05);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.22, 0.24), uBlush * 0.55 * exp(-dot(cheek, cheek)));
  vec2 m = (vRest.xy - vec2(0.0, 0.014 - 0.03 * uMouth)) / vec2(0.02 + 0.016 * uMouth, 0.001 + 0.034 * uMouth);
  float mouth = cover(1.0 - length(m)) * step(0.04, uMouth) * step(vRest.y, 0.032);
  vec3 throat = mix(vec3(0.2, 0.02, 0.025), vec3(0.9, 0.22, 0.24), disc(m, vec2(0.0, -0.75), vec2(0.8, 0.7)));
  diffuseColor.rgb = mix(diffuseColor.rgb, throat, mouth);
  diffuseColor.rgb = mix(diffuseColor.rgb, eye.rgb, eye.a);
  eyeLight = light;
  eyeMask = eye.a;
}
`;

const GLOW = /* glsl */ `
// Soft light caught by the fur along the outline.
float edge = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
totalEmissiveRadiance += diffuseColor.rgb * pow(edge, 3.0) * 0.45 * (1.0 - eyeMask) + vec3(eyeLight * 0.95);
`;

export function addFace(material: MeshStandardMaterial): Face {
  const face: Face = {
    open: new Vector2(1, 1), gaze: new Vector2(), happy: { value: 0 }, pupil: { value: 1 }, mouth: { value: 0 }, blush: { value: 0 },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uOpen: { value: face.open }, uGaze: { value: face.gaze }, uHappy: face.happy, uPupil: face.pupil, uMouth: face.mouth, uBlush: face.blush,
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEADER}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${COLOR}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 1.0, eyeMask);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${GLOW}`);
  };
  return face;
}
