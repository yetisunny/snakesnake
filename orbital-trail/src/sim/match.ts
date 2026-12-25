import { Vector3 } from 'three';
import { FIGHTERS, type Fighter } from '../config/fighters';
import {
  COUNTDOWN_SECONDS,
  HIT_STOP_SECONDS,
  SLOW_MOTION_SECONDS,
  TRAIL_HEIGHT,
} from '../config/tuning';
import { createArena, spawnPoints, type Arena } from './arena';
import { RiderState, type RiderWorld } from './rider';
import type { EntrantSetup, RoundSetup } from './rules';
import { TrailPath } from './trail';

export type MatchPhase = 'COUNTDOWN' | 'PLAYING' | 'HIT_STOP' | 'SLOW_MOTION' | 'OVER';

/** Things worth a sound, an effect or a line on screen. */
export type MatchEvent =
  | { kind: 'count'; n: number }
  | { kind: 'go' }
  | { kind: 'jump'; slot: number }
  | { kind: 'land'; slot: number }
  | { kind: 'capture'; slot: number }
  | { kind: 'callout'; slot: number; text: string; under: boolean }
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

/**
 * A round in progress. `LocalMatch` runs the rules; `RemoteMatch` follows a host over the network.
 * Rendering, sound and the HUD only use this class, so they work the same for both.
 */
export abstract class Match {
  readonly arena: Arena;
  readonly entrants: readonly Entrant[];
  phase: MatchPhase = 'COUNTDOWN';
  /** Seconds since the round started. Stops during a pause. */
  clock = 0;
  onEvent: (event: MatchEvent) => void = () => undefined;
  private timer = COUNTDOWN_SECONDS;
  private lastCount = Infinity;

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
        else this.countTo(Math.ceil(this.timer));
        break;
      case 'PLAYING':
        this.clock += dt;
        this.play(dt);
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

  protected startTrails(): void {
    for (const entrant of this.entrants) {
      const { up, forward } = entrant.state;
      entrant.trail.start(entrant.trailAnchor(anchor), up, forward, 0);
    }
  }

  protected worldFor(entrant: Entrant): RiderWorld {
    return { arena: this.arena, fighter: entrant.fighter, fuelRule: this.setup.rules.fuel };
  }

  private countTo(n: number): void {
    if (n >= this.lastCount) return;
    this.lastCount = n;
    this.onEvent({ kind: 'count', n });
  }
}
