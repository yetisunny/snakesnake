import { Color, Group, Vector3 } from 'three';
import type { CrashSound } from '../audio/crashSounds';
import { CHAOS } from '../config/ghosts';
import { METEOR_RADIUS } from '../config/hazards';
import { PLAYER_COLORS } from '../config/players';
import { ITEM_HEIGHT, POWER_UPS } from '../config/powerUps';
import { nearestPlanet } from '../sim/arena';
import { PATHS, type Entrant } from '../sim/entrant';
import type { HazardSetup } from '../sim/hazards';
import type { Match, MatchEvent } from '../sim/match';
import type { Effects } from './effects';
import { Grave } from './grave';
import { HazardViews } from './hazardViews';
import { ItemViews } from './itemViews';
import type { Quality } from './quality';
import { RiderView, type CrashStyle } from './riderView';
import { TrailMesh } from './trailMesh';
import { TRAIL_HEIGHT } from '../config/tuning';

const EXHAUST_SECONDS = 0.055;
/** Bursts for the winner of a round, and the seconds between them. */
const FIREWORKS = 5;
const FIREWORK_SECONDS = 0.16;

/** Someone can come back to life once. */
const LIVES = 2;
/** The gravestone comes up in the last moment of a crash, so nobody has to wait for it. */
const GRAVE_LEAD = 0.25;
/** A body that only tumbles off is gone by then. */
const TUMBLE_SECONDS = 1.3;

const WHITE = new Color(0xffffff);
const anchor = new Vector3();
const exhaust = new Vector3();
const down = new Vector3();

interface Actor {
  entrant: Entrant;
  color: number;
  rider: RiderView;
  /** One for each of the entrant's paths. */
  trails: TrailMesh[];
  nextExhaust: number;
  /** One for each time they can crash in a round. */
  graves: Grave[];
}

/** Everything drawn for one round: riders, trails, and the effects they cause. */
export class MatchScene {
  readonly object = new Group();
  /** How strongly the cameras shake. Fades by itself. */
  shake = 0;
  crashStyle: CrashStyle = 'FILM';
  private readonly actors = new Map<number, Actor>();
  private readonly items: ItemViews;
  private readonly hazards: HazardViews;
  private fireworks: { color: number; left: number; wait: number } | null = null;

  constructor(
    private readonly match: Match,
    private readonly effects: Effects,
    quality: Quality,
    onCrashSound: (slot: number, sound: CrashSound) => void,
  ) {
    this.items = new ItemViews(match, quality);
    this.hazards = new HazardViews(match);
    this.object.add(this.items.object, this.hazards.object);
    for (const entrant of match.entrants) {
      const color = PLAYER_COLORS[entrant.slot].hex;
      const rider = new RiderView(entrant, match.arena, color, effects, (sound) => {
        onCrashSound(entrant.slot, sound);
      });
      const trails = entrant.paths.map((path, i) => {
        const paint = i === PATHS.GHOST ? new Color(color).lerp(WHITE, 0.55).getHex() : color;
        return new TrailMesh(path, match.arena, paint, quality);
      });
      const graves = Array.from(
        { length: LIVES },
        () => new Grave(entrant.name, PLAYER_COLORS[entrant.slot].css),
      );
      this.actors.set(entrant.slot, { entrant, color, rider, trails, graves, nextExhaust: 0 });
      this.object.add(rider.object, ...[...trails, ...graves].map(({ object }) => object));
    }
  }

  camera(slot: number) {
    return this.actors.get(slot)?.rider.camera;
  }

  /** How long the crash of this rider takes to watch. */
  crashSeconds(slot: number): number {
    return this.actors.get(slot)?.rider.crashSeconds ?? 0;
  }

  crashText(slot: number): { word: string; delay: number } {
    return this.actors.get(slot)?.rider.crashText ?? { word: '', delay: 0 };
  }

  setQuality(quality: Quality): void {
    this.items.setQuality(quality);
    for (const { trails } of this.actors.values()) {
      for (const trail of trails) trail.setQuality(quality);
    }
  }

  react(event: MatchEvent): void {
    if (event.kind === 'finish' && event.winner !== null) {
      const { hex } = PLAYER_COLORS[event.winner];
      this.fireworks = { color: hex, left: FIREWORKS, wait: 0 };
      const champion = this.actors.get(event.winner);
      if (champion) champion.rider.cheering = true;
    }
    if (event.kind === 'erupt') this.erupt(event.hazard);
    if (event.kind === 'pulse') {
      this.shake = Math.max(this.shake, event.chaos.kind === 'QUAKE' ? 1 : 0.3);
    }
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
        rider.crash(this.crashStyle, event.act);
        actor.graves
          .find(({ used }) => !used)
          ?.place(
            nearestPlanet(this.match.arena, pos),
            pos,
            entrant.pose.forward,
            this.crashStyle === 'FLAT' ? TUMBLE_SECONDS : rider.crashSeconds - GRAVE_LEAD,
          );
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
      case 'ghost':
        rider.rise();
        this.effects.burst(pos, up, 0xffffff, { count: 18, speed: [2, 6], lifetime: 0.6 });
        break;
      case 'snag':
        this.effects.burst(pos, up, 0xd9c8ff, { count: 12, speed: [1, 4], lifetime: 0.5 });
        break;
      case 'revive':
        rider.rise();
        this.effects.burst(pos, up, color, { count: 34, speed: [4, 12], lifetime: 0.7 });
        this.effects.ring(pos, up, color, 5);
        break;
      case 'offer':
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
      const { entrant, rider, trails, graves } = actor;
      const { pos, up, forward } = entrant.pose;
      rider.update(dt, this.shake, this.match.clock);
      for (const grave of graves) grave.update(dt);
      anchor.copy(pos).addScaledVector(up, TRAIL_HEIGHT);
      trails.forEach((trail, i) => {
        trail.update(dt, entrant.riding && i === entrant.path ? anchor : null);
      });

      const { thrusting, boost } = entrant.state;
      // Ghosts just float.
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
    // Lava comes up all around; there is no single place to show it.
    if (hazard.kind !== 'METEOR') return;
    const { color } = CHAOS.METEORS;
    down.fromArray(hazard.up);
    exhaust.copy(center).addScaledVector(down, radius);
    this.shake = Math.max(this.shake, 0.45);
    this.effects.burst(exhaust, down, color, { count: 26, speed: [5, 15], lifetime: 0.5 });
    this.effects.ring(exhaust, down, color, METEOR_RADIUS);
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
    for (const { rider, trails, graves } of this.actors.values()) {
      rider.dispose();
      for (const grave of graves) grave.dispose();
      for (const trail of trails) trail.dispose();
    }
  }
}
