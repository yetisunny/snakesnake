import { Group, Vector3 } from 'three';
import { PLAYER_COLORS } from '../config/players';
import { ITEM_HEIGHT, POWER_UPS } from '../config/powerUps';
import { nearestPlanet } from '../sim/arena';
import { hazardInfo, type HazardSetup } from '../sim/hazards';
import type { Entrant, Match, MatchEvent } from '../sim/match';
import type { Effects } from './effects';
import { HazardViews, type HazardPreview } from './hazardViews';
import { ItemViews } from './itemViews';
import type { Quality } from './quality';
import { RiderView } from './riderView';
import { TrailMesh } from './trailMesh';
import { TRAIL_HEIGHT } from '../config/tuning';

const EXHAUST_SECONDS = 0.055;
/** Bursts for the winner of a round, and the seconds between them. */
const FIREWORKS = 5;
const FIREWORK_SECONDS = 0.16;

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
  private readonly items: ItemViews;
  private readonly hazards: HazardViews;
  private fireworks: { color: number; left: number; wait: number } | null = null;

  constructor(
    private readonly match: Match,
    private readonly effects: Effects,
    quality: Quality,
  ) {
    this.items = new ItemViews(match, quality);
    this.hazards = new HazardViews(match);
    this.object.add(this.items.object, this.hazards.object);
    for (const entrant of match.entrants) {
      const color = PLAYER_COLORS[entrant.slot].hex;
      const rider = new RiderView(entrant, match.arena, color);
      const trail = new TrailMesh(entrant.trail, match.arena, color, quality);
      this.actors.set(entrant.slot, { entrant, color, rider, trail, nextExhaust: 0 });
      this.object.add(rider.object, trail.object);
    }
  }

  /** What people who are out are aiming at. Set this every frame. */
  set previews(previews: readonly HazardPreview[]) {
    this.hazards.previews = previews;
  }

  camera(slot: number) {
    return this.actors.get(slot)?.rider.camera;
  }

  setQuality(quality: Quality): void {
    this.items.setQuality(quality);
    for (const { trail } of this.actors.values()) trail.setQuality(quality);
  }

  react(event: MatchEvent): void {
    if (event.kind === 'finish' && event.winner !== null) {
      const { hex } = PLAYER_COLORS[event.winner];
      this.fireworks = { color: hex, left: FIREWORKS, wait: 0 };
      const champion = this.actors.get(event.winner);
      if (champion) champion.rider.cheering = true;
    }
    if (event.kind === 'erupt') this.erupt(event.hazard);
    if (event.kind === 'spawn') {
      const { color } = POWER_UPS[event.item.power];
      anchor.fromArray(event.item.pos);
      down.subVectors(anchor, nearestPlanet(this.match.arena, anchor).center).normalize();
      this.effects.burst(anchor, down, color, { count: 16, speed: [2, 7], lifetime: 0.5 });
      this.effects.ring(anchor.addScaledVector(down, -ITEM_HEIGHT), down, color, 2.4);
    }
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
        rider.crash();
        this.shake = Math.max(this.shake, 0.7);
        this.effects.burst(pos, up, color, { count: 30, speed: [4, 13], lifetime: 0.68 });
        this.effects.burst(pos, up, 0xffffff, { count: 10, speed: [8, 18], lifetime: 0.3 });
        this.effects.ring(pos, up, color, 3);
        break;
      case 'pickup': {
        const { color: glow } = POWER_UPS[event.power];
        rider.bounce(1.2);
        this.effects.burst(pos, up, glow, { count: 14, speed: [3, 8], lifetime: 0.4 });
        this.effects.ring(pos, up, glow, 1.6);
        break;
      }
      case 'callout':
        break;
    }
  }

  update(dt: number): void {
    this.shake = Math.max(0, this.shake - dt * 1.8);
    this.items.update(dt);
    this.hazards.update();
    this.celebrate(dt);
    for (const actor of this.actors.values()) {
      const { entrant, rider, trail } = actor;
      const { pos, up, forward } = entrant.pose;
      rider.update(dt, this.shake);
      trail.update(dt, entrant.alive ? anchor.copy(pos).addScaledVector(up, TRAIL_HEIGHT) : null);

      const { thrusting, boost } = entrant.state;
      if (!entrant.alive || (!thrusting && boost <= 0)) continue;
      actor.nextExhaust -= dt;
      if (actor.nextExhaust > 0) continue;
      actor.nextExhaust = EXHAUST_SECONDS;
      exhaust.copy(pos).addScaledVector(up, 0.35).addScaledVector(forward, -0.25);
      const flame = Math.random() > 0.4 ? 0xffb703 : 0xfb8500;
      const fire = boost > 0 ? POWER_UPS.BOOST.color : flame;
      this.effects.burst(exhaust, down.copy(up).negate(), fire, {
        count: 2,
        speed: [1.5, 3.6],
        lifetime: 0.2,
      });
    }
  }

  private erupt(hazard: HazardSetup): void {
    const { center, radius } = this.match.arena.planets[hazard.planet];
    const { color, radius: size } = hazardInfo(hazard);
    down.fromArray(hazard.up);
    exhaust.copy(center).addScaledVector(down, radius);
    const heavy = hazard.kind === 'METEOR';
    this.shake = Math.max(this.shake, heavy ? 0.6 : 0.15);
    const speed = heavy ? ([5, 14] as const) : ([2, 7] as const);
    this.effects.burst(exhaust, down, color, { count: heavy ? 34 : 14, speed, lifetime: 0.5 });
    this.effects.ring(exhaust, down, color, size);
  }

  private celebrate(dt: number): void {
    const { fireworks } = this;
    const winner = this.match.survivors.at(0);
    if (!fireworks || !winner || fireworks.left === 0) return;
    fireworks.wait -= dt;
    if (fireworks.wait > 0) return;
    fireworks.wait = FIREWORK_SECONDS;
    fireworks.left--;
    const { pos, up } = winner.pose;
    exhaust.randomDirection().multiplyScalar(2.5).add(pos).addScaledVector(up, 3);
    const color = fireworks.left % 2 ? 0xffffff : fireworks.color;
    this.effects.burst(exhaust, up, color, { count: 16, speed: [3, 9], lifetime: 0.6 });
  }

  dispose(): void {
    this.items.dispose();
    this.hazards.dispose();
    for (const { rider, trail } of this.actors.values()) {
      rider.dispose();
      trail.dispose();
    }
  }
}
