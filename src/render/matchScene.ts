import { Group, Vector3 } from 'three';
import { PLAYER_COLORS } from '../config/players';
import type { Entrant, Match, MatchEvent } from '../sim/match';
import type { Effects } from './effects';
import type { Quality } from './quality';
import { RiderView } from './riderView';
import { TrailMesh } from './trailMesh';
import { TRAIL_HEIGHT } from '../config/tuning';

const EXHAUST_SECONDS = 0.055;

const anchor = new Vector3();
const exhaust = new Vector3();
const down = new Vector3();

interface Actor {
  entrant: Entrant;
  color: number;
  rider: RiderView;
  trail: TrailMesh;
  nextExhaust: number;
}

/** Everything drawn for one round: riders, trails, and the effects they cause. */
export class MatchScene {
  readonly object = new Group();
  /** How strongly the cameras shake. Fades by itself. */
  shake = 0;
  private readonly actors = new Map<number, Actor>();

  constructor(
    match: Match,
    private readonly effects: Effects,
    quality: Quality,
  ) {
    for (const entrant of match.entrants) {
      const color = PLAYER_COLORS[entrant.slot].hex;
      const rider = new RiderView(entrant, match.arena, color);
      const trail = new TrailMesh(entrant.trail, match.arena, color, quality);
      this.actors.set(entrant.slot, { entrant, color, rider, trail, nextExhaust: 0 });
      this.object.add(rider.object, trail.object);
    }
  }

  camera(slot: number) {
    return this.actors.get(slot)?.rider.camera;
  }

  setQuality(quality: Quality): void {
    for (const { trail } of this.actors.values()) trail.setQuality(quality);
  }

  react(event: MatchEvent): void {
    if (!('slot' in event)) return;
    const actor = this.actors.get(event.slot);
    if (!actor) return;
    const { rider, color, entrant } = actor;
    const { pos, up } = entrant.pose;
    switch (event.kind) {
      case 'jump':
        rider.bounce(1.32);
        this.effects.burst(pos, up, color, { count: 8, speed: [2, 5.2], lifetime: 0.28 });
        break;
      case 'land':
        rider.bounce(0.72);
        this.effects.ring(pos, up, color);
        break;
      case 'capture':
        this.effects.ring(pos, up, color);
        break;
      case 'crash':
        this.shake = Math.max(this.shake, 0.7);
        this.effects.burst(pos, up, color, { count: 30, speed: [4, 13], lifetime: 0.68 });
        break;
      case 'callout':
        break;
    }
  }

  update(dt: number): void {
    this.shake = Math.max(0, this.shake - dt * 1.8);
    for (const actor of this.actors.values()) {
      const { entrant, rider, trail } = actor;
      const { pos, up, forward } = entrant.pose;
      rider.update(dt, this.shake);
      trail.update(dt, entrant.alive ? anchor.copy(pos).addScaledVector(up, TRAIL_HEIGHT) : null);

      if (!entrant.alive || !entrant.state.thrusting) continue;
      actor.nextExhaust -= dt;
      if (actor.nextExhaust > 0) continue;
      actor.nextExhaust = EXHAUST_SECONDS;
      exhaust.copy(pos).addScaledVector(up, 0.35).addScaledVector(forward, -0.25);
      const fire = Math.random() > 0.4 ? 0xffb703 : 0xfb8500;
      this.effects.burst(exhaust, down.copy(up).negate(), fire, {
        count: 2,
        speed: [1.5, 3.6],
        lifetime: 0.2,
      });
    }
  }

  dispose(): void {
    for (const { rider, trail } of this.actors.values()) {
      rider.dispose();
      trail.dispose();
    }
  }
}
