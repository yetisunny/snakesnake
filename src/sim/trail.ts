import { Quaternion, Vector3 } from 'three';
import { TRAIL_MAX_POINTS, TRAIL_STEP } from '../config/tuning';
import { safeNormalize } from './math';

export interface TrailPoint {
  /** Counts up from 1 within a round and never repeats. */
  seq: number;
  pos: Vector3;
  /** Away from the planet's surface. */
  up: Vector3;
  altitude: number;
  /** Match clock, in seconds, at which the rider was here. */
  time: number;
  tangent: Vector3;
  /** With `tangent`, a frame that turns as little as possible, so the drawn tube never twists. */
  normal: Vector3;
}

const direction = new Vector3();
const twist = new Quaternion();

/** The path one rider has left behind. Points are never changed once added. */
export class TrailPath {
  readonly points: TrailPoint[] = [];
  private lastSeq = 0;

  get newest(): TrailPoint | undefined {
    return this.points.at(-1);
  }

  start(pos: Vector3, up: Vector3, forward: Vector3, time: number): void {
    const tangent = safeNormalize(forward.clone(), 0, 0, -1);
    const normal = up.clone().addScaledVector(tangent, -up.dot(tangent));
    this.push(pos, up, 0, time, tangent, safeNormalize(normal));
  }

  /** Adds a point if the rider has moved far enough since the last one. */
  extend(pos: Vector3, up: Vector3, altitude: number, time: number): TrailPoint | null {
    const last = this.newest;
    if (last && last.pos.distanceTo(pos) < TRAIL_STEP) return null;
    return this.append(pos, up, altitude, time);
  }

  append(pos: Vector3, up: Vector3, altitude: number, time: number): TrailPoint {
    const last = this.newest;
    if (!last) {
      const reference = Math.abs(up.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
      return this.push(pos, up, altitude, time, reference.cross(up).normalize(), up.clone());
    }
    safeNormalize(
      direction.subVectors(pos, last.pos),
      last.tangent.x,
      last.tangent.y,
      last.tangent.z,
    );
    const normal = last.normal.clone();
    if (last.tangent.dot(direction) > -0.999) {
      normal.applyQuaternion(twist.setFromUnitVectors(last.tangent, direction));
    }
    normal.addScaledVector(direction, -normal.dot(direction));
    return this.push(pos, up, altitude, time, direction.clone(), safeNormalize(normal));
  }

  /** Drops points older than `time`. */
  prune(time: number): void {
    let expired = 0;
    while (expired < this.points.length - 2 && this.points[expired].time < time) expired++;
    if (expired > 0) this.points.splice(0, expired);
  }

  /** Forgets all points, but goes on numbering where it was. */
  clear(): void {
    this.points.length = 0;
  }

  private push(
    pos: Vector3,
    up: Vector3,
    altitude: number,
    time: number,
    tangent: Vector3,
    normal: Vector3,
  ): TrailPoint {
    const seq = ++this.lastSeq;
    const point = { seq, pos: pos.clone(), up: up.clone(), altitude, time, tangent, normal };
    this.points.push(point);
    if (this.points.length > TRAIL_MAX_POINTS) this.points.shift();
    return point;
  }
}
