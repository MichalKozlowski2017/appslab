import { angleDelta, clamp, damp, type Rng, Spring } from '@appslab/core';
import {
  Euler, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, type Ray, type SkinnedMesh, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Activity, Mind, Touch } from '../sim/mind.ts';
import { paintTexture } from '../textures.ts';
import { Body, type Hit, type Leg } from './body.ts';
import { addFace, type Face } from './face.ts';

/** How much of each pose the body takes, blended over time. */
const POSES = {
  sit: 0, loaf: 0, sleep: 0, crouch: 0, stretch: 0, air: 0, eat: 0, flop: 0,
};
type Pose = keyof typeof POSES;

const POSE_OF: Record<Activity, Partial<Record<Pose, number>>> = {
  sit: { sit: 1 }, walk: {}, loaf: { loaf: 1 }, sleep: { loaf: 1, sleep: 1 }, stretch: { stretch: 1 },
  enjoy: { sit: 1 }, eat: { eat: 1 }, lick: { sit: 1 },
  stalk: { crouch: 0.6 }, wiggle: { crouch: 1 }, leap: { air: 1 }, catch: { crouch: 0.8 },
  offer: { sit: 1 }, grab: { eat: 0.9 }, push: { sit: 1 }, knead: { sit: 0.7 },
};

export interface Attention {
  /** World point the kitten looks at. */
  look: Vector3;
  /** Finger on the fur, if any. */
  touch: { kind: Touch; point: Vector3 } | null;
}

/** The kitten on screen: turns what the mind wants into a moving body and face. */
export class Kitten {
  readonly group = new Group();
  readonly body: Body;
  readonly face: Face;
  /** Where a carried thing hangs, and where a hat sits. */
  readonly mouth = new Object3D();
  readonly crown = new Object3D();
  private readonly rig = new Group();
  private readonly bell: Mesh;
  private readonly shade = contactShadow();
  private readonly rng: Rng;
  private readonly pose = { ...POSES };
  private readonly yaw = new Spring(0, 70, 13);
  private readonly pitch = new Spring(0, 70, 13);
  private readonly roll = new Spring(0, 60, 9);
  private readonly squash = new Spring(0, 260, 13);
  private readonly earL = new Spring(0, 240, 11);
  private readonly earR = new Spring(0, 240, 11);
  private readonly bellSwing = new Spring(0, 130, 4);
  private readonly tail = [1, 2, 3, 4, 5].map((i) => new Spring(0, 120 - i * 14, 11 - i));
  private time = 0;
  private gait = 0;
  private blinkIn = 2;
  private blink = 0;
  private glanceIn = 1;
  private readonly glance = { x: 0, y: 0 };
  private earIn = 3;
  private chew = 0;
  private wince = 0;
  private cry = 0;
  private lastHeading = 0;

  static async load(url: string, rng: Rng): Promise<Kitten> {
    const gltf = await new GLTFLoader().loadAsync(url);
    return new Kitten(gltf.scene, rng);
  }

  private constructor(model: Group, rng: Rng) {
    this.rng = rng;
    this.body = new Body(model);
    let fur: MeshStandardMaterial | null = null;
    model.traverse((o) => {
      const mesh = o as SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      fur = mesh.material as MeshStandardMaterial;
    });
    if (!fur) throw new Error('The kitten model has no skinned mesh');
    this.face = addFace(fur);
    this.bell = this.addCollar();
    // The muzzle and the top of the skull, measured from the neck.
    this.mouth.position.set(0, 0.105, 0.275);
    this.crown.position.set(0, 0.53, 0.02);
    this.body.bones.head.add(this.mouth, this.crown);
    model.position.y = 0.5;
    this.rig.add(model);
    this.group.add(this.rig, this.shade);
  }

  hit(ray: Ray): Hit | null {
    return this.body.touch(ray);
  }

  /** One-off reactions to what happened. */
  munch(): void {
    this.chew = 1;
  }

  boop(): void {
    this.wince = 1;
    this.squash.kick(-1.4);
    this.earL.kick(5);
    this.earR.kick(5);
  }

  meow(): void {
    this.cry = 1;
  }

  bounce(strength: number): void {
    this.squash.kick(-strength);
    this.bellSwing.kick(strength * 4);
  }

  update(dt: number, mind: Mind, attention: Attention): void {
    this.time += dt;
    const goal: Partial<Record<Pose, number>> = mind.flopped ? { flop: 1 } : POSE_OF[mind.activity];
    for (const key of Object.keys(this.pose) as Pose[]) {
      const rate = key === 'air' || key === 'crouch' ? 16 : key === 'sleep' ? 2 : 7;
      this.pose[key] = damp(this.pose[key], goal[key] ?? 0, rate * (0.7 + mind.wild * 0.6), dt);
    }
    this.group.position.set(mind.pos.x, mind.pos.y, mind.pos.z);
    this.group.rotation.y = mind.heading;
    this.group.updateMatrixWorld();
    this.poseBody(dt, mind, attention);
    this.poseHead(dt, mind, attention);
    this.poseTail(dt, mind);
    this.poseFace(dt, mind, attention);
    this.lastHeading = mind.heading;
  }

  private poseBody(dt: number, mind: Mind, { touch }: Attention): void {
    const { sit, loaf, sleep, crouch, stretch, air, eat, flop } = this.pose;
    const { hips, chest, head } = this.body.bones;
    const t = this.time;
    const walking = clamp(mind.speed / 0.35, 0, 1) * (1 - air);
    this.gait += dt * (4 + mind.speed * 11);
    const step = this.gait;
    const wiggle = mind.activity === 'wiggle' ? Math.sin(t * 24) * clamp(mind.time * 3, 0, 1) : 0;
    const breath = Math.sin(t * (sleep > 0.5 ? 1.7 : 2.6));
    const rising = mind.activity === 'leap' ? clamp(1 - mind.time / 0.25, -1, 1) : 0;
    const purr = mind.activity === 'enjoy' ? mind.bliss * Math.sin(t * 150) * 0.0022 : 0;
    const bow = stretch * Math.sin(clamp(mind.time / 1.8, 0, 1) * Math.PI);

    hips.position.copy(this.body.rest.hips);
    hips.position.x += wiggle * 0.028 + purr;
    hips.position.y += -0.085 * sit - 0.085 * loaf - 0.035 * crouch + Math.abs(Math.sin(step)) * 0.016 * walking + breath * 0.0025 + 0.01 * bow;
    hips.rotation.set(-0.42 * sit + 0.16 * crouch + 0.34 * bow + 0.14 * eat - 0.55 * air * rising, wiggle * 0.1, Math.sin(step) * 0.035 * walking + wiggle * 0.09);
    chest.position.copy(this.body.rest.chest);
    chest.rotation.set(0.06 * loaf + 0.08 * sit + 0.06 * eat, wiggle * -0.12, -hips.rotation.z * 1.4);
    chest.position.y += breath * 0.003;

    // Leaning into the hand.
    let lean = 0;
    if (touch && mind.activity === 'enjoy') lean = clamp(this.group.worldToLocal(reused.copy(touch.point)).x * 0.5, -0.16, 0.16);
    chest.rotation.z += lean * -0.7;

    head.position.copy(this.body.rest.head);
    head.position.y += breath * 0.004 - 0.02 - 0.02 * sleep - Math.abs(Math.cos(step)) * 0.01 * walking;
    head.position.z += 0.03 * eat + 0.02 * crouch;

    // On its side the thin body sinks to the floor next to the big head.
    const sink = 0.15 * flop;
    hips.position.x += sink;
    head.position.x += -sink * 0.75;

    const paw = (leg: Leg, x: number, y: number, z: number, pitch = 0) => {
      const phase = leg === 'FL' || leg === 'BR' ? step : step + Math.PI;
      const rest = this.body.restPaw[leg];
      const side = rest.x > 0 ? 1 : -1;
      const lift = Math.max(0, Math.sin(phase)) * walking;
      const kick = flop * Math.sin(t * 3 + (leg === 'FL' ? 0 : leg === 'FR' ? 1.4 : leg === 'BL' ? 2.6 : 4)) * 0.03;
      this.body.paws[leg].set(rest.x + side * x + sink, rest.y + y + lift * 0.055, rest.z + z + (leg[0] === 'F' ? 0.1 : 0.02) * flop + kick - Math.cos(phase) * 0.065 * walking);
      this.body.pawPitch[leg] = pitch - lift * 0.5;
    };
    const tuck = loaf * 0.05;
    const front = 0.09 * bow - 0.03 * sit + (0.13 + 0.05 * rising) * air;
    const bat = touch?.kind === 'belly' && mind.activity === 'enjoy' ? Math.max(0, Math.sin(t * 9)) : 0;
    const grab = mind.activity === 'catch' ? 1 : 0;
    const knead = mind.activity === 'knead' ? Math.sin(t * 4.2) : 0;
    const shove = mind.shove;
    paw('FL', -tuck - 0.03 * grab, (0.05 + 0.03 * rising) * air + bat * 0.16 + grab * 0.05 + Math.max(0, knead) * 0.06 + shove * 0.1, front - tuck + bat * 0.08 + grab * 0.1 + shove * 0.17, -0.5 * air - 0.6 * (bat + shove));
    paw('FR', -tuck - 0.03 * grab, (0.05 + 0.03 * rising) * air + grab * 0.05 + Math.max(0, -knead) * 0.06, front - tuck + grab * 0.1, -0.5 * air);
    const back = 0.13 * sit + 0.04 * loaf - 0.14 * air;
    paw('BL', 0.035 * sit, 0.02 * air, back, 0.7 * air);
    paw('BR', 0.035 * sit, 0.02 * air, back, 0.7 * air);
    this.body.plantPaws();

    const s = this.squash.update(dt);
    this.rig.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
    this.rig.rotation.set(0, flop * -0.5, flop * -1.25, 'YXZ');
    this.rig.position.set(-0.26 * flop, 0.33 * flop + 0.12 * Math.sin(flop * Math.PI), 0);
    const lift = mind.pos.y - mind.ground;
    this.shade.position.set(0, 0.033 - lift, 0.06);
    this.shade.scale.setScalar(1 + Math.max(0, lift) * 0.5);
    this.shade.material.opacity = 0.5 / (1 + Math.max(0, lift) * 4);
    this.bellSwing.target = Math.sin(step) * 0.35 * walking;
    this.bell.rotation.z = this.bellSwing.update(dt);
  }

  private poseHead(dt: number, mind: Mind, { look, touch }: Attention): void {
    const { sleep, eat, stretch, crouch, loaf } = this.pose;
    const t = this.time;
    this.glanceIn -= dt;
    if (this.glanceIn < 0) {
      this.glanceIn = this.rng.range(0.8, 3.2);
      const wander = mind.activity === 'sit' || mind.activity === 'loaf' ? 1 : 0.25;
      this.glance.x = this.rng.range(-0.5, 0.5) * wander * (this.rng.next() < 0.45 ? 1 : 0);
      this.glance.y = this.rng.range(-0.12, 0.2) * wander;
    }
    const local = this.group.worldToLocal(reused.copy(look));
    local.y -= 0.6;
    local.z -= 0.2;
    const yaw = Math.atan2(local.x, Math.max(0.15, local.z)) + this.glance.x;
    const pitch = -Math.atan2(local.y, Math.max(0.35, Math.hypot(local.x, local.z))) - this.glance.y;
    let wantYaw = clamp(yaw, -0.85, 0.85) * (1 - 0.9 * sleep);
    let wantPitch = clamp(pitch, -0.5, 0.45) * (1 - sleep);
    let wantRoll = Math.sin(t * 0.6) * 0.03;

    if (touch && mind.activity === 'enjoy') {
      // The head rubs against the finger: it tilts and turns so that the touched place meets the hand.
      const at = this.group.worldToLocal(reused.copy(touch.point));
      const side = clamp(at.x / 0.36, -1, 1);
      wantYaw = touch.kind === 'tail' ? side * 0.8 : side * -0.16;
      wantRoll = side * (touch.kind === 'cheek' ? -0.34 : -0.2);
      wantPitch = touch.kind === 'chin' ? -0.36 : touch.kind === 'head' ? -0.12 : 0.04;
      wantRoll += Math.sin(t * 2.2) * 0.05 * mind.bliss;
    }
    if (mind.activity === 'lick') wantRoll += Math.sin(mind.time * 6) * 0.06;
    wantRoll += this.pose.flop * 0.3;
    this.yaw.target = wantYaw;
    this.pitch.target = wantPitch + 0.12 * sleep + 0.34 * eat + this.chew * 0.1 - 0.25 * stretch * Math.sin(clamp(mind.time / 1.8, 0, 1) * Math.PI) + 0.06 * crouch + 0.03 * loaf;
    this.roll.target = wantRoll + sleep * 0.16;
    const y = this.yaw.update(dt);
    const p = this.pitch.update(dt);
    const r = this.roll.update(dt);
    this.body.aimHead(aim.setFromEuler(angles.set(p, y, r, 'YXZ')));

    // The eyes run ahead of the head and settle back when it arrives.
    const gaze = this.face.gaze;
    gaze.x = damp(gaze.x, clamp((this.yaw.target - y) * 1.9 + (yaw - wantYaw) * 0.6, -1, 1), 18, dt);
    gaze.y = damp(gaze.y, clamp((p - this.pitch.target) * 1.6 - (pitch - clamp(pitch, -0.5, 0.45)) - 0.3 * eat, -1, 1), 18, dt);
  }

  private poseTail(dt: number, mind: Mind): void {
    const { sleep, loaf, crouch, air, sit } = this.pose;
    const t = this.time;
    const annoyed = mind.activity === 'enjoy' && mind.bliss === 0 ? 1 : 0;
    const excited = mind.activity === 'wiggle' || mind.activity === 'stalk' ? 1 : 0;
    const spin = clamp(angleDelta(this.lastHeading, mind.heading) / Math.max(dt, 1e-3), -5, 5);
    const pace = 0.9 + mind.wild * 1.6 + excited * 4 + annoyed * 6 + mind.speed * 3;
    const size = (0.08 + mind.wild * 0.1 + excited * 0.07 + annoyed * 0.14) * (1 - sleep * 0.85);
    this.tail.forEach((spring, i) => {
      spring.target = Math.sin(t * pace - i * 0.75) * size * (0.6 + i * 0.22) + spin * 0.05;
      const sway = spring.update(dt);
      const bone = this.body.bones[`tail${(i + 1) as 1 | 2 | 3 | 4 | 5}`];
      const curl = [0.35, 0.1, 0, 0.12, 0.2][i]! * (mind.bliss + 0.25 * (1 - sleep));
      const low = [0.1, -0.12, -0.5, -0.45, -0.2][i]! * Math.max(loaf, crouch * 0.7, air * 0.6);
      bone.rotation.set(curl * (1 - loaf) + low + sit * (i === 0 ? 0.42 : 0), sway * 0.8 + sleep * 0.42, sway * 0.7);
    });

    this.earIn -= dt;
    if (this.earIn < 0) {
      this.earIn = this.rng.range(1.6, 6);
      (this.rng.next() < 0.5 ? this.earL : this.earR).kick(this.rng.range(3, 6));
    }
    const flat = (mind.activity === 'enjoy' ? 0.28 + mind.bliss * 0.3 : 0) + annoyed * 0.3 + air * 0.35 + sleep * 0.1;
    this.earL.target = this.earR.target = flat - excited * 0.08;
    const { earL, earR } = this.body.bones;
    earL.rotation.set(-flat * 0.3, 0, -this.earL.update(dt));
    earR.rotation.set(-flat * 0.3, 0, this.earR.update(dt));
  }

  private poseFace(dt: number, mind: Mind, { touch }: Attention): void {
    const hunting = mind.activity === 'stalk' || mind.activity === 'wiggle' || mind.activity === 'leap';
    this.blinkIn -= dt;
    if (hunting) this.blinkIn = Math.max(this.blinkIn, 0.3);
    if (this.blinkIn < 0) {
      this.blink = 1;
      this.blinkIn = this.rng.next() < 0.2 ? 0.25 : this.rng.range(1.8, 5);
    }
    this.blink = Math.max(0, this.blink - dt / 0.17);
    this.chew = Math.max(0, this.chew - dt / 0.26);
    this.wince = Math.max(0, this.wince - dt / 0.7);
    this.cry = Math.max(0, this.cry - dt / 0.5);

    const enjoying = mind.activity === 'enjoy' && touch !== null;
    const content = enjoying ? clamp(mind.bliss * 5 - 1.2, 0, 1) : mind.activity === 'lick' || mind.activity === 'catch' || mind.activity === 'eat' || mind.activity === 'knead' ? 1 : 0;
    const yawn = this.pose.stretch * Math.sin(clamp((mind.time - 0.3) / 1.2, 0, 1) * Math.PI);
    const drowsy = this.pose.loaf * 0.15;
    const open = mind.asleep ? 0 : clamp(1 - content - this.wince * 1.6 - drowsy - yawn, 0, 1);
    const lid = damp(this.lid, open, mind.asleep ? 3 : 14, dt);
    this.lid = lid;
    const blink = 1 - Math.sin(this.blink * Math.PI);
    // Below the halfway point lids look best either closed or clearly open.
    const shown = lid < 0.07 ? 0 : lid;
    this.face.open.set(shown * blink, shown * blink);
    const smiling = content > 0.1 || this.wince > 0.1 || yawn > 0.1;
    // The smile outlasts the closed eyes: lids that open from a frown look annoyed.
    this.face.happy.value = damp(this.face.happy.value, smiling ? 1 : 0, smiling ? 20 : 3, dt);
    this.face.pupil.value = damp(this.face.pupil.value, hunting || mind.naughty ? 1.4 : 1, 8, dt);
    const tongue = mind.activity === 'lick' ? Math.max(0, Math.sin(mind.time * 9)) * 0.45 : 0;
    const mouth = Math.max(Math.sin(this.chew * Math.PI) * 0.6, yawn * 1.5, Math.sin(this.cry * Math.PI) * 0.9, tongue);
    this.face.mouth.value = damp(this.face.mouth.value, mouth, 30, dt);
    this.face.blush.value = damp(this.face.blush.value, Math.max(content, mind.bliss), 4, dt);
  }

  private lid = 1;

  private addCollar(): Mesh {
    const band = new Mesh(new TorusGeometry(0.142, 0.021, 14, 56), new MeshStandardMaterial({ color: '#4fa69b', roughness: 0.45 }));
    const gold = new MeshStandardMaterial({ color: '#ffc547', roughness: 0.28, metalness: 0.35 });
    const bell = new Mesh(new SphereGeometry(0.034, 24, 18), gold);
    bell.geometry.translate(0, -0.03, 0);
    const slot = new Mesh(new SphereGeometry(0.012, 12, 10), new MeshStandardMaterial({ color: '#7c4a14' }));
    slot.position.set(0, -0.04, 0.026);
    bell.add(slot);
    // The chest bone rests at (0, -0.24, 0.10) in model space.
    band.position.set(0, 0.108, 0.082);
    band.rotation.x = Math.PI / 2 + 0.1;
    bell.position.set(0, 0.098, 0.235);
    for (const part of [band, bell]) part.castShadow = part.receiveShadow = true;
    this.body.bones.chest.add(band, bell);
    return bell;
  }
}

/** Soft dark spot under the body: grounds the kitten better than the sun's shadow alone. */
function contactShadow(): Mesh<PlaneGeometry, MeshBasicMaterial> {
  const map = paintTexture(64, (ctx) => {
    const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, 'rgb(120 55 30 / 1)');
    fade.addColorStop(0.45, 'rgb(120 55 30 / 0.65)');
    fade.addColorStop(1, 'rgb(120 55 30 / 0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 64, 64);
  });
  const mesh = new Mesh(new PlaneGeometry(0.62, 0.86), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = 0.06;
  return mesh;
}

const reused = new Vector3();
const aim = new Quaternion();
const angles = new Euler();
