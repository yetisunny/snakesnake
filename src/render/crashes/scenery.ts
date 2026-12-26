import { Vector3, type Object3D } from 'three';
import type { FighterRig } from '../fighterRig';
import { pop, smooth, speedUp } from './timing';
import type { PropName, Props } from './props';
import type { Triple } from './workshop';

/**
 * Everything a crash can use. All positions are seen from the rider at that moment:
 * Y is up, and they were moving towards -Z. The camera ends up at +X, so leave towards -X.
 */
export interface Scenery {
  rig: FighterRig;
  /** What the camera looks at. */
  focus: Vector3;
  /** Height of the ground below the rider, who may have been flying. */
  floor: number;
  /** Height of the ground, which is round. */
  ground: (x: number, z: number) => number;
  /** Something extra to act with. It starts out in the middle, on the ground. */
  prop: <K extends PropName>(name: K) => Props[K];
  sparks: (x: number, y: number, z: number, burst: Sparks) => void;
}

export interface Sparks {
  count: number;
  speed: number;
  /** The colour of the rider, unless something else is given. */
  color?: number;
}

/** Shows a story as it is at `t`, from 0 to 1. `dt` is in seconds, for things that bounce. */
export type Story = (t: number, dt: number) => void;

export interface CrashAct {
  name: string;
  /** How long the story takes, after the hit. At most 2.5. */
  seconds: number;
  play: (scenery: Scenery) => Story;
}

/** Bodies turn around their middle, which is this high. */
export const MIDDLE = 0.85;

interface Pose {
  turn?: readonly [x: number, y: number, z: number];
  size?: readonly [x: number, y: number, z: number] | number;
}

/** Puts the middle of the body somewhere. */
export function pose({ body }: FighterRig, x: number, y: number, z: number, how: Pose = {}): void {
  const { turn = [0, 0, 0], size = 1 } = how;
  body.rotation.set(...turn);
  if (typeof size === 'number') body.scale.setScalar(size);
  else body.scale.set(...size);
  body.position.set(0, -MIDDLE, 0).multiply(body.scale).applyQuaternion(body.quaternion);
  body.position.x += x;
  body.position.y += y;
  body.position.z += z;
}

/** Waves with everything. `amount` goes from 0 to 1. */
export function flail({ arms, legs }: FighterRig, t: number, amount = 1): void {
  for (const side of [0, 1] as const) {
    const swing = Math.sin(t * 40 + side * 2.4) * amount;
    arms[side].joint.rotation.set(swing * 1.2, 0, (side === 0 ? -1 : 1) * 1.5 * amount);
    legs[side].joint.rotation.x = -swing * 0.7;
  }
}

/** Where someone is who falls flat on the ground, and how that looks. */
export function flatten({ body }: FighterRig, x: number, floor: number, z: number, flat: number) {
  const low = 1 - flat * 0.92;
  body.rotation.set(0, 0, 0);
  body.scale.set(1 + flat * 0.8, low, 1 + flat * 0.8);
  body.position.set(x, floor + 0.04, z);
}

/** Whoever crashed in the air comes down first. */
export const landing = (t: number, floor: number) => floor * speedUp(t, 0, 0.2);
/** How far to look after someone who flies off. Ends at 0, back where the gravestone is. */
export const watching = (t: number) => 1 - smooth(t, 0.8, 1);
/** The size of something that pops up at `from`, and is gone at the end. Never 0. */
export const shown = (t: number, from = 0) =>
  Math.max(0.01, pop(t, from, from + 0.18) * (1 - smooth(t, 0.92, 1)));

/** The size of something that is gone before the end, wherever it is. The planet is see-through. */
export const leaving = (t: number) => Math.max(0.01, 1 - smooth(t, 0.86, 0.96));

/** The same for a rider who is still in sight at the end. */
export const vanishing = (t: number) => 1 - smooth(t, 0.92, 1) * 0.95;

/** One leg forward and the other one back. `step` goes from -1 to 1. */
export function stride({ legs, arms }: FighterRig, step: number): void {
  legs[0].joint.rotation.x = step * 0.8;
  legs[1].joint.rotation.x = -step * 0.8;
  arms[0].joint.rotation.x = -step * 0.6;
  arms[1].joint.rotation.x = step * 0.6;
}

const Y_AXIS = new Vector3(0, 1, 0);
const between = new Vector3();

/** Stretches something that is 1 high from one place to another, like a rope. */
export function link(object: Object3D, from: Triple, to: Triple): void {
  between.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  object.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  object.scale.y = Math.max(0.01, between.length());
  object.quaternion.setFromUnitVectors(Y_AXIS, between.normalize());
}

/** Sparks that look like bits of ground. */
export const DIRT = 0x8a93c4;

/** A whole turn. */
export const TURN = Math.PI * 2;

/** Runs something once, at the first moment after `at`. */
export function once(at: number, action: () => void): (t: number) => void {
  let done = false;
  return (t) => {
    if (done || t < at) return;
    done = true;
    action();
  };
}
