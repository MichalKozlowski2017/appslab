import type { Vector3 } from 'three';
import type { Puffs } from '../effects.ts';
import type { Flat } from '../flat.ts';
import type { GuideId } from '../guides.ts';
import type { Hud } from '../hud.ts';
import type { Kitten } from '../kitten/kitten.ts';
import type { Life } from '../sim/life.ts';
import type { ToySense, Touch } from '../sim/mind.ts';
import type { Resident } from '../sim/resident.ts';
import type { Pointer, Stage } from '../stage.ts';
import type { Hearts } from '../toys.ts';
import type { Voice } from '../voice.ts';

/** Seconds between the ticks of a long stroke. They last longer on Android and would become a buzz. */
export const PURR_EVERY = /Android/.test(navigator.userAgent) ? 0.25 : 0.085;

/** Everything a tool may touch. */
export interface World {
  stage: Stage;
  flat: Flat;
  mind: Resident;
  kitten: Kitten;
  life: Life;
  hud: Hud;
  voice: Voice;
  hearts: Hearts;
  puffs: Puffs;
  name: string;
  /** Soap on the fur, 0..1. */
  foam: number;
  /** In its hideout, where a hat would stick out. */
  hiding: boolean;
  save(): void;
}

/** Where the camera looks: a point in the world, how much of it is in view, and from how high. */
export interface Shot { x: number; y: number; z: number; width: number; tilt: number; /** How fast the camera follows. */ rate?: number }

export interface Stroke { kind: Touch; point: Vector3; speed: number }

/** Something the player does with the finger instead of petting. */
export interface Tool {
  /** The instruction behind the "i". */
  guide: GuideId;
  hint: string;
  /** Icon that follows the finger. */
  icon?: string;
  shot?: Shot | null;
  /** How far it is, for the ring around the icon. */
  progress?: number;
  done: boolean;
  /** Needs no kitten: it works while that is at the vet. */
  alone?: boolean;
  /** Takes the finger over. Without it the finger works on the kitten, see `rub`. */
  point?(kind: 'down' | 'move' | 'up', pointer: Pointer): void;
  rub?(dt: number, stroke: Stroke): void;
  /** The camera: a frame on the screen and a button that takes the picture. */
  snap?(): void;
  /** Where the kitten waits meanwhile, relative to the room. */
  seat?: { x: number; z: number };
  /** It works on the floor: the kitten sits down here, out of the way. In the world. */
  aside?: { x: number; z: number };
  /** How tiring every leap and catch is, when there are more of them than usual. */
  vigour?: number;
  /** What the kitten looks at. */
  gaze?: Vector3;
  /** Returns what the kitten hunts, if anything. */
  update(dt: number): ToySense | null;
  stop(): void;
}
