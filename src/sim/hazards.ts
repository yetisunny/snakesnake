import { Vector3 } from 'three';
import { LAVA_HALF_WIDTH, METEOR_RADIUS, type HazardKind } from '../config/hazards';

/** A danger on the ground, in a form that can be sent to guests. */
export interface HazardSetup {
  id: number;
  kind: HazardKind;
  /** The ghost behind it. */
  slot: number;
  planet: number;
  /**
   * Length 1. For a meteor, from the planet's centre to where it lands. Lava runs all the way
   * around the planet, at a right angle to this.
   */
  up: [x: number, y: number, z: number];
  /** Match clock at which it starts to work, and at which it is gone. */
  from: number;
  until: number;
}

const axis = new Vector3();

/** Distance over the ground from `up` to the edge of a hazard. Negative inside it. */
export function distanceToHazard(hazard: HazardSetup, up: Vector3, planetRadius: number): number {
  axis.fromArray(hazard.up);
  return hazard.kind === 'LAVA'
    ? Math.abs(Math.asin(Math.max(-1, Math.min(1, axis.dot(up))))) * planetRadius - LAVA_HALF_WIDTH
    : axis.distanceTo(up) * planetRadius - METEOR_RADIUS;
}
