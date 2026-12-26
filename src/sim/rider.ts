import { Vector3 } from 'three';
import type { Fighter } from '../config/fighters';
import { ICE_GRIP, PAD_POWER } from '../config/hazards';
import { BOOST_SPEED } from '../config/powerUps';
import {
  CAPTURE_FUEL,
  CAPTURE_FUEL_COOLDOWN,
  FUEL_RECHARGE_DELAY,
  JET_CEILING,
  LEASH_PULL,
  MIDAIR_HOLD_DELAY,
} from '../config/tuning';
import { altitudeOver, nearestPlanet, type Arena, type Planet, type SpawnPoint } from './arena';
import { standsOn, type Ground } from './hazards';
import { clamp, orthonormalize, safeNormalize } from './math';
import type { Rules } from './rules';

/** What a player is doing during one tick. */
export interface RiderInput {
  /** -1 is full left, 1 is full right. */
  steer: number;
  jumpHeld: boolean;
  jetHeld: boolean;
  /** True only on the tick on which jump was pressed. */
  jumpPressed: boolean;
}

export const NEUTRAL_INPUT: Readonly<RiderInput> = {
  steer: 0,
  jumpHeld: false,
  jetHeld: false,
  jumpPressed: false,
};

export type RiderEvent = { kind: 'jump' } | { kind: 'land' } | { kind: 'capture'; planet: Planet };

/** The complete physical state of one rider. Everything the simulation needs, nothing it doesn't. */
export class RiderState {
  readonly pos = new Vector3();
  readonly vel = new Vector3();
  readonly up = new Vector3(0, 1, 0);
  readonly forward = new Vector3(0, 0, -1);
  readonly right = new Vector3(1, 0, 0);
  planet = 0;
  altitude = 0;
  grounded = true;
  airTime = 0;
  groundTime = 0;
  fuel = 100;
  thrusting = false;
  /** Jump was pressed again in the air, which fires the jetpack without a delay. */
  jetPrimed = false;
  steer = 0;
  /** Seconds of extra speed left. */
  boost = 0;
  /** Seconds until each planet gives fuel for a capture again. */
  readonly captureCooldown: number[] = [];

  spawn(point: SpawnPoint, fighter: Fighter, planetCount: number): void {
    this.planet = point.planet.index;
    this.up.copy(point.up);
    this.forward.copy(point.forward);
    orthonormalize(this.up, this.forward, this.right);
    this.pos.copy(point.planet.center).addScaledVector(this.up, point.planet.radius);
    this.vel.copy(this.forward).multiplyScalar(fighter.runSpeed);
    this.altitude = 0;
    this.grounded = true;
    this.airTime = 0;
    this.groundTime = 0;
    this.fuel = 100;
    this.thrusting = false;
    this.jetPrimed = false;
    this.steer = 0;
    this.boost = 0;
    this.captureCooldown.length = 0;
    for (let i = 0; i < planetCount; i++) this.captureCooldown.push(0);
  }
}

export interface RiderWorld {
  arena: Arena;
  fighter: Fighter;
  fuelRule: Rules['fuel'];
  /** What spectators have done to the ground. */
  ground?: Ground;
}

/**
 * Advances one rider by `dt` seconds. The result depends only on the arguments, which is what
 * lets a guest in a LAN match predict their own rider and replay inputs after a correction.
 */
export function stepRider(
  rider: RiderState,
  input: RiderInput,
  dt: number,
  world: RiderWorld,
  onEvent?: (event: RiderEvent) => void,
): void {
  const { fighter } = world;
  rider.steer = input.steer;
  rider.boost = Math.max(0, rider.boost - dt);
  for (let i = 0; i < rider.captureCooldown.length; i++) {
    rider.captureCooldown[i] = Math.max(0, rider.captureCooldown[i] - dt);
  }

  const { radius } = world.arena.planets[rider.planet];
  if (standsOn('PAD', rider, radius, world.ground)) {
    // The root keeps light fighters from flying off into space.
    leaveGround(rider, fighter, PAD_POWER * Math.sqrt(fighter.gravityScale));
    onEvent?.({ kind: 'jump' });
  }
  const grip = standsOn('ICE', rider, radius, world.ground) ? ICE_GRIP : 1;

  if (input.jumpPressed) {
    if (rider.grounded) {
      leaveGround(rider, fighter, fighter.jumpPower);
      onEvent?.({ kind: 'jump' });
    } else {
      rider.jetPrimed = true;
    }
  }

  const heldInAir =
    !rider.grounded && input.jumpHeld && (rider.airTime >= MIDAIR_HOLD_DELAY || rider.jetPrimed);
  const thrusting = (input.jetHeld || heldInAir) && rider.fuel > 0;
  if (rider.grounded && thrusting) leaveGround(rider, fighter, 4);

  if (input.steer !== 0) turn(rider, input.steer * grip * fighter.turnSpeed * dt);
  if (rider.grounded) run(rider, dt, world);
  else fly(rider, thrusting, dt, world, onEvent);
}

function speedOf(rider: RiderState, fighter: Fighter): number {
  return fighter.runSpeed * (rider.boost > 0 ? BOOST_SPEED : 1);
}

function leaveGround(rider: RiderState, fighter: Fighter, upwardSpeed: number): void {
  rider.grounded = false;
  rider.airTime = 0;
  rider.groundTime = 0;
  rider.jetPrimed = false;
  rider.vel
    .copy(rider.forward)
    .multiplyScalar(speedOf(rider, fighter))
    .addScaledVector(rider.up, upwardSpeed);
}

/** Throws a rider up and in another direction. */
export function knock(
  rider: RiderState,
  fighter: Fighter,
  direction: Vector3,
  upwardSpeed: number,
): void {
  rider.forward.lerp(direction, 0.7);
  orthonormalize(rider.up, rider.forward, rider.right);
  leaveGround(rider, fighter, upwardSpeed);
}

function turn(rider: RiderState, angle: number): void {
  rider.forward.multiplyScalar(Math.cos(angle)).addScaledVector(rider.right, Math.sin(angle));
  orthonormalize(rider.up, rider.forward, rider.right);
}

const scratch = new Vector3();

/** Moves along the great circle ahead of the rider. */
function run(rider: RiderState, dt: number, { arena, fighter, fuelRule }: RiderWorld): void {
  const planet = arena.planets[rider.planet];
  const speed = speedOf(rider, fighter);
  const angle = (speed * dt) / planet.radius;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  scratch.copy(rider.up);
  rider.up.multiplyScalar(cos).addScaledVector(rider.forward, sin);
  rider.forward.multiplyScalar(cos).addScaledVector(scratch, -sin);
  orthonormalize(rider.up, rider.forward, rider.right);

  rider.pos.copy(planet.center).addScaledVector(rider.up, planet.radius);
  rider.vel.copy(rider.forward).multiplyScalar(speed);
  rider.altitude = 0;
  rider.thrusting = false;
  rider.groundTime += dt;
  if (fuelRule === 'RECHARGE' && rider.groundTime >= FUEL_RECHARGE_DELAY) {
    rider.fuel = Math.min(100, rider.fuel + fighter.fuelRecharge * dt);
  }
}

const gravity = new Vector3();
const tangent = new Vector3();
const wanted = new Vector3();

function fly(
  rider: RiderState,
  thrusting: boolean,
  dt: number,
  { arena, fighter }: RiderWorld,
  onEvent?: (event: RiderEvent) => void,
): void {
  rider.airTime += dt;

  // Steering in the air bends the sideways velocity towards where the rider is facing.
  const climb = rider.vel.dot(rider.up);
  tangent.copy(rider.vel).addScaledVector(rider.up, -climb);
  wanted.copy(rider.forward).multiplyScalar(speedOf(rider, fighter));
  rider.vel.copy(tangent.lerp(wanted, Math.min(1, dt * 4.2))).addScaledVector(rider.up, climb);

  // Every planet pulls, weaker with the square of the distance.
  gravity.set(0, 0, 0);
  let strongest = arena.planets[rider.planet];
  let strongestPull = -1;
  let currentPull = 0;
  for (const planet of arena.planets) {
    const toPlanet = scratch.subVectors(planet.center, rider.pos);
    const ratio = planet.radius / Math.max(planet.radius, toPlanet.length());
    const pull = planet.gravity * fighter.gravityScale * ratio * ratio;
    gravity.addScaledVector(safeNormalize(toPlanet, 0, -1, 0), pull);
    if (planet.index === rider.planet) currentPull = pull;
    if (pull > strongestPull) {
      strongestPull = pull;
      strongest = planet;
    }
  }
  const distance = rider.pos.length();
  if (distance > arena.leashDistance) {
    gravity.addScaledVector(rider.pos, (-(distance - arena.leashDistance) * LEASH_PULL) / distance);
  }

  if (strongest.index !== rider.planet && strongestPull > currentPull * 1.08) {
    rider.planet = strongest.index;
    if (rider.captureCooldown[strongest.index] <= 0) {
      rider.fuel = Math.min(100, rider.fuel + CAPTURE_FUEL);
      rider.captureCooldown[strongest.index] = CAPTURE_FUEL_COOLDOWN;
    }
    onEvent?.({ kind: 'capture', planet: strongest });
  }

  rider.thrusting = thrusting;
  if (thrusting) {
    rider.fuel = Math.max(0, rider.fuel - fighter.fuelDrain * dt);
    // The higher, the slower, so that nobody just flies away.
    const height = altitudeOver(nearestPlanet(arena, rider.pos), rider.pos);
    const maxRise = fighter.jetMaxRise * clamp(1 - height / JET_CEILING, 0, 1);
    const room = maxRise - rider.vel.dot(rider.up);
    const lift = clamp(room, 0, fighter.jetPower * dt);
    rider.vel.addScaledVector(rider.up, lift).addScaledVector(rider.forward, 4.5 * dt);
  }

  rider.vel.addScaledVector(gravity, dt);
  rider.pos.addScaledVector(rider.vel, dt);

  const planet = arena.planets[rider.planet];
  safeNormalize(scratch.subVectors(rider.pos, planet.center));
  rider.up.lerp(scratch, Math.min(1, dt * 6.5));
  orthonormalize(rider.up, rider.forward, rider.right);

  const below = nearestPlanet(arena, rider.pos);
  rider.altitude = Math.max(0, altitudeOver(below, rider.pos));
  if (rider.altitude === 0) {
    land(rider, below, fighter);
    onEvent?.({ kind: 'land' });
  }
}

function land(rider: RiderState, planet: Planet, fighter: Fighter): void {
  rider.planet = planet.index;
  safeNormalize(rider.up.subVectors(rider.pos, planet.center));
  rider.pos.copy(planet.center).addScaledVector(rider.up, planet.radius);
  tangent.copy(rider.vel).addScaledVector(rider.up, -rider.vel.dot(rider.up));
  if (tangent.lengthSq() > 0.25) rider.forward.copy(tangent);
  orthonormalize(rider.up, rider.forward, rider.right);
  rider.vel.copy(rider.forward).multiplyScalar(speedOf(rider, fighter));
  rider.grounded = true;
  rider.thrusting = false;
  rider.airTime = 0;
  rider.groundTime = 0;
  rider.jetPrimed = false;
}
