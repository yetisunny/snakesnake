import { Vector3 } from 'three';
import type { Controller, LocalMatch } from './localMatch';
import { OWN_TRAIL_SKIP } from '../config/tuning';
import type { Entrant } from './entrant';
import { distanceToHazard } from './hazards';
import { clamp, orthonormalize } from './math';
import { NEUTRAL_INPUT, type RiderInput } from './rider';
import type { TrailPoint } from './trail';

const STEER_OPTIONS = [-1, -0.5, 0, 0.5, 1];
const LOOK_STEPS = 8;
const LOOK_STEP_SECONDS = 0.09;
/** Trails farther away than this don't influence a bot. */
const SIGHT = 12;
/** Bots go for power-ups within this distance, but only where the way there is as clear. */
const ITEM_SIGHT = 22;
/** Clearance, in units, below which a bot jumps or fires its jetpack. */
const DANGER = 1.6;
/** Bots decide 20 times a second, which keeps long matches cheap for the host. */
const TICKS_PER_DECISION = 3;
/** Ghosts steer for a point this far in front of someone, to cut them off. */
const CUT_OFF = 7;
/** Chances per tick for a bot who is out, which make it choose within a second or so. */
const GHOST_CHANCE = 1 / 60;
const POWER_CHANCE = 1 / 90;
/** Bots notice only now and then that left has become right, or it wouldn't bother them at all. */
const MIRROR_SKILL = 0.75;

const up = new Vector3();
const forward = new Vector3();
const right = new Vector3();
const probe = new Vector3();
const previousUp = new Vector3();
const goal = new Vector3();

/** Looks a short way ahead along five steering options and takes the one with the most room. */
export class BotController implements Controller {
  private input: RiderInput = NEUTRAL_INPUT;
  private wait: number;

  constructor(slot: number) {
    // Spread the bots' decisions over different ticks.
    this.wait = slot % TICKS_PER_DECISION;
  }

  sample(entrant: Entrant, match: LocalMatch): RiderInput {
    if (!entrant.riding) return choose();
    if (this.wait > 0) {
      this.wait--;
      this.input = { ...this.input, jumpPressed: false, powerPressed: false };
    } else {
      this.wait = TICKS_PER_DECISION - 1;
      this.input = entrant.ghost ? hunt(entrant, match) : decide(entrant, match);
    }
    return this.input;
  }
}

/** Between coming back as a ghost and doing something to everyone. */
function choose(): RiderInput {
  return {
    ...NEUTRAL_INPUT,
    jumpPressed: Math.random() < GHOST_CHANCE,
    powerPressed: Math.random() < POWER_CHANCE,
  };
}

/** Chases whoever is nearest. */
function hunt(ghost: Entrant, match: LocalMatch): RiderInput {
  const { state } = ghost;
  let best = Infinity;
  goal.copy(state.pos);
  for (const { state: prey } of match.survivors) {
    const distance = prey.pos.distanceTo(state.pos);
    if (distance >= best) continue;
    best = distance;
    goal.copy(prey.pos).addScaledVector(prey.forward, CUT_OFF);
  }
  goal.sub(state.pos);
  const angle = Math.atan2(goal.dot(state.right), goal.dot(state.forward));
  const steer = clamp(angle * 1.6, -1, 1);
  const { lowWall } = lookAhead(ghost, match, steer, nearbyTrail(ghost, match));
  return { ...NEUTRAL_INPUT, steer, jumpPressed: state.grounded && lowWall };
}

function decide(bot: Entrant, match: LocalMatch): RiderInput {
  const obstacles = nearbyTrail(bot, match);
  const item = nearbyItem(bot, match);
  let steer = 0;
  let bestScore = -Infinity;
  let bestClearance = 0;
  let lowWallAhead = false;

  for (const option of STEER_OPTIONS) {
    const { clearance, lowWall } = lookAhead(bot, match, option, obstacles);
    if (option === 0) lowWallAhead = lowWall;
    // `probe` is now at the end of this option's path.
    const lure = item ? 1.5 - probe.distanceTo(item) / ITEM_SIGHT : 0;
    const score = lure + clearance + (1 - Math.abs(option)) * 0.16 + (Math.random() - 0.5) * 0.08;
    if (score > bestScore) {
      bestScore = score;
      bestClearance = clearance;
      steer = option;
    }
  }

  const { grounded, fuel, altitude } = bot.state;
  const inDanger = bestClearance < DANGER;
  const hopping = match.arena.planets.length > 1 && altitude < 10 && Math.random() < 0.03;
  const mirrored = match.effects.grip < 0 && Math.random() < MIRROR_SKILL;
  return {
    ...NEUTRAL_INPUT,
    steer: mirrored ? -steer : steer,
    jumpHeld: false,
    jumpPressed: grounded && (lowWallAhead || inDanger),
    jetHeld: !grounded && fuel > 15 && (inDanger || hopping),
  };
}

function nearbyItem(bot: Entrant, match: LocalMatch): Vector3 | null {
  let best = ITEM_SIGHT;
  let found: Vector3 | null = null;
  for (const { pos } of match.items.values()) {
    const distance = probe.fromArray(pos).distanceTo(bot.state.pos);
    if (distance >= best) continue;
    best = distance;
    found = goal.copy(probe);
  }
  return found;
}

function nearbyTrail(bot: Entrant, match: LocalMatch): TrailPoint[] {
  const reach = SIGHT + bot.fighter.runSpeed * LOOK_STEPS * LOOK_STEP_SECONDS;
  const found: TrailPoint[] = [];
  for (const other of match.entrants) {
    const isOwn = other === bot;
    if (isOwn && match.setup.rules.ownTrail === 'SAFE') continue;
    other.paths.forEach(({ points }, path) => {
      const end = points.length - 1 - (isOwn && path === other.path ? OWN_TRAIL_SKIP : 0);
      for (let i = 0; i < end; i += 2) {
        if (points[i].pos.distanceToSquared(bot.state.pos) < reach * reach) found.push(points[i]);
      }
    });
  }
  return found;
}

function lookAhead(
  bot: Entrant,
  match: LocalMatch,
  steer: number,
  obstacles: readonly TrailPoint[],
): { clearance: number; lowWall: boolean } {
  const { state, fighter } = bot;
  const planet = match.arena.planets[state.planet];
  const turn = steer * fighter.turnSpeed * LOOK_STEP_SECONDS;
  const advance = (fighter.runSpeed * LOOK_STEP_SECONDS) / planet.radius;
  let clearance = SIGHT;
  let lowWall = false;
  up.copy(state.up);
  forward.copy(state.forward);
  right.copy(state.right);

  for (let step = 0; step < LOOK_STEPS; step++) {
    forward.multiplyScalar(Math.cos(turn)).addScaledVector(right, Math.sin(turn));
    orthonormalize(up, forward, right);
    previousUp.copy(up);
    up.multiplyScalar(Math.cos(advance)).addScaledVector(forward, Math.sin(advance));
    forward.multiplyScalar(Math.cos(advance)).addScaledVector(previousUp, -Math.sin(advance));
    orthonormalize(up, forward, right);

    probe.copy(planet.center).addScaledVector(up, planet.radius + state.altitude + 0.6);
    for (const hazard of match.hazards.values()) {
      if (hazard.planet !== planet.index || hazard.kind !== 'LAVA') continue;
      const distance = Math.max(0, distanceToHazard(hazard, up, planet.radius)) + 0.4;
      if (distance < clearance) clearance = distance;
      // Only jump over something that is there already.
      if (step < 3 && distance < 1.4 && hazard.from <= match.clock) lowWall = true;
    }
    for (const point of obstacles) {
      const distance = probe.distanceTo(point.pos);
      if (distance < clearance) clearance = distance;
      if (step < 4 && distance < 1.85 && point.altitude < state.altitude + 1.15) lowWall = true;
    }
  }
  return { clearance, lowWall };
}
