import { Vector3 } from 'three';
import {
  CALLOUT_COOLDOWN,
  GRACE_SECONDS,
  HEAD_ON_DISTANCE,
  SLOW_MOTION_SPEED,
  TICK,
  TRAIL_FADE_SECONDS,
} from '../config/tuning';
import { touchTrail } from './collision';
import { Match, type Entrant } from './match';
import { NEUTRAL_INPUT, stepRider, type RiderInput } from './rider';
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

/** Runs the rules of a round on this device: solo, split screen, or as the host of a LAN room. */
export class LocalMatch extends Match {
  /** Lets the host pass new trail points on to guests. */
  onTrailPoint: (slot: number, point: TrailPoint) => void = () => undefined;
  private readonly riders: Runtime[];
  private accumulator = 0;
  private grace = GRACE_SECONDS;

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

  private callout(rider: Runtime, text: string, under: boolean): void {
    if (rider.calloutCooldown > 0) return;
    rider.calloutCooldown = CALLOUT_COOLDOWN;
    this.onEvent({ kind: 'callout', slot: rider.entrant.slot, text, under });
  }

  private resolveCrashes(): void {
    const crashes = [...this.headOnCrashes()];
    for (const rider of this.riders) {
      if (!rider.entrant.alive || crashes.some((c) => c.victim === rider.entrant)) continue;
      const crash = this.trailCrash(rider);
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
