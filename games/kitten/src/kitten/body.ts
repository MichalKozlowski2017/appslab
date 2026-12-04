import { Matrix4, type Bone, type Object3D, Quaternion, Ray, Sphere, Vector3 } from 'three';
import type { Touch } from '../sim/mind.ts';

const LEGS = ['FL', 'FR', 'BL', 'BR'] as const;
export type Leg = (typeof LEGS)[number];
type BoneName =
  | 'hips' | 'chest' | 'head' | 'earL' | 'earR'
  | `leg${Leg}` | `paw${Leg}` | 'tail1' | 'tail2' | 'tail3' | 'tail4' | 'tail5';

/** Resting floor height in model space. */
export const FLOOR = -0.5;

interface Zone { touch: Touch; bone: BoneName; center: Vector3; radii: Vector3 }

const zone = (touch: Touch, bone: BoneName, center: [number, number, number], radii: [number, number, number]): Zone =>
  ({ touch, bone, center: new Vector3(...center), radii: new Vector3(...radii) });

/** Touch areas as ellipsoids in the resting pose: far cheaper than a raycast against a skinned mesh, and kinder to fingers. */
const ZONES: Zone[] = [
  zone('head', 'head', [0, 0.145, 0.19], [0.39, 0.29, 0.28]),
  zone('head', 'earL', [0.27, 0.36, 0.17], [0.11, 0.15, 0.09]),
  zone('head', 'earR', [-0.27, 0.36, 0.17], [0.11, 0.15, 0.09]),
  zone('back', 'hips', [0, -0.24, -0.04], [0.19, 0.16, 0.2]),
  zone('belly', 'chest', [0, -0.27, 0.21], [0.17, 0.15, 0.16]),
  zone('paw', 'legFL', [0.115, -0.42, 0.25], [0.085, 0.1, 0.1]),
  zone('paw', 'legFR', [-0.115, -0.42, 0.25], [0.085, 0.1, 0.1]),
  zone('back', 'legBL', [0.115, -0.4, -0.08], [0.085, 0.12, 0.11]),
  zone('back', 'legBR', [-0.115, -0.4, -0.08], [0.085, 0.12, 0.11]),
  zone('tail', 'tail2', [0, -0.21, -0.29], [0.09, 0.09, 0.12]),
  zone('tail', 'tail4', [0, 0, -0.385], [0.11, 0.17, 0.11]),
];

export interface Hit { touch: Touch; point: Vector3; distance: number }

/** Skeleton of the kitten: planted paws, and which part of the body a finger touches. */
export class Body {
  readonly bones = {} as Record<BoneName, Bone>;
  /** Paw joints in model space. The legs bend and stretch to reach them, whatever the body does. */
  readonly paws = {} as Record<Leg, Vector3>;
  readonly pawPitch: Record<Leg, number> = { FL: 0, FR: 0, BL: 0, BR: 0 };
  readonly restPaw = {} as Record<Leg, Vector3>;
  readonly rest = {} as Record<BoneName, Vector3>;
  private readonly pivot = {} as Record<BoneName, Vector3>;
  private readonly matrix = new Matrix4();
  private readonly inverse = new Matrix4();
  private readonly chestQuaternion = new Quaternion();
  private readonly ray = new Ray();
  private readonly unit = new Sphere(new Vector3(), 1);

  constructor(root: Object3D) {
    root.traverse((o) => {
      if (!(o as Bone).isBone) return;
      const name = o.name as BoneName;
      this.bones[name] = o as Bone;
      this.rest[name] = o.position.clone();
      const parent = o.parent?.name as BoneName;
      this.pivot[name] = o.position.clone().add(this.pivot[parent] ?? new Vector3());
    });
    for (const leg of LEGS) {
      this.restPaw[leg] = this.pivot[`paw${leg}`].clone();
      this.paws[leg] = this.restPaw[leg].clone();
    }
  }

  /** A point of the resting model, in the space of a bone. */
  local(bone: BoneName, x: number, y: number, z: number): Vector3 {
    return new Vector3(x, y, z).sub(this.pivot[bone]);
  }

  /** Aims the head in model space, so it stays level while the body pitches and rolls. */
  aimHead(desired: Quaternion): void {
    const { hips, chest, head } = this.bones;
    this.chestQuaternion.copy(hips.quaternion).multiply(chest.quaternion).invert();
    head.quaternion.copy(this.chestQuaternion).multiply(desired);
  }

  /** Call after posing hips and chest. */
  plantPaws(): void {
    const { hips, chest } = this.bones;
    hips.updateMatrix();
    chest.updateMatrix();
    for (const leg of LEGS) {
      const front = leg[0] === 'F';
      this.matrix.copy(hips.matrix);
      turn.copy(hips.quaternion);
      if (front) {
        this.matrix.multiply(chest.matrix);
        turn.multiply(chest.quaternion);
      }
      const bone = this.bones[`leg${leg}`];
      const paw = this.bones[`paw${leg}`];
      reach.copy(this.paws[leg]).applyMatrix4(this.inverse.copy(this.matrix).invert()).sub(bone.position);
      const restLength = this.rest[`paw${leg}`].length();
      const stretch = Math.min(1.45, Math.max(0.42, reach.length() / restLength));
      bone.quaternion.setFromUnitVectors(down.copy(this.rest[`paw${leg}`]).normalize(), reach.normalize());
      bone.scale.set(1, stretch, 1);
      paw.scale.set(1, 1 / stretch, 1);
      turn.multiply(bone.quaternion).invert();
      paw.quaternion.setFromAxisAngle(right, this.pawPitch[leg]).premultiply(turn);
    }
  }

  /** Nearest body part under the ray (world space). */
  touch(ray: Ray): Hit | null {
    let best: Hit | null = null;
    for (const z of ZONES) {
      const bone = this.bones[z.bone];
      const offset = reach.copy(z.center).sub(this.pivot[z.bone]);
      this.matrix.makeScale(z.radii.x, z.radii.y, z.radii.z).setPosition(offset).premultiply(bone.matrixWorld);
      this.ray.copy(ray).applyMatrix4(this.inverse.copy(this.matrix).invert());
      if (!this.ray.intersectSphere(this.unit, spot)) continue;
      const local = down.copy(spot);
      const point = spot.applyMatrix4(this.matrix);
      const distance = point.distanceTo(ray.origin);
      if (best && best.distance <= distance) continue;
      best = { touch: z.bone === 'head' ? headPart(local) : z.touch, point: point.clone(), distance };
    }
    return best;
  }
}

/** Part of the head from a point on its unit sphere. */
function headPart(p: Vector3): Touch {
  if (p.z > 0.6 && Math.abs(p.x) < 0.16 && Math.abs(p.y + 0.3) < 0.17) return 'nose';
  if (p.y < -0.5) return 'chin';
  return p.y < 0.2 && Math.abs(p.x) > 0.3 ? 'cheek' : 'head';
}

const right = new Vector3(1, 0, 0);
const reach = new Vector3();
const down = new Vector3();
const spot = new Vector3();
const turn = new Quaternion();
