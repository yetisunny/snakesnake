import { Vector3 } from 'three';
import {
  HAZARDS,
  LAVA_HALF_LENGTH,
  SPIKE_HEIGHT,
  type HazardInfo,
  type HazardKind,
} from '../config/hazards';
import { clamp } from './math';
import type { RiderState } from './rider';

type Direction = [x: number, y: number, z: number];

/** Something a spectator did to the ground, in a form that can be sent to guests. */
export interface HazardSetup {
  id: number;
  kind: HazardKind;
  /** Whoever placed it. */
  slot: number;
  planet: number;
  /** From the planet's centre to the middle of the hazard. Length 1. */
  up: Direction;
  /** The direction of a crack in the ground. Length 1, at a right angle to `up`. */
  along: Direction;
  /** Match clock at which the warning ends, and at which the ground is normal again. */
  from: number;
  until: number;
}

/** Where a hazard is, and what it looks like. */
export type HazardShape = Pick<HazardSetup, 'kind' | 'planet' | 'up' | 'along'>;

/** The ground as it is at one moment. */
export interface Ground {
  hazards: ReadonlyMap<number, HazardSetup>;
  clock: number;
}

const middle = new Vector3();
const along = new Vector3();

export function hazardInfo({ kind }: HazardSetup): HazardInfo {
  return HAZARDS[kind];
}

/** Distance over the ground from `up` to the edge of a hazard. Negative inside it. */
export function distanceToHazard(hazard: HazardShape, up: Vector3, planetRadius: number): number {
  middle.fromArray(hazard.up);
  if (hazard.kind === 'LAVA') {
    along.fromArray(hazard.along);
    const reach = LAVA_HALF_LENGTH / planetRadius;
    const angle = clamp(Math.atan2(up.dot(along), up.dot(middle)), -reach, reach);
    middle.multiplyScalar(Math.cos(angle)).addScaledVector(along, Math.sin(angle));
  }
  return middle.distanceTo(up) * planetRadius - HAZARDS[hazard.kind].radius;
}

/** Whether a rider on the ground is on something of this kind. */
export function standsOn(
  kind: HazardKind,
  rider: RiderState,
  planetRadius: number,
  ground: Ground | undefined,
): boolean {
  if (!ground || !rider.grounded) return false;
  for (const hazard of ground.hazards.values()) {
    if (hazard.kind !== kind || hazard.planet !== rider.planet) continue;
    if (hazard.from > ground.clock || hazard.until <= ground.clock) continue;
    if (distanceToHazard(hazard, rider.up, planetRadius) < 0) return true;
  }
  return false;
}

/** How a hazard ends someone's round, or null if this kind doesn't. */
export function deathBy({ kind }: HazardSetup, victim: string, owner: string): string | null {
  switch (kind) {
    case 'SPIKE':
      return `${victim} ran into ${owner}'s spike!`;
    case 'HOLE':
      return `${victim} fell into ${owner}'s hole!`;
    case 'LAVA':
      return `${victim} burned in ${owner}'s lava!`;
    case 'ICE':
    case 'PAD':
    case 'METEOR':
      return null;
  }
}

/** Height above the ground up to which a hazard is deadly. */
export function deadlyHeight({ kind }: HazardSetup): number {
  return kind === 'SPIKE' ? SPIKE_HEIGHT : 0.25;
}
