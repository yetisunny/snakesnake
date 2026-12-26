import { Vector3 } from 'three';
import {
  CHAOS,
  CHAOS_KINDS,
  CHAOS_WARNING_SECONDS,
  SNAG_SECONDS,
  GHOST_HARMLESS_SECONDS,
  MOON_KICK,
  QUAKE_POWER,
  type ChaosKind,
} from '../config/ghosts';
import {
  LAVA_HEIGHT,
  METEOR_INTERVAL,
  METEOR_POWER,
  METEOR_REACH,
  METEOR_SECONDS,
  METEORS,
  type HazardKind,
} from '../config/hazards';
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
} from '../config/tuning';
import { CRASH_ACTS } from '../config/crashes';
import { touchTrail } from './collision';
import type { ChaosSetup } from './chaos';
import { PATHS, type Entrant } from './entrant';
import { distanceToHazard, type HazardSetup } from './hazards';
import { shuffled } from './math';
import { Match, type MatchEvent } from './match';
import { knock, NEUTRAL_INPUT, stepRider, type RiderInput } from './rider';
import { RoundStats } from './roundStats';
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
  /** Whether a ghost did it, who comes back to life for that. */
  haunted?: boolean;
  /** Whether it was their own trail. */
  own?: boolean;
}

interface Runtime {
  entrant: Entrant;
  controller: Controller;
  input: RiderInput;
  /** State at the previous tick, to draw positions in between. */
  previous: { pos: Vector3; up: Vector3; forward: Vector3 };
  calloutCooldown: number;
}

/** Goes on in the next round, so that all of them are seen once before any comes back. */
let upcomingActs: number[] = [];

function nextAct(): number {
  if (upcomingActs.length === 0) upcomingActs = shuffled([...Array(CRASH_ACTS).keys()]);
  return upcomingActs.pop() ?? 0;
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
  onTrailPoint: (slot: number, path: number, point: TrailPoint) => void = () => undefined;
  private readonly riders: Runtime[];
  private accumulator = 0;
  private grace = GRACE_SECONDS;
  private nextItem = FIRST_ITEM_SECONDS;
  private lastItemId = 0;
  private lastChaosId = 0;
  private readonly stats = new RoundStats();
  /** Everyone gets a different one. */
  private readonly powers = shuffled(CHAOS_KINDS);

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
        const { entrant } = rider;
        rider.input = rider.controller.sample(entrant, this);
        if (!entrant.riding) this.choose(rider);
      }
      this.tick();
      for (const entrant of this.survivors) this.stats.watch(entrant, TICK);
      this.grace -= TICK;
      if (this.setup.rules.powerUps === 'ON') this.updateItems();
      if (this.grace <= 0) this.resolveCrashes();
      return this.phase === 'PLAYING';
    });
  }

  protected override coast(dt: number): void {
    this.run(dt * SLOW_MOTION_SPEED, () => {
      for (const rider of this.riders) {
        rider.input = { ...rider.input, jumpPressed: false, powerPressed: false };
      }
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
      if (!entrant.riding) continue;
      entrant.pose.pos.lerpVectors(previous.pos, entrant.state.pos, blend);
      entrant.pose.up.lerpVectors(previous.up, entrant.state.up, blend).normalize();
      entrant.pose.forward.lerpVectors(previous.forward, entrant.state.forward, blend).normalize();
    }
  }

  private tick(): void {
    this.pruneTrails();
    for (const rider of this.riders) {
      const { entrant, previous } = rider;
      if (!entrant.riding) continue;

      const { state, slot } = entrant;
      previous.pos.copy(state.pos);
      previous.up.copy(state.up);
      previous.forward.copy(state.forward);
      rider.calloutCooldown = Math.max(0, rider.calloutCooldown - TICK);
      stepRider(state, rider.input, TICK, this.worldFor(entrant), (event) => {
        this.onEvent({ kind: event.kind, slot });
        if (entrant.alive && event.kind === 'jump') this.stats.add('JUMPS', slot);
        if (entrant.alive && event.kind === 'capture') this.stats.add('TOURIST', slot);
        if (event.kind === 'capture') {
          this.callout(rider, `GRAVITY LOCK: ${event.planet.name}`, null);
        }
      });
      // It starts right in the trail that it crashed into, so that one doesn't count yet either.
      if (entrant.ghost && this.clock < entrant.since + GHOST_HARMLESS_SECONDS) continue;
      if (entrant.ghost) this.snag(entrant);
      const point = entrant.trail.extend(
        entrant.trailAnchor(anchor),
        state.up,
        state.altitude,
        this.clock,
      );
      if (point) this.onTrailPoint(slot, entrant.path, point);
    }
  }

  /** Ghosts survive a trail, but they had better jump over it. */
  private snag(ghost: Entrant): void {
    const { state, slot } = ghost;
    const touches = this.entrants.some(({ paths }) =>
      paths.some((path) => path !== ghost.trail && touchTrail(state, path, false, this.arena).hit),
    );
    if (!touches) return;
    if (state.snag === 0) this.onEvent({ kind: 'snag', slot });
    state.snag = SNAG_SECONDS;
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

  // --- Those who are out ---

  /** Someone who is out becomes a ghost with jump, or uses their power and stays out. */
  private choose(rider: Runtime): void {
    const { entrant, input } = rider;
    const { slot } = entrant;
    if (entrant.charge(this.clock) < 1) return;
    if (!entrant.power) {
      const power = this.powers.pop();
      if (power) this.announce({ kind: 'offer', slot, power });
    } else if (input.jumpPressed) {
      // This press has done its work, so the ghost doesn't also start with a jump.
      rider.input = { ...input, jumpPressed: false };
      this.announce({ kind: 'ghost', slot });
    } else if (input.powerPressed) {
      this.unleash(slot, entrant.power);
    }
  }

  private unleash(slot: number, power: ChaosKind): void {
    const from = this.clock + CHAOS_WARNING_SECONDS;
    const until = from + CHAOS[power].seconds;
    const id = ++this.lastChaosId;
    this.stats.add('CHAOS', slot);
    this.announce({ kind: 'chaos', chaos: { id, kind: power, slot, from, until } });
    if (power === 'METEORS') this.launchMeteors(slot, from);
    if (power === 'LAVA') {
      for (const { index } of this.arena.planets) {
        this.addHazard('LAVA', slot, index, spot.randomDirection(), from, until);
      }
    }
  }

  /** Half of them come down where someone is about to be, the others anywhere. */
  private launchMeteors(slot: number, from: number): void {
    const { planets } = this.arena;
    const { survivors } = this;
    for (let i = 0; i < METEORS; i++) {
      const at = from + i * METEOR_INTERVAL;
      const target = i % 2 === 0 ? survivors.at((i / 2) % survivors.length) : undefined;
      let planet = Math.floor(Math.random() * planets.length);
      spot.randomDirection();
      if (target) {
        const { state, fighter } = target;
        planet = state.planet;
        const angle = (fighter.runSpeed * (at - this.clock)) / planets[planet].radius;
        spot
          .multiplyScalar(0.25)
          .addScaledVector(state.up, Math.cos(angle))
          .addScaledVector(state.forward, Math.sin(angle))
          .normalize();
      }
      this.addHazard('METEOR', slot, planet, spot, at, at + METEOR_SECONDS);
    }
  }

  private addHazard(
    kind: HazardKind,
    slot: number,
    planet: number,
    up: Vector3,
    from: number,
    until: number,
  ): void {
    const id = ++this.lastChaosId;
    const hazard = { id, kind, slot, planet, up: up.toArray(), from, until };
    this.announce({ kind: 'hazard', hazard });
  }

  protected override onErupt(hazard: HazardSetup): void {
    if (hazard.kind !== 'METEOR') return;
    const { radius } = this.arena.planets[hazard.planet];
    for (const { state, fighter } of this.survivors) {
      if (state.planet !== hazard.planet || state.altitude > METEOR_REACH) continue;
      if (distanceToHazard(hazard, state.up, radius) > 0) continue;
      away.copy(state.up).sub(spot.fromArray(hazard.up)).normalize();
      knock(state, fighter, away, METEOR_POWER);
    }
  }

  protected override onPulse({ kind }: ChaosSetup): void {
    if (kind !== 'MOON' && kind !== 'QUAKE') return;
    for (const { state, fighter } of this.survivors) {
      if (!state.grounded) continue;
      // The moon lifts people gently; a quake also throws them off course.
      away.copy(state.forward);
      if (kind === 'QUAKE')
        away.addScaledVector(state.right, Math.random() * 2.4 - 1.2).normalize();
      knock(state, fighter, away, kind === 'MOON' ? MOON_KICK : QUAKE_POWER);
    }
  }

  private lavaCrash({ entrant: victim }: Runtime): Crash | null {
    const { state } = victim;
    if (state.altitude > LAVA_HEIGHT) return null;
    for (const hazard of this.hazards.values()) {
      if (hazard.kind !== 'LAVA' || hazard.planet !== state.planet) continue;
      if (hazard.from > this.clock) continue;
      const { radius } = this.arena.planets[hazard.planet];
      if (distanceToHazard(hazard, state.up, radius) >= 0) continue;
      const owner = this.entrant(hazard.slot)?.name ?? '';
      const text = `${victim.name} burned in ${owner}'s lava!`;
      return { victim, by: hazard.slot, text, haunted: true };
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
        ({ alive, state, paths }) =>
          (!alive || state.pos.distanceTo(spot) > ITEM_RIDER_GAP) &&
          paths.every(({ points }) =>
            points.every(({ pos }) => pos.distanceToSquared(spot) > ITEM_TRAIL_GAP ** 2),
          ),
      );
      if (free) return true;
    }
    return false;
  }

  private callout(rider: Runtime, text: string, pass: 'under' | 'over' | null): void {
    if (rider.calloutCooldown > 0) return;
    rider.calloutCooldown = CALLOUT_COOLDOWN;
    if (pass) this.stats.add('PASSES', rider.entrant.slot);
    this.onEvent({ kind: 'callout', slot: rider.entrant.slot, text, pass });
  }

  private resolveCrashes(): void {
    const crashes = [...this.headOnCrashes()];
    for (const rider of this.riders) {
      const { entrant } = rider;
      if (!entrant.alive || entrant.isSafe(this.clock)) continue;
      if (crashes.some(({ victim }) => victim === entrant)) continue;
      const crash = this.trailCrash(rider) ?? this.lavaCrash(rider);
      if (crash) crashes.push(crash);
    }
    if (crashes.length === 0) return;

    // Everyone who crashes in this tick is out before the first event, so none outlives another.
    const out = crashes.filter(({ victim }) => {
      const wasAlive = victim.alive;
      victim.crash(this.clock);
      return wasAlive;
    });
    for (const { victim, by, text, haunted, own } of out) {
      this.stats.crashed(victim.slot, this.clock);
      if (own) this.stats.add('SELF', victim.slot);
      if (haunted && by !== null && this.entrant(by)?.ghost) this.stats.add('GHOST', by);
      this.onEvent({ kind: 'crash', slot: victim.slot, by, text, act: nextAct() });
    }

    const { survivors } = this;
    if (survivors.length > 1) {
      this.reviveGhosts(out);
      return;
    }
    if (survivors.length === 0) {
      this.finish(null, 'All remaining riders crashed simultaneously!', this.stats.awards());
    } else {
      const [winner] = survivors;
      this.finish(
        winner.slot,
        `${winner.name} (${winner.fighter.name}) is the Last One Standing!`,
        this.stats.awards(),
      );
    }
  }

  /** Not once the last two are left, or a round might never end. */
  private reviveGhosts(crashes: readonly Crash[]): void {
    for (const { by, haunted } of crashes) {
      const ghost = haunted && by !== null ? this.entrant(by) : undefined;
      if (!ghost?.ghost) continue;
      this.stats.add('BACK', ghost.slot);
      this.announce({ kind: 'revive', slot: ghost.slot });
    }
  }

  private *headOnCrashes(): Generator<Crash> {
    const survivors = this.survivors.filter((entrant) => !entrant.isSafe(this.clock));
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
      for (const [i, path] of other.paths.entries()) {
        if (path.points.length < 2) continue;
        const contact = touchTrail(victim.state, path, isOwn && i === other.path, this.arena);
        if (contact.hit) return trailCrashOf(victim, other, i === PATHS.GHOST);
        if (contact.nearMiss === 'under') this.callout(rider, 'UNDERPASS!', 'under');
        else if (contact.nearMiss === 'over') this.callout(rider, 'CLEARED!', 'over');
      }
    }
    return null;
  }
}

function trailCrashOf(victim: Entrant, other: Entrant, haunted: boolean): Crash {
  if (other === victim) {
    const text = `${victim.name} (${victim.fighter.name}) hit their own trail!`;
    return { victim, by: null, text, own: true };
  }
  const text = haunted
    ? `${victim.name} was caught by ${other.name}'s ghost!`
    : `${victim.name} crashed into ${other.name}'s trail!`;
  return { victim, by: other.slot, text, haunted };
}
