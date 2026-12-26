import { Vector3 } from 'three';
import { GHOST_TRAIL_SECONDS, type ChaosKind } from '../config/ghosts';
import type { PowerUp } from '../config/powerUps';
import {
  COUNT_FROM,
  COUNT_LEAD_SECONDS,
  COUNT_SECONDS,
  HIT_STOP_SECONDS,
  SLOW_MOTION_SECONDS,
  TRAIL_FADE_SECONDS,
} from '../config/tuning';
import { createArena, spawnPoints, type Arena } from './arena';
import { effectsAt, GHOST_EFFECTS, pulsesOf, type ChaosSetup, type Effects } from './chaos';
import { Entrant, PATHS } from './entrant';
import type { HazardSetup } from './hazards';
import type { RiderWorld } from './rider';
import type { Award } from './roundStats';
import type { RoundSetup } from './rules';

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
  | { kind: 'callout'; slot: number; text: string; pass: 'under' | 'over' | null }
  | { kind: 'spawn'; item: ItemSetup }
  | { kind: 'pickup'; slot: number; id: number; power: PowerUp }
  | { kind: 'hazard'; hazard: HazardSetup }
  /** A hazard starts to work. Every device notices this and the next one by itself. */
  | { kind: 'erupt'; hazard: HazardSetup }
  /** A chaos starts, or the ground jumps again during a quake. */
  | { kind: 'pulse'; chaos: ChaosSetup }
  /** Someone who is out may choose: become a ghost, or do this to everyone. */
  | { kind: 'offer'; slot: number; power: ChaosKind }
  | { kind: 'ghost'; slot: number }
  /** A ghost went through a trail, which slows it down. */
  | { kind: 'snag'; slot: number }
  | { kind: 'revive'; slot: number }
  | { kind: 'chaos'; chaos: ChaosSetup }
  /** `act` is the number of the animation, so that everyone sees the same. */
  | { kind: 'crash'; slot: number; by: number | null; text: string; act: number }
  | { kind: 'finish'; winner: number | null; text: string; awards: Award[] }
  | { kind: 'over' };

const anchor = new Vector3();

/**
 * A round in progress. `LocalMatch` runs the rules; `RemoteMatch` follows a host over the network.
 * Rendering, sound and the HUD only use this class, so they work the same for both.
 */
export abstract class Match {
  readonly arena: Arena;
  readonly entrants: readonly Entrant[];
  /** Power-ups waiting to be picked up, by id. */
  readonly items = new Map<number, ItemSetup>();
  /** Silly prizes, known once the round is decided. */
  awards: readonly Award[] = [];
  /** What ghosts have done to everyone, by id. */
  readonly chaos = new Map<number, ChaosSetup>();
  /** Dangers on the ground, by id. */
  readonly hazards = new Map<number, HazardSetup>();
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

  /** How moving differs from normal now, for everyone who is alive. */
  get effects(): Effects {
    return effectsAt(this.clock, this.chaos.values());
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
        this.advanceChaos(dt);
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

  protected finish(winner: number | null, text: string, awards: Award[]): void {
    this.awards = awards;
    this.phase = 'HIT_STOP';
    this.timer = HIT_STOP_SECONDS;
    this.onEvent({ kind: 'finish', winner, text, awards });
  }

  /** Moves the riders that a hazard hits when it starts. */
  protected abstract onErupt(hazard: HazardSetup): void;
  /** Moves the riders when a chaos starts, or when the ground jumps. */
  protected abstract onPulse(chaos: ChaosSetup): void;

  private advanceChaos(dt: number): void {
    const before = this.clock;
    this.clock += dt;
    const isNow = (time: number) => time > before && time <= this.clock;
    for (const hazard of this.hazards.values()) {
      if (hazard.until <= this.clock) this.hazards.delete(hazard.id);
      if (!isNow(hazard.from)) continue;
      this.onErupt(hazard);
      this.onEvent({ kind: 'erupt', hazard });
    }
    for (const chaos of this.chaos.values()) {
      if (chaos.until <= this.clock) this.chaos.delete(chaos.id);
      for (const time of pulsesOf(chaos)) {
        if (!isNow(time)) continue;
        this.onPulse(chaos);
        this.onEvent({ kind: 'pulse', chaos });
      }
    }
  }

  /** The part of an event that host and guests carry out alike. */
  protected applyEvent(event: MatchEvent): void {
    switch (event.kind) {
      case 'spawn':
        this.items.set(event.item.id, event.item);
        break;
      case 'pickup':
        this.items.delete(event.id);
        break;
      case 'hazard':
        // Someone else's page could name a planet that isn't there.
        if (this.arena.planets.at(event.hazard.planet)) {
          this.hazards.set(event.hazard.id, event.hazard);
        }
        break;
      case 'chaos':
        this.chaos.set(event.chaos.id, event.chaos);
        this.entrant(event.chaos.slot)?.spend();
        break;
      case 'offer': {
        const entrant = this.entrant(event.slot);
        if (entrant) entrant.power = event.power;
        break;
      }
      case 'crash':
        this.entrant(event.slot)?.crash(this.clock);
        break;
      case 'ghost':
        this.entrant(event.slot)?.haunt(this.clock);
        break;
      case 'revive':
        this.entrant(event.slot)?.revive(this.clock);
        break;
      case 'count':
      case 'go':
      case 'jump':
      case 'land':
      case 'capture':
      case 'callout':
      case 'snag':
      case 'erupt':
      case 'pulse':
      case 'finish':
      case 'over':
        break;
    }
  }

  /** Lets trails fade that don't last. */
  protected pruneTrails(): void {
    const fading = this.setup.rules.trails === 'FADING';
    for (const { paths } of this.entrants) {
      paths[PATHS.GHOST].prune(this.clock - GHOST_TRAIL_SECONDS);
      if (!fading) continue;
      paths[PATHS.FIRST].prune(this.clock - TRAIL_FADE_SECONDS);
      paths[PATHS.LATER].prune(this.clock - TRAIL_FADE_SECONDS);
    }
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
      effects: entrant.ghost ? GHOST_EFFECTS : this.effects,
    };
  }

  private countTo(n: number): void {
    if (n >= this.lastCount) return;
    this.lastCount = n;
    this.onEvent({ kind: 'count', n });
  }
}
