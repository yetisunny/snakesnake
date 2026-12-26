import { Vector3 } from 'three';
import { nearestPlanet, type Arena } from '../sim/arena';
import type { Entrant } from '../sim/entrant';
import { easing, safeNormalize } from '../sim/math';

const HEIGHT = 34;
/** With another planet above: this share of the way there. */
const ROOM = 0.55;
/** Always this far from the ground. The planets of CLUSTER are only twice this apart. */
const CLEARANCE = 5.5;
/** Not from right above but a little from the side, so that jumps can be seen. */
const TILT = 0.38;

const goal = new Vector3();
const focusGoal = new Vector3();
const offset = new Vector3();
const north = new Vector3();

/** Hangs high above one rider. North stays up on the screen, so that turns don't make it spin. */
export class Overhead {
  readonly position = new Vector3();
  readonly focus = new Vector3();
  /** What is up on the screen. */
  readonly top = new Vector3(0, 1, 0);
  private rider: Entrant | null = null;
  /** Whether to be in the right place at once. */
  private jump = true;

  get name(): string | null {
    return this.rider?.name ?? null;
  }

  stop(): void {
    this.rider = null;
  }

  /**
   * Picks whom to watch: the same rider for as long as they are in `riders`, and otherwise the one
   * nearest to that one, or to `me` at first.
   */
  choose(riders: readonly Entrant[], me: Entrant | undefined): void {
    if (this.rider && riders.includes(this.rider)) return;
    const wasFollowing = this.rider !== null;
    const from = (this.rider ?? me)?.pose.pos ?? this.focus;
    const distance = ({ pose }: Entrant) => pose.pos.distanceToSquared(from);
    this.rider = [...riders].sort((a, b) => distance(a) - distance(b)).at(0) ?? null;
    // The first time, the camera starts out in the right place.
    if (this.rider && !wasFollowing) this.jump = true;
  }

  /** On to the next one of these. */
  next(riders: readonly Entrant[]): void {
    const index = this.rider ? riders.indexOf(this.rider) : -1;
    this.rider = riders.at((index + 1) % Math.max(1, riders.length)) ?? null;
  }

  /** False when there is nobody to watch. */
  update(dt: number, arena: Arena): boolean {
    if (!this.rider) return false;
    const { pos } = this.rider.pose;
    const planet = nearestPlanet(arena, pos);
    // Not the rider's own up, which wobbles in the air.
    const up = safeNormalize(offset.subVectors(pos, planet.center));
    const share = this.jump ? 1 : easing(3.5, dt);
    this.jump = false;

    // Slowly turns back to where north is, except at the poles, where every way is south.
    north.set(0, 1, 0).addScaledVector(up, -up.y);
    this.top.addScaledVector(north, share === 1 ? 10 : dt * 1.5);
    this.top.addScaledVector(up, -this.top.dot(up));
    safeNormalize(this.top, up.y, up.z, up.x);

    const height = Math.min(HEIGHT, roomAbove(arena, pos, up) * ROOM);
    focusGoal.copy(pos);
    goal
      .copy(pos)
      .addScaledVector(up, height)
      .addScaledVector(this.top, -height * TILT);
    this.position.lerp(goal, share);
    this.focus.lerp(focusGoal, share);
    // Not through any planet, on the way to someone on the other side.
    for (const { center, radius } of arena.planets) {
      offset.subVectors(this.position, center);
      const least = radius + CLEARANCE;
      if (offset.length() < least) this.position.copy(center).add(offset.setLength(least));
    }
    return true;
  }
}

/** How far it is straight up to the next planet. */
export function roomAbove({ planets }: Arena, pos: Vector3, up: Vector3): number {
  let room = Infinity;
  for (const { center, radius } of planets) {
    const along = up.dot(center) - up.dot(pos);
    if (along <= radius) continue;
    const aside = pos.distanceToSquared(center) - along ** 2;
    if (aside < radius ** 2) room = Math.min(room, along - Math.sqrt(radius ** 2 - aside));
  }
  return room;
}
