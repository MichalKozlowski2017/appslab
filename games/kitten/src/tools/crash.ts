import { haptics } from '@appslab/core';
import { Vector3 } from 'three';
import type { PropId } from '../sim/home.ts';
import type { World } from './tool.ts';

/** The kitten runs into something, or something else does: it shakes, and dust flies. */
export function crash({ flat, kitten, voice, puffs, mind }: World, prop: PropId, push: number, body = true): void {
  flat.shake(prop, push);
  if (prop === 'book-nook') flat.shelf?.knock(2, push);
  if (!body) return;
  kitten.bounce(2);
  kitten.boop();
  voice.thud();
  haptics.heavy();
  puffs.spawn(spot.set(mind.pos.x, mind.pos.y + 0.4, mind.pos.z + 0.2), { color: '#ffd76a', count: 9, size: 0.02, up: 0.6, speed: 0.9, lasts: 0.7 });
}

const spot = new Vector3();
