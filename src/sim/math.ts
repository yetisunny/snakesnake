import { Vector3 } from 'three';

/** Normalizes `v` in place. A zero or broken vector becomes the fallback instead of NaN. */
export function safeNormalize(v: Vector3, x = 0, y = 1, z = 0): Vector3 {
  const lengthSq = v.lengthSq();
  if (!Number.isFinite(lengthSq) || lengthSq < 1e-10) return v.set(x, y, z);
  return v.multiplyScalar(1 / Math.sqrt(lengthSq));
}

/** Makes `forward` and `right` perpendicular to `up`, all three with length 1. */
export function orthonormalize(up: Vector3, forward: Vector3, right: Vector3): void {
  safeNormalize(up);
  forward.addScaledVector(up, -forward.dot(up));
  if (forward.lengthSq() < 1e-8) {
    if (Math.abs(up.y) < 0.9) forward.set(0, 1, 0).cross(up);
    else forward.set(1, 0, 0).cross(up);
  }
  safeNormalize(forward, 0, 0, -1);
  safeNormalize(right.crossVectors(forward, up), 1, 0, 0);
  safeNormalize(forward.crossVectors(up, right), 0, 0, -1);
}

const u = new Vector3();
const v = new Vector3();
const w = new Vector3();
const gap = new Vector3();

/** Squared distance between the segments a0-a1 and b0-b1. */
export function segmentDistanceSq(a0: Vector3, a1: Vector3, b0: Vector3, b1: Vector3): number {
  u.subVectors(a1, a0);
  v.subVectors(b1, b0);
  w.subVectors(a0, b0);
  const a = u.dot(u);
  const b = u.dot(v);
  const c = v.dot(v);
  const d = u.dot(w);
  const e = v.dot(w);
  const det = a * c - b * b;
  let sN: number;
  let sD = det;
  let tN: number;
  let tD = det;

  if (det < 1e-7) {
    sN = 0;
    sD = 1;
    tN = e;
    tD = c;
  } else {
    sN = b * e - c * d;
    tN = a * e - b * d;
    if (sN < 0) {
      sN = 0;
      tN = e;
      tD = c;
    } else if (sN > sD) {
      sN = sD;
      tN = e + b;
      tD = c;
    }
  }

  if (tN < 0) {
    tN = 0;
    sN = clamp(-d, 0, a);
    sD = a;
  } else if (tN > tD) {
    tN = tD;
    sN = clamp(b - d, 0, a);
    sD = a;
  }

  const s = Math.abs(sN) < 1e-7 ? 0 : sN / sD;
  const t = Math.abs(tN) < 1e-7 ? 0 : tN / tD;
  return gap.copy(w).addScaledVector(u, s).addScaledVector(v, -t).lengthSq();
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Share of the remaining distance to cover this frame, independent of frame rate. */
export function easing(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}

/** A copy in random order. */
export function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const other = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[other]] = [copy[other], copy[i]];
  }
  return copy;
}
