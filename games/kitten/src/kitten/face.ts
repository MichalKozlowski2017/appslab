import { Color, type MeshStandardMaterial, Vector2 } from 'three';
import { type CoatId, COATS } from './coats.ts';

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
  /** Upper lids: 1 sad, -1 angry. */
  sad: { value: number };
  /** A tear on its way down the cheek, 0..1. */
  tear: { value: number };
  /** Another coat than ginger. */
  dye: { on: { value: number }; colors: [Color, Color, Color, Color] };
}

const GINGER_EYES = '#a25f30';

/** What care and illness do to the fur, each 0..1 except `fat`. */
export interface Coat {
  /** -1 skinny, 1 fat. */
  fat: { value: number };
  dirt: { value: number };
  wet: { value: number };
  /** Bald itchy patches. */
  bald: { value: number };
  /** Green around the nose. */
  queasy: { value: number };
  /** A red nose with a drop under it. */
  runny: { value: number };
  /** Brown smudges in the ears. */
  waxy: { value: number };
  /** Red around the eyes. */
  bleary: { value: number };
  /** One thick cheek. */
  swollen: { value: number };
  foam: { value: number };
}

const HEADER = /* glsl */ `
varying vec3 vRest;
uniform vec2 uOpen;
uniform vec2 uGaze;
uniform float uHappy;
uniform float uPupil;
uniform float uMouth;
uniform float uBlush;
uniform float uSad;
uniform float uTear;
uniform float uDirt;
uniform float uWet;
uniform float uBald;
uniform float uQueasy;
uniform float uRunny;
uniform float uWaxy;
uniform float uBleary;
uniform float uSwollen;
uniform float uFoam;
uniform float uDyed;
uniform vec3 uCream;
uniform vec3 uBack;
uniform vec3 uStripe;
uniform vec3 uEye;

// smoothstep() that may also go down: GLSL promises nothing then.
float ramp(float from, float to, float x) {
  float t = clamp((x - from) / (to - from), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

float cover(float d) { return clamp(0.5 + d / max(fwidth(d), 1e-4), 0.0, 1.0); }
float disc(vec2 p, vec2 c, vec2 r) { return cover(1.0 - length((p - c) / r)); }

// Eye in its own space: the painted rim is the unit circle. Returns colour and coverage; light is added as glow.
vec4 drawEye(vec2 p, float open, float dir, out float light) {
  const float rim = 0.1;
  light = 0.0;
  if (abs(p.x) > 1.12 || abs(p.y) > 1.12) return vec4(0.0);
  float arc = mix(-0.34 + 0.42 * p.x * p.x, 0.22 - 0.62 * p.x * p.x, uHappy);
  float taper = 0.11 * sqrt(max(0.0, 1.0 - p.x * p.x));
  float outer = sqrt(max(0.0, 1.0 - p.x * p.x));
  float ix = p.x / (1.0 - rim);
  float inner = (1.0 - rim) * sqrt(max(0.0, 1.0 - ix * ix));
  // Lids that slant outwards are sad, inwards angry.
  float slant = 1.12 - abs(uSad) * 0.42 - uSad * 0.6 * p.x * dir;
  float shape = min(min(mix(arc + taper, outer, open), mix(9.0, slant + 0.1, open)) - p.y, p.y - mix(arc - taper, -outer, open));
  float hole = min(min(mix(arc - 0.02, inner - 0.05, open), mix(9.0, slant, open)) - p.y, p.y - mix(arc + 0.02, -inner, open));
  float cut = cover(1.0 - abs(p.x));
  float ball = cover(hole) * cover(1.0 - abs(ix)) * step(0.02, open);

  vec2 look = uGaze * vec2(0.24, 0.2);
  vec2 q = p - look;
  float r = length(q);
  vec3 iris = mix(uEye, uEye * 0.17, ramp(-0.75, 0.45, q.y));
  iris = mix(iris, uEye * 1.85, 0.65 * ramp(0.42, 0.75, r) * ramp(0.2, -0.7, q.y));
  iris *= 1.0 - 0.75 * ramp(0.78, 1.0, r);
  vec3 color = mix(iris, vec3(0.006, 0.003, 0.004), disc(q, vec2(0.0), vec2(0.56 * uPupil)));
  // Shadow of the upper lid.
  color *= 0.55 + 0.45 * ramp(0.0, 0.4, mix(arc, inner, open) - p.y);
  vec2 s = p - look * 0.45;
  light = disc(s, vec2(-0.26, 0.36), vec2(0.23, 0.27)) + 0.8 * disc(s, vec2(0.34, -0.36), vec2(0.12)) + 0.5 * disc(s, vec2(0.1, 0.56), vec2(0.09));
  // Next to the early return the derivatives are rubbish, so nothing is drawn there.
  float sure = step(max(abs(p.x), abs(p.y)), 1.06);
  light *= ball * sure;
  return vec4(mix(vec3(0.02, 0.006, 0.005), color, ball), cover(shape) * cut * sure);
}
`;

const COLOR = /* glsl */ `
float eyeLight = 0.0;
float eyeMask = 0.0;
// The back of the head, painted anew: its stripes come down from the forehead and fade out.
vec3 skull = (vRest - vec3(0.0, 0.145, 0.19)) / vec3(0.39, 0.29, 0.28);
float nape = ramp(0.16, -0.1, skull.z) * ramp(1.16, 1.06, length(skull)) * ramp(-0.14, -0.09, vRest.y);
if (nape > 0.0) {
  float across = abs(skull.x);
  float width = 0.02 + 0.075 * ramp(-0.45, 0.6, skull.y);
  float stripes = ramp(width, width - 0.035, across) * ramp(-0.42, -0.3, skull.y);
  float second = 0.25 + 0.06 * (1.0 - skull.y);
  stripes = max(stripes, ramp(0.055, 0.02, abs(across - second)) * ramp(0.02, 0.22, skull.y));
  float third = skull.y + 0.12 + 0.35 * (across - 0.8) * (across - 0.8);
  stripes = max(stripes, ramp(0.065, 0.025, abs(third)) * ramp(0.48, 0.66, across));
  stripes = max(stripes, ramp(0.06, 0.02, abs(third + 0.28)) * ramp(0.42, 0.6, across));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.69, 0.3, 0.105), vec3(0.44, 0.135, 0.02), stripes), nape);
}
// Another coat: every shade of ginger has its counterpart, pink skin stays.
if (uDyed > 0.5) {
  vec3 c = diffuseColor.rgb;
  float top = max(c.r, 1e-3);
  float rich = (c.r - c.b) / top;
  float back = ramp(0.56, 0.8, rich);
  float stripe = back * ramp(0.62, 0.38, c.r);
  vec3 dyed = mix(uCream * clamp(c.r / 0.86, 0.6, 1.1), mix(uBack * clamp(c.r / 0.7, 0.8, 1.15), uStripe, stripe), back);
  diffuseColor.rgb = mix(c, dyed, ramp(0.02, 0.12, (c.g - c.b) / top));
}
float spots = noise(vRest * 11.0) * 0.7 + noise(vRest * 27.0) * 0.3;
// Dust all over and soft smudges, mostly on the legs, the belly and the chin.
float low = ramp(0.1, -0.45, vRest.y) * 0.16;
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.74, 0.68, 0.64), uDirt * 0.6);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.19, 0.12), uDirt * 0.5 * ramp(0.5, 0.86, spots + low));
float sore = max(1.0 - length((vRest - vec3(0.2, 0.29, 0.24)) / vec3(0.115, 0.085, 0.2)), 1.0 - length((vRest - vec3(-0.1, -0.27, 0.27)) / vec3(0.08, 0.075, 0.14)));
diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.85, 0.2, 0.17), vec3(1.0, 0.62, 0.55), ramp(0.1, 0.4, sore)), uBald * ramp(0.0, 0.12, sore + (spots - 0.5) * 0.5));
float auricle = 1.0 - length((vec3(abs(vRest.x), vRest.yz) - vec3(0.27, 0.36, 0.25)) / vec3(0.085, 0.12, 0.1));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.3, 0.26), uWaxy * 0.5 * ramp(0.0, 0.5, auricle));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.1, 0.035), uWaxy * ramp(0.0, 0.14, auricle) * ramp(0.5, 0.62, spots + auricle * 0.12));
vec2 snout = (vRest.xy - vec2(0.0, 0.02)) / vec2(0.2, 0.11);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.62, 0.25), uQueasy * 0.6 * step(0.1, vRest.z) * exp(-dot(snout, snout)));
diffuseColor.rgb *= 1.0 - 0.42 * uWet;
float bubbles = ramp(0.62 - uFoam * 0.3, 0.68 - uFoam * 0.3, noise(vRest * 9.0) * 0.6 + noise(vRest * 22.0) * 0.4) * step(0.02, uFoam);
vec2 mask = (vRest.xy - vec2(0.0, 0.08)) / vec2(0.31, 0.16);
bubbles *= max(ramp(0.85, 1.15, length(mask) + (spots - 0.5) * 0.5), step(vRest.z, 0.12));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.94, 1.0) * (0.88 + 0.24 * noise(vRest * 34.0)), bubbles);
if (vRest.z > 0.2) {
  float side = step(0.0, vRest.x);
  float light;
  vec4 eye = drawEye((vRest.xy - vec2(mix(-0.166, 0.166, side), 0.114)) / vec2(0.08, 0.077), mix(uOpen.x, uOpen.y, side), mix(-1.0, 1.0, side), light);
  vec2 cheek = (vec2(abs(vRest.x), vRest.y) - vec2(0.215, 0.012)) / vec2(0.062, 0.05);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.22, 0.24), uBlush * 0.55 * exp(-dot(cheek, cheek)));
  // The closed mouth: two small arcs under the nose, corners down when it is sad or cross.
  vec2 lip = vec2(abs(vRest.x), vRest.y - 0.02);
  float part = clamp(lip.x / 0.04, 0.0, 1.0);
  float down = clamp(abs(uSad), 0.0, 1.0);
  float curve = mix(-0.0135 * sin(part * 2.75) + 0.002 * part, -0.016 * part * part - 0.004, down);
  float slope = mix(-0.93 * cos(part * 2.75), -0.8 * part, down);
  float line = max(
    min(0.0034 - abs(lip.y - curve) / sqrt(1.0 + slope * slope), 0.041 - lip.x),
    min(0.003 - lip.x, min(lip.y - curve, 0.014 - lip.y)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.05, 0.035), 0.85 * cover(line) * (1.0 - ramp(0.02, 0.08, uMouth)));
  vec2 m = (vRest.xy - vec2(0.0, 0.014 - 0.03 * uMouth)) / vec2(0.02 + 0.016 * uMouth, 0.001 + 0.034 * uMouth);
  float mouth = cover(1.0 - length(m)) * step(0.04, uMouth) * step(vRest.y, 0.032);
  vec3 throat = mix(vec3(0.2, 0.02, 0.025), vec3(0.9, 0.22, 0.24), disc(m, vec2(0.0, -0.75), vec2(0.8, 0.7)));
  diffuseColor.rgb = mix(diffuseColor.rgb, throat, mouth);
  float rim = length((vec2(abs(vRest.x), vRest.y) - vec2(0.166, 0.108)) / vec2(0.08, 0.077)) - 1.0;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.98, 0.2, 0.2), uBleary * 0.75 * exp(-rim * rim * 9.0));
  vec2 gum = (vRest.xy - vec2(0.2, -0.03)) / vec2(0.1, 0.085);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.24, 0.25), uSwollen * 0.9 * exp(-dot(gum, gum)));
  diffuseColor.rgb = mix(diffuseColor.rgb, eye.rgb, eye.a);
  vec2 nose = (vRest.xy - vec2(0.0, 0.043)) / vec2(0.044, 0.032);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.07, 0.08), uRunny * 0.8 * exp(-dot(nose, nose)));
  vec2 drip = vRest.xy - vec2(0.014, 0.018);
  float snot = cover(1.0 - length(drip / vec2(0.0085, drip.y > 0.0 ? 0.02 : 0.0105))) * step(0.3, uRunny);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.82, 1.0), snot * 0.9);
  vec2 drop = vec2(abs(vRest.x), vRest.y) - vec2(0.175, 0.035 - 0.12 * uTear);
  float tear = cover(1.0 - length(drop / vec2(0.013, drop.y > 0.0 ? 0.03 : 0.015))) * step(0.01, uTear) * (1.0 - ramp(0.75, 1.0, uTear));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.82, 1.0), tear * 0.85);
  eyeLight = light;
  eyeMask = eye.a;
}
`;

const GLOW = /* glsl */ `
// Soft light caught by the fur along the outline.
float edge = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
totalEmissiveRadiance += diffuseColor.rgb * pow(edge, 3.0) * 0.45 * (1.0 - eyeMask) + vec3(eyeLight * 0.95);
`;

const INFLATE = /* glsl */ `
// Fat sits on the belly and flanks and a little on the cheeks; legs, ears and tail keep their size.
vec3 belly = (position - vec3(0.0, -0.27, 0.05)) / vec3(0.3, 0.19, 0.34);
float soft = exp(-dot(belly, belly) * 1.1) * smoothstep(-0.5, -0.36, position.y) * smoothstep(-0.3, -0.16, position.z);
vec3 outward = normalize(vec3(position.x, (position.y + 0.25) * 0.75, (position.z - 0.02) * 0.45) + 1e-4);
transformed += outward * soft * uFat * (uFat > 0.0 ? 0.3 : 0.15);
vec3 jowl = (vec3(abs(position.x), position.yz) - vec3(0.26, -0.03, 0.22)) / vec3(0.16, 0.12, 0.2);
transformed += vec3(sign(position.x), -0.35 + 0.3 * step(0.0, uFat), 0.15) * exp(-dot(jowl, jowl)) * uFat * (uFat > 0.0 ? 0.05 : 0.085);
`;

const SWELL = /* glsl */ `
vec3 bump = (position - vec3(0.23, -0.03, 0.27)) / vec3(0.1, 0.095, 0.14);
transformed += vec3(0.75, -0.2, 0.55) * exp(-dot(bump, bump)) * uSwollen * 0.14;
`;

/** Clothes that lie on the body, drawn in its resting pose, grow with it. */
export function fitTo(material: MeshStandardMaterial, { fat }: Coat): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFat = fat;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFat;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${INFLATE}`);
  };
}

export function addFace(material: MeshStandardMaterial): Face & Coat {
  const face: Face & Coat = {
    open: new Vector2(1, 1), gaze: new Vector2(), happy: { value: 0 }, pupil: { value: 1 }, mouth: { value: 0 }, blush: { value: 0 },
    dye: { on: { value: 0 }, colors: [new Color(), new Color(), new Color(), new Color()] },
    sad: { value: 0 }, tear: { value: 0 }, fat: { value: 0 }, dirt: { value: 0 }, wet: { value: 0 }, bald: { value: 0 }, queasy: { value: 0 }, runny: { value: 0 }, waxy: { value: 0 }, bleary: { value: 0 }, swollen: { value: 0 }, foam: { value: 0 },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uOpen: { value: face.open }, uGaze: { value: face.gaze }, uHappy: face.happy, uPupil: face.pupil, uMouth: face.mouth, uBlush: face.blush,
      uSad: face.sad, uTear: face.tear, uFat: face.fat, uDirt: face.dirt, uWet: face.wet, uBald: face.bald, uQueasy: face.queasy, uRunny: face.runny, uWaxy: face.waxy, uBleary: face.bleary, uSwollen: face.swollen, uFoam: face.foam,
      uDyed: face.dye.on, uCream: { value: face.dye.colors[0] }, uBack: { value: face.dye.colors[1] }, uStripe: { value: face.dye.colors[2] }, uEye: { value: face.dye.colors[3] },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nuniform float uFat;\nuniform float uSwollen;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = position;\n${INFLATE}\n${SWELL}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEADER}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${COLOR}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.3, uWet * 0.8), 1.0, eyeMask);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${GLOW}`);
  };
  dye(face, 'ginger');
  return face;
}

export function dye({ dye: { on, colors } }: Face, id: CoatId): void {
  const coat = COATS[id];
  on.value = coat ? 1 : 0;
  for (const [i, color] of colors.entries()) color.set(coat?.[i] ?? GINGER_EYES);
}
