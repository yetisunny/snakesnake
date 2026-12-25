import { Vector3 } from 'three';
import { FIGHTERS, type Fighter } from '../config/fighters';
import {
  HAZARD_CHARGE_SECONDS,
  HAZARD_RIDER_GAP,
  HAZARD_WARNING_SECONDS,
  MAX_HAZARDS,
  type HazardKind,
} from '../config/hazards';
import type { PowerUp } from '../config/powerUps';
import {
  COUNT_FROM,
  COUNT_LEAD_SECONDS,
  COUNT_SECONDS,
  HIT_STOP_SECONDS,
  SLOW_MOTION_SECONDS,
  TRAIL_HEIGHT,
} from '../config/tuning';
import { createArena, spawnPoints, type Arena } from './arena';
import { distanceToHazard, type HazardSetup, type HazardShape } from './hazards';
import { safeNormalize } from './math';
import { RiderState, type RiderWorld } from './rider';
import type { EntrantSetup, RoundSetup } from './rules';
import { TrailPath } from './trail';

export type MatchPhase = 'COUNTDOWN' | 'PLAYING' | 'HIT_STOP' | 'SLOW_MOTION' | 'OVER';

/** A power-up lying in the arena, in a form that can be sent to guests. */
export interface ItemSetup {
  id: number;
  power: PowerUp;
  pos: [x: number, y: number, z: number];
  /** Match clock at which it disappears. */
  until: number;
}

/** Things worth a sound, an effect or a line on screen. */
export type MatchEvent =
  | { kind: 'count'; n: number }
  | { kind: 'go' }
  | { kind: 'jump'; slot: number }
  | { kind: 'land'; slot: number }
  | { kind: 'capture'; slot: number }
  | { kind: 'callout'; slot: number; text: string; under: boolean }
  | { kind: 'spawn'; item: ItemSetup }
  | { kind: 'pickup'; slot: number; id: number; power: PowerUp }
  | { kind: 'hazard'; hazard: HazardSetup }
  /** The warning of a hazard is over. Every device notices this by itself. */
  | { kind: 'erupt'; hazard: HazardSetup }
  | { kind: 'crash'; slot: number; by: number | null; text: string }
  | { kind: 'finish'; winner: number | null; text: string }
  | { kind: 'over' };

/** One rider taking part in a round. */
export class Entrant {
  readonly slot: number;
  readonly name: string;
  readonly fighter: Fighter;
  readonly state = new RiderState();
  readonly trail = new TrailPath();
  alive = true;
  /** Where to draw the rider in this frame. It lies between two ticks, so motion looks smooth. */
  readonly pose = { pos: new Vector3(), up: new Vector3(), forward: new Vector3() };

  constructor(setup: EntrantSetup) {
    this.slot = setup.slot;
    this.name = setup.name;
    this.fighter = FIGHTERS[setup.fighter % FIGHTERS.length];
  }

  /** The point on the rider's back where the trail comes out. */
  trailAnchor(target: Vector3): Vector3 {
    return target.copy(this.state.pos).addScaledVector(this.state.up, TRAIL_HEIGHT);
  }
}

const anchor = new Vector3();
const spot = new Vector3();
const along = new Vector3();

/**
 * A round in progress. `LocalMatch` runs the rules; `RemoteMatch` follows a host over the network.
 * Rendering, sound and the HUD only use this class, so they work the same for both.
 */
export abstract class Match {
  readonly arena: Arena;
  readonly entrants: readonly Entrant[];
  /** Power-ups waiting to be picked up, by id. */
  readonly items = new Map<number, ItemSetup>();
  /** What spectators have done to the ground, by id. */
  readonly hazards = new Map<number, HazardSetup>();
  /** Match clock at which each spectator may do something again. */
  private readonly chargedAt = new Map<number, number>();
  phase: MatchPhase = 'COUNTDOWN';
  /** Seconds since the round started. Stops during a pause. */
  clock = 0;
  onEvent: (event: MatchEvent) => void = () => undefined;
  private timer = COUNT_LEAD_SECONDS + COUNT_FROM * COUNT_SECONDS;
  private lastCount = COUNT_FROM + 1;

  constructor(readonly setup: RoundSetup) {
    this.arena = createArena(setup.arena);
    this.entrants = setup.entrants.map((entrant) => new Entrant(entrant));
    const spawns = spawnPoints(this.arena, this.entrants.length);
    this.entrants.forEach((entrant, i) => {
      entrant.state.spawn(spawns[i], entrant.fighter, this.arena.planets.length);
      const { pos, up, forward } = entrant.state;
      entrant.pose.pos.copy(pos);
      entrant.pose.up.copy(up);
      entrant.pose.forward.copy(forward);
    });
  }

  entrant(slot: number): Entrant | undefined {
    return this.entrants.find((e) => e.slot === slot);
  }

  get survivors(): Entrant[] {
    return this.entrants.filter((e) => e.alive);
  }

  /** Moves the round forward by `dt` seconds of real time. */
  advance(dt: number): void {
    switch (this.phase) {
      case 'COUNTDOWN':
        this.timer -= dt;
        if (this.timer <= 0) this.go();
        else this.countTo(Math.ceil(this.timer / COUNT_SECONDS));
        break;
      case 'PLAYING':
        this.advanceHazards(dt);
        this.play(dt);
        for (const { id, until } of this.items.values()) {
          if (until <= this.clock) this.items.delete(id);
        }
        break;
      case 'HIT_STOP':
        this.timer -= dt;
        if (this.timer <= 0) {
          this.phase = 'SLOW_MOTION';
          this.timer = SLOW_MOTION_SECONDS;
        }
        break;
      case 'SLOW_MOTION':
        this.clock += dt;
        this.coast(dt);
        this.timer -= dt;
        if (this.timer <= 0) {
          this.phase = 'OVER';
          this.onEvent({ kind: 'over' });
        }
        break;
      case 'OVER':
        break;
    }
  }

  /** Runs while riders are in control. */
  protected abstract play(dt: number): void;
  /** Runs after the round is decided. `dt` is real time; the riders move in slow motion. */
  protected abstract coast(dt: number): void;

  protected go(): void {
    this.phase = 'PLAYING';
    this.onEvent({ kind: 'go' });
  }

  protected finish(winner: number | null, text: string): void {
    this.phase = 'HIT_STOP';
    this.timer = HIT_STOP_SECONDS;
    this.onEvent({ kind: 'finish', winner, text });
  }

  /** From 0 to 1, which means that this spectator can place a hazard. */
  charge(slot: number): number {
    const wait = (this.chargedAt.get(slot) ?? 0) - this.clock;
    return Math.min(1, 1 - wait / HAZARD_CHARGE_SECONDS);
  }

  canPlaceHazard(slot: number): boolean {
    return (
      this.phase === 'PLAYING' &&
      this.entrant(slot)?.alive === false &&
      this.charge(slot) >= 1 &&
      this.hazards.size < MAX_HAZARDS
    );
  }

  /** A crack runs across the path of whoever is nearest; for the rest the direction is no matter. */
  hazardShape(kind: HazardKind, planet: number, up: Vector3): HazardShape {
    const { center, radius } = this.arena.planets[planet];
    spot.copy(center).addScaledVector(up, radius);
    let best = Infinity;
    along.set(0, 0, 0);
    for (const { state } of this.survivors) {
      const distance = state.pos.distanceTo(spot);
      if (distance >= best) continue;
      best = distance;
      along.crossVectors(state.forward, up);
      if (along.lengthSq() < 0.01) along.crossVectors(state.right, up);
    }
    return { kind, planet, up: up.toArray(), along: safeNormalize(along).toArray() };
  }

  /** Why a hazard can't be here, for the person who is aiming, or null if it can. */
  hazardProblem(kind: HazardKind, planet: number, up: Vector3): string | null {
    const shape = this.hazardShape(kind, planet, up);
    const { radius } = this.arena.planets[planet];
    const tooClose = this.survivors.some(
      ({ state }) =>
        state.planet === planet && distanceToHazard(shape, state.up, radius) < HAZARD_RIDER_GAP,
    );
    return tooClose ? 'Too close to a player' : null;
  }

  /** Asks for a hazard around the point of a planet's surface in the direction `up`. */
  abstract placeHazard(slot: number, kind: HazardKind, planet: number, up: Vector3): void;

  /** Runs when the warning of a hazard ends. */
  protected abstract onErupt(hazard: HazardSetup): void;

  private advanceHazards(dt: number): void {
    const before = this.clock;
    this.clock += dt;
    for (const hazard of this.hazards.values()) {
      if (hazard.until <= this.clock) this.hazards.delete(hazard.id);
      if (hazard.from <= before || hazard.from > this.clock) continue;
      this.onErupt(hazard);
      this.onEvent({ kind: 'erupt', hazard });
    }
  }

  /** The part of an event that host and guests carry out alike. */
  protected applyEvent(event: MatchEvent): void {
    if (event.kind === 'hazard') {
      const { hazard } = event;
      if (!this.arena.planets.at(hazard.planet)) return;
      this.hazards.set(hazard.id, hazard);
      const placed = hazard.from - HAZARD_WARNING_SECONDS;
      this.chargedAt.set(hazard.slot, placed + HAZARD_CHARGE_SECONDS);
    }
    if (event.kind === 'spawn') this.items.set(event.item.id, event.item);
    if (event.kind === 'pickup') this.items.delete(event.id);
  }

  protected startTrails(): void {
    for (const entrant of this.entrants) {
      const { up, forward } = entrant.state;
      entrant.trail.start(entrant.trailAnchor(anchor), up, forward, 0);
    }
  }

  protected worldFor(entrant: Entrant): RiderWorld {
    return {
      arena: this.arena,
      fighter: entrant.fighter,
      fuelRule: this.setup.rules.fuel,
      ground: this,
    };
  }

  private countTo(n: number): void {
    if (n >= this.lastCount) return;
    this.lastCount = n;
    this.onEvent({ kind: 'count', n });
  }
}
