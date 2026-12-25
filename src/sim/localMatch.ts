import { Vector3 } from 'three';
import { HAZARDS, HAZARD_WARNING_SECONDS, METEOR_POWER, type HazardKind } from '../config/hazards';
import {
  BOOST_SECONDS,
  FIRST_ITEM_SECONDS,
  ITEM_HEIGHT,
  ITEM_INTERVAL_SECONDS,
  ITEM_LIFETIME_SECONDS,
  ITEM_RIDER_GAP,
  ITEM_TRAIL_GAP,
  MAX_ITEMS,
  PICKUP_DISTANCE,
} from '../config/powerUps';
import {
  CALLOUT_COOLDOWN,
  GRACE_SECONDS,
  HEAD_ON_DISTANCE,
  SLOW_MOTION_SPEED,
  TICK,
  TRAIL_FADE_SECONDS,
} from '../config/tuning';
import { touchTrail } from './collision';
import { deadlyHeight, deathBy, distanceToHazard, type HazardSetup } from './hazards';
import { Match, type Entrant, type MatchEvent } from './match';
import { knock, NEUTRAL_INPUT, stepRider, type RiderInput } from './rider';
import type { RoundSetup } from './rules';
import type { TrailPoint } from './trail';

/** Decides what a rider does: a person on this device, a bot, or a guest over the network. */
export interface Controller {
  /** Called once per tick. */
  sample(entrant: Entrant, match: LocalMatch): RiderInput;
}

interface Crash {
  victim: Entrant;
  by: number | null;
  text: string;
}

interface Runtime {
  entrant: Entrant;
  controller: Controller;
  input: RiderInput;
  /** State at the previous tick, to draw positions in between. */
  previous: { pos: Vector3; up: Vector3; forward: Vector3 };
  calloutCooldown: number;
}

const anchor = new Vector3();
const spot = new Vector3();
const chest = new Vector3();
const away = new Vector3();
/** Places to try for a new item before giving up until the next time. */
const SPOT_ATTEMPTS = 12;

/** Runs the rules of a round on this device: solo, split screen, or as the host of a LAN room. */
export class LocalMatch extends Match {
  /** Lets the host pass new trail points on to guests. */
  onTrailPoint: (slot: number, point: TrailPoint) => void = () => undefined;
  private readonly riders: Runtime[];
  private accumulator = 0;
  private grace = GRACE_SECONDS;
  private nextItem = FIRST_ITEM_SECONDS;
  private lastItemId = 0;
  private lastHazardId = 0;

  constructor(setup: RoundSetup, controllerFor: (slot: number) => Controller) {
    super(setup);
    this.startTrails();
    this.riders = this.entrants.map((entrant) => ({
      entrant,
      controller: controllerFor(entrant.slot),
      input: NEUTRAL_INPUT,
      previous: {
        pos: entrant.state.pos.clone(),
        up: entrant.state.up.clone(),
        forward: entrant.state.forward.clone(),
      },
      calloutCooldown: 0,
    }));
  }

  protected override play(dt: number): void {
    this.run(dt, () => {
      for (const rider of this.riders) {
        if (rider.entrant.alive) rider.input = rider.controller.sample(rider.entrant, this);
      }
      this.tick();
      this.grace -= TICK;
      if (this.setup.rules.powerUps === 'ON') this.updateItems();
      if (this.grace <= 0) this.resolveCrashes();
      return this.phase === 'PLAYING';
    });
  }

  protected override coast(dt: number): void {
    this.run(dt * SLOW_MOTION_SPEED, () => {
      for (const rider of this.riders) rider.input = { ...rider.input, jumpPressed: false };
      this.tick();
      return true;
    });
  }

  private run(dt: number, step: () => boolean): void {
    this.accumulator += dt;
    while (this.accumulator >= TICK) {
      this.accumulator -= TICK;
      if (!step()) break;
    }
    const blend = Math.min(1, this.accumulator / TICK);
    for (const { entrant, previous } of this.riders) {
      if (!entrant.alive) continue;
      entrant.pose.pos.lerpVectors(previous.pos, entrant.state.pos, blend);
      entrant.pose.up.lerpVectors(previous.up, entrant.state.up, blend).normalize();
      entrant.pose.forward.lerpVectors(previous.forward, entrant.state.forward, blend).normalize();
    }
  }

  private tick(): void {
    const fading = this.setup.rules.trails === 'FADING';
    for (const rider of this.riders) {
      const { entrant, previous } = rider;
      if (fading) entrant.trail.prune(this.clock - TRAIL_FADE_SECONDS);
      if (!entrant.alive) continue;

      const { state, slot } = entrant;
      previous.pos.copy(state.pos);
      previous.up.copy(state.up);
      previous.forward.copy(state.forward);
      rider.calloutCooldown = Math.max(0, rider.calloutCooldown - TICK);
      stepRider(state, rider.input, TICK, this.worldFor(entrant), (event) => {
        this.onEvent({ kind: event.kind, slot });
        if (event.kind === 'capture') {
          this.callout(rider, `GRAVITY LOCK: ${event.planet.name}`, false);
        }
      });
      const point = entrant.trail.extend(
        entrant.trailAnchor(anchor),
        state.up,
        state.altitude,
        this.clock,
      );
      if (point) this.onTrailPoint(slot, point);
    }
  }

  // --- Power-ups ---

  private updateItems(): void {
    for (const entrant of this.survivors) this.pickUp(entrant);
    this.nextItem -= TICK;
    if (this.nextItem > 0) return;
    this.nextItem = ITEM_INTERVAL_SECONDS;
    if (this.items.size < MAX_ITEMS && this.findSpot()) {
      this.announce({
        kind: 'spawn',
        item: {
          id: ++this.lastItemId,
          power: 'BOOST',
          pos: spot.toArray(),
          until: this.clock + ITEM_LIFETIME_SECONDS,
        },
      });
    }
  }

  private pickUp({ slot, state }: Entrant): void {
    chest.copy(state.pos).addScaledVector(state.up, ITEM_HEIGHT);
    for (const { id, power, pos } of this.items.values()) {
      if (spot.fromArray(pos).distanceTo(chest) > PICKUP_DISTANCE) continue;
      state.boost = BOOST_SECONDS;
      this.announce({ kind: 'pickup', slot, id, power });
    }
  }

  private announce(event: MatchEvent): void {
    this.applyEvent(event);
    this.onEvent(event);
  }

  // --- Hazards ---

  override placeHazard(slot: number, kind: HazardKind, planet: number, up: Vector3): void {
    if (!this.canPlaceHazard(slot) || !this.arena.planets.at(planet)) return;
    if (this.hazardProblem(kind, planet, up) !== null) return;
    const from = this.clock + HAZARD_WARNING_SECONDS;
    this.announce({
      kind: 'hazard',
      hazard: {
        id: ++this.lastHazardId,
        slot,
        ...this.hazardShape(kind, planet, up),
        from,
        until: from + HAZARDS[kind].seconds,
      },
    });
  }

  protected override onErupt(hazard: HazardSetup): void {
    if (hazard.kind !== 'METEOR') return;
    const { radius } = this.arena.planets[hazard.planet];
    for (const { state, fighter } of this.survivors) {
      if (state.planet !== hazard.planet || state.altitude > 4) continue;
      if (distanceToHazard(hazard, state.up, radius) > 0) continue;
      knock(
        state,
        fighter,
        away.copy(state.up).sub(spot.fromArray(hazard.up)).normalize(),
        METEOR_POWER,
      );
    }
  }

  private hazardCrash({ entrant: victim }: Runtime): Crash | null {
    const { state } = victim;
    for (const hazard of this.hazards.values()) {
      if (hazard.planet !== state.planet || hazard.from > this.clock) continue;
      const owner = this.entrant(hazard.slot)?.name ?? '';
      const text = deathBy(hazard, victim.name, owner);
      if (!text || state.altitude > deadlyHeight(hazard)) continue;
      const { radius } = this.arena.planets[hazard.planet];
      if (distanceToHazard(hazard, state.up, radius) < 0) return { victim, by: hazard.slot, text };
    }
    return null;
  }

  /** Puts `spot` on a random free piece of ground. */
  private findSpot(): boolean {
    const { planets } = this.arena;
    for (let i = 0; i < SPOT_ATTEMPTS; i++) {
      const planet = planets[Math.floor(Math.random() * planets.length)];
      spot
        .randomDirection()
        .multiplyScalar(planet.radius + ITEM_HEIGHT)
        .add(planet.center);
      const free = this.entrants.every(
        ({ alive, state, trail }) =>
          (!alive || state.pos.distanceTo(spot) > ITEM_RIDER_GAP) &&
          trail.points.every(({ pos }) => pos.distanceToSquared(spot) > ITEM_TRAIL_GAP ** 2),
      );
      if (free) return true;
    }
    return false;
  }

  private callout(rider: Runtime, text: string, under: boolean): void {
    if (rider.calloutCooldown > 0) return;
    rider.calloutCooldown = CALLOUT_COOLDOWN;
    this.onEvent({ kind: 'callout', slot: rider.entrant.slot, text, under });
  }

  private resolveCrashes(): void {
    const crashes = [...this.headOnCrashes()];
    for (const rider of this.riders) {
      if (!rider.entrant.alive || crashes.some((c) => c.victim === rider.entrant)) continue;
      const crash = this.trailCrash(rider) ?? this.hazardCrash(rider);
      if (crash) crashes.push(crash);
    }
    if (crashes.length === 0) return;

    // Everyone who crashes in this tick is out before the first event, so none outlives another.
    const out = crashes.filter(({ victim }) => {
      const wasAlive = victim.alive;
      victim.alive = false;
      return wasAlive;
    });
    for (const { victim, by, text } of out) {
      this.onEvent({ kind: 'crash', slot: victim.slot, by, text });
    }

    const { survivors } = this;
    if (survivors.length > 1) return;
    if (survivors.length === 0) {
      this.finish(null, 'All remaining riders crashed simultaneously!');
    } else {
      const [winner] = survivors;
      this.finish(winner.slot, `${winner.name} (${winner.fighter.name}) is the Last One Standing!`);
    }
  }

  private *headOnCrashes(): Generator<Crash> {
    const { survivors } = this;
    for (const a of survivors) {
      for (const b of survivors) {
        if (a === b || a.state.pos.distanceTo(b.state.pos) >= HEAD_ON_DISTANCE) continue;
        yield { victim: a, by: null, text: `${a.name} collided head-on with ${b.name}!` };
      }
    }
  }

  private trailCrash(rider: Runtime): Crash | null {
    const victim = rider.entrant;
    for (const other of this.entrants) {
      const isOwn = other === victim;
      if (isOwn && this.setup.rules.ownTrail === 'SAFE') continue;
      const contact = touchTrail(victim.state, other.trail, isOwn, this.arena);
      if (contact.hit) {
        return isOwn
          ? {
              victim,
              by: null,
              text: `${victim.name} (${victim.fighter.name}) hit their own trail!`,
            }
          : { victim, by: other.slot, text: `${victim.name} crashed into ${other.name}'s trail!` };
      }
      if (contact.nearMiss === 'under') this.callout(rider, 'UNDERPASS!', true);
      else if (contact.nearMiss === 'over') this.callout(rider, 'CLEARED!', false);
    }
    return null;
  }
}
