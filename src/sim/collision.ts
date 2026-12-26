import { Vector3 } from 'three';
import {
  BODY_HIGH,
  BODY_LOW,
  OWN_TRAIL_SKIP,
  TRAIL_HEIGHT,
  TRAIL_HIT_DISTANCE,
} from '../config/tuning';
import type { Arena } from './arena';
import { segmentDistanceSq } from './math';
import type { RiderState } from './rider';
import type { TrailPath } from './trail';

export interface TrailContact {
  hit: boolean;
  /** Set when the rider passed closely under or over the trail without touching it. */
  nearMiss: 'under' | 'over' | null;
}

const feet = new Vector3();
const head = new Vector3();
const offset = new Vector3();
const HIT_SQ = TRAIL_HIT_DISTANCE ** 2;

export function touchTrail(
  rider: RiderState,
  trail: TrailPath,
  /** Whether the rider is making this trail now, so that its newest part is right behind them. */
  isGrowing: boolean,
  arena: Arena,
): TrailContact {
  const { points } = trail;
  const segments = points.length - 1 - (isGrowing ? OWN_TRAIL_SKIP : 0);
  const planet = arena.planets[rider.planet];
  feet.copy(rider.pos).addScaledVector(rider.up, BODY_LOW);
  head.copy(rider.pos).addScaledVector(rider.up, BODY_HIGH);
  let nearMiss: TrailContact['nearMiss'] = null;

  for (let i = 0; i < segments; i++) {
    const a = points[i];
    if (rider.pos.distanceToSquared(a.pos) > 9.5) continue;
    if (segmentDistanceSq(feet, head, a.pos, points[i + 1].pos) < HIT_SQ) {
      return { hit: true, nearMiss: null };
    }
    if (nearMiss) continue;
    // Compare the two on the ground: is the trail point right above or below the rider?
    offset
      .subVectors(rider.pos, planet.center)
      .setLength(planet.radius)
      .addScaledVector(a.up, -planet.radius);
    if (offset.lengthSq() >= 0.36) continue;
    const trailHeight = a.altitude + TRAIL_HEIGHT;
    if (trailHeight > rider.altitude + BODY_HIGH + 0.25) nearMiss = 'under';
    else if (rider.altitude > trailHeight + 0.35) nearMiss = 'over';
  }
  return { hit: false, nearMiss };
}
