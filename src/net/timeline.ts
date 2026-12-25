import { clamp, easing } from '../sim/math';

const SNAPSHOT_GAP = 1 / 30;
/** A bigger difference than this means the host paused or stalled, so jump instead of easing. */
const JUMP = 0.3;

/**
 * Follows the host's match clock from the arrival times of its messages. The time it reports lies
 * slightly in the past, so that there are nearly always two snapshots to draw a rider between.
 */
export class Timeline {
  private offset: number | null = null;
  private jitter = 0;

  constructor(
    private readonly now: () => number,
    public time = 0,
  ) {}

  observe(hostTime: number): void {
    const sample = hostTime - this.now();
    if (this.offset === null || Math.abs(sample - this.offset) > JUMP) {
      this.offset = sample;
      return;
    }
    this.jitter += (Math.abs(sample - this.offset) - this.jitter) * 0.1;
    this.offset += (sample - this.offset) * 0.1;
  }

  /** Moves on by `dt`, never past the newest snapshot. */
  advance(dt: number, newest: number): number {
    if (this.offset === null) return this.time;
    const delay = clamp(2 * SNAPSHOT_GAP + 2 * this.jitter, 0.05, 0.2);
    const target = this.now() + this.offset - delay;
    let next = this.time + dt;
    if (Math.abs(target - next) > JUMP) next = target;
    else next += (target - next) * easing(4, dt);
    this.time = Math.max(this.time, Math.min(next, newest));
    return this.time;
  }
}
