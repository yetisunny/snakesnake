import { Vector3 } from 'three';
import { FIGHTERS, type Fighter } from '../config/fighters';
import type { ChaosKind } from '../config/ghosts';
import { GHOST_CHARGE_SECONDS, REVIVE_SAFE_SECONDS } from '../config/ghosts';
import { TRAIL_HEIGHT } from '../config/tuning';
import { clamp } from './math';
import { RiderState } from './rider';
import type { EntrantSetup, Hat } from './rules';
import { TrailPath } from './trail';

/** The trails of one entrant: from before their crash, as a ghost, and from after coming back. */
export const PATHS = { FIRST: 0, GHOST: 1, LATER: 2 } as const;
export const PATH_COUNT = 3;

/** The part of an entrant that a late guest needs to know. */
export interface EntrantStatus {
  slot: number;
  alive: boolean;
  ghost: boolean;
  revived: boolean;
  power: ChaosKind | null;
  spent: boolean;
  since: number;
}

/** One rider taking part in a round: alive, as a ghost, or shortly out in between. */
export class Entrant {
  readonly slot: number;
  readonly name: string;
  readonly fighter: Fighter;
  readonly hat: Hat | null;
  readonly state = new RiderState();
  readonly paths: readonly TrailPath[] = Array.from({ length: PATH_COUNT }, () => new TrailPath());
  alive = true;
  ghost = false;
  /** Whether they have come back to life. */
  revived = false;
  /** What they can do to everyone instead of becoming a ghost. Known once they may choose. */
  power: ChaosKind | null = null;
  /** Whether they have chosen between the two, which works once per round. */
  spent = false;
  /** Match clock at which the current life, or time out or as a ghost, began. */
  since = 0;
  /** Where to draw the rider in this frame. It lies between two ticks, so motion looks smooth. */
  readonly pose = { pos: new Vector3(), up: new Vector3(), forward: new Vector3() };

  constructor(setup: EntrantSetup) {
    this.slot = setup.slot;
    this.name = setup.name;
    this.hat = setup.hat;
    this.fighter = FIGHTERS[setup.fighter % FIGHTERS.length];
  }

  /** Whether someone steers them now, alive or as a ghost. */
  get riding(): boolean {
    return this.alive || this.ghost;
  }

  /** Index in `paths` of the trail that grows now. */
  get path(): number {
    if (this.ghost) return PATHS.GHOST;
    return this.revived ? PATHS.LATER : PATHS.FIRST;
  }

  /** The trail that grows now. */
  get trail(): TrailPath {
    return this.paths[this.path];
  }

  /** From 0 to 1, at which someone who crashed may choose. */
  charge(clock: number): number {
    return this.riding || this.spent ? 0 : clamp((clock - this.since) / GHOST_CHARGE_SECONDS, 0, 1);
  }

  isSafe(clock: number): boolean {
    return this.revived && clock < this.since + REVIVE_SAFE_SECONDS;
  }

  crash(clock: number): void {
    this.alive = false;
    this.ghost = false;
    this.since = clock;
  }

  haunt(clock: number): void {
    this.ghost = true;
    this.spend();
    this.since = clock;
    this.state.fuel = 100;
    this.state.boost = 0;
    this.state.snag = 0;
  }

  spend(): void {
    this.power = null;
    this.spent = true;
  }

  revive(clock: number): void {
    this.alive = true;
    this.ghost = false;
    this.revived = true;
    this.state.snag = 0;
    this.since = clock;
    this.paths[PATHS.GHOST].clear();
  }

  get status(): EntrantStatus {
    const { slot, alive, ghost, revived, power, spent, since } = this;
    return { slot, alive, ghost, revived, power, spent, since };
  }

  /** The point on the rider's back where the trail comes out. */
  trailAnchor(target: Vector3): Vector3 {
    return target.copy(this.state.pos).addScaledVector(this.state.up, TRAIL_HEIGHT);
  }
}
