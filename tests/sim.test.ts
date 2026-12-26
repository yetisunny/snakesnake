import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { ARENAS, type ArenaKey } from '../src/config/arenas';
import { FIGHTERS } from '../src/config/fighters';
import {
  HAZARD_CHARGE_SECONDS,
  HAZARD_KINDS,
  HAZARD_WARNING_SECONDS,
  type HazardKind,
} from '../src/config/hazards';
import { BOOST_SPEED, ITEM_HEIGHT, type PowerUp } from '../src/config/powerUps';
import { COUNT_SECONDS, OWN_TRAIL_SKIP, TICK, TRAIL_STEP } from '../src/config/tuning';
import { altitudeOver, createArena, spawnPoints } from '../src/sim/arena';
import { BotController } from '../src/sim/bot';
import { touchTrail } from '../src/sim/collision';
import { LocalMatch, type Controller } from '../src/sim/localMatch';
import { segmentDistanceSq } from '../src/sim/math';
import type { MatchEvent } from '../src/sim/match';
import { NEUTRAL_INPUT, RiderState, stepRider, type RiderInput } from '../src/sim/rider';
import { DEFAULT_RULES, type RoundSetup } from '../src/sim/rules';
import { TrailPath } from '../src/sim/trail';

const [strider] = FIGHTERS;

function spawnRider(arenaKey: ArenaKey = 'MEDIUM') {
  const arena = createArena(arenaKey);
  const rider = new RiderState();
  rider.spawn(spawnPoints(arena, 2)[0], strider, arena.planets.length);
  const step = (input: Partial<RiderInput>, ticks = 1) => {
    for (let i = 0; i < ticks; i++) {
      stepRider(rider, { ...NEUTRAL_INPUT, ...input }, TICK, {
        arena,
        fighter: strider,
        fuelRule: 'RECHARGE',
      });
    }
  };
  return { arena, rider, step };
}

function setup(entrants: number, change: Partial<RoundSetup> = {}): RoundSetup {
  return {
    round: 1,
    arena: 'MEDIUM',
    rules: { ...DEFAULT_RULES },
    entrants: Array.from({ length: entrants }, (_, slot) => ({
      slot,
      name: `P${slot + 1}`,
      fighter: slot,
    })),
    ...change,
  };
}

describe('segmentDistanceSq', () => {
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

  it('measures crossing, parallel and separate segments', () => {
    expect(segmentDistanceSq(v(-1, 0, 0), v(1, 0, 0), v(0, -1, 2), v(0, 1, 2))).toBeCloseTo(4);
    expect(segmentDistanceSq(v(0, 0, 0), v(2, 0, 0), v(0, 3, 0), v(2, 3, 0))).toBeCloseTo(9);
    expect(segmentDistanceSq(v(0, 0, 0), v(1, 0, 0), v(3, 0, 0), v(4, 0, 0))).toBeCloseTo(4);
  });
});

describe('stepRider', () => {
  it('stays on the surface and keeps its axes perpendicular while running', () => {
    const { arena, rider, step } = spawnRider();
    step({ steer: 0.7 }, 600);
    expect(altitudeOver(arena.planets[0], rider.pos)).toBeCloseTo(0, 6);
    expect(rider.up.dot(rider.forward)).toBeCloseTo(0, 6);
    expect(rider.right.length()).toBeCloseTo(1, 6);
  });

  it('circles the planet in the time its speed predicts', () => {
    const { arena, rider, step } = spawnRider();
    const start = rider.pos.clone();
    const lap = (2 * Math.PI * arena.planets[0].radius) / strider.runSpeed;
    step({}, Math.round(lap / TICK));
    expect(rider.pos.distanceTo(start)).toBeLessThan(0.3);
  });

  it('jumps, comes back down, and only jumps from the ground', () => {
    const { rider, step } = spawnRider();
    step({ jumpPressed: true });
    expect(rider.grounded).toBe(false);
    step({}, 20);
    expect(rider.altitude).toBeGreaterThan(2);
    step({}, 100);
    expect(rider.grounded).toBe(true);
  });

  it('burns fuel on the jetpack, falls back and refills on the ground', () => {
    const { rider, step } = spawnRider();
    let highest = 0;
    for (let i = 0; i < 180; i++) {
      step({ jetHeld: true });
      highest = Math.max(highest, rider.altitude);
    }
    expect(rider.fuel).toBeLessThan(15);
    expect(highest).toBeGreaterThan(5);
    step({}, 60 * 12);
    expect(rider.grounded).toBe(true);
    expect(rider.fuel).toBe(100);
  });

  it('lets every fighter jump over a trail on every arena, and land again soon', () => {
    for (const key of Object.keys(ARENAS) as ArenaKey[]) {
      const arena = createArena(key);
      for (const fighter of FIGHTERS) {
        const rider = new RiderState();
        rider.spawn(spawnPoints(arena, 2)[0], fighter, arena.planets.length);
        let highest = 0;
        let ticks = 0;
        do {
          const input = { ...NEUTRAL_INPUT, jumpPressed: ticks === 0 };
          stepRider(rider, input, TICK, { arena, fighter, fuelRule: 'FINITE' });
          highest = Math.max(highest, rider.altitude);
          ticks++;
        } while (!rider.grounded && ticks < 1000);
        expect(highest, `${fighter.name} on ${key}`).toBeGreaterThan(1.5);
        expect(ticks * TICK, `${fighter.name} on ${key}`).toBeLessThan(4);
      }
    }
  });

  it('keeps everyone near a single planet, even with a boost and a full tank', () => {
    for (const key of ['TINY', 'MEDIUM', 'LARGE', 'GIANT'] as const) {
      const arena = createArena(key);
      for (const fighter of FIGHTERS) {
        const rider = new RiderState();
        rider.spawn(spawnPoints(arena, 2)[0], fighter, 1);
        rider.boost = 3;
        let highest = 0;
        for (let i = 0; i < 600; i++) {
          const input = { ...NEUTRAL_INPUT, jumpPressed: i === 0, jumpHeld: true };
          stepRider(rider, input, TICK, { arena, fighter, fuelRule: 'FINITE' });
          highest = Math.max(highest, rider.altitude);
        }
        expect(highest, `${fighter.name} on ${key}`).toBeGreaterThan(6);
        expect(highest, `${fighter.name} on ${key}`).toBeLessThan(18);
      }
    }
  });

  it('still lets every fighter fly to another planet', () => {
    for (const key of ['BINARY', 'CLUSTER', 'ARCHIPELAGO'] as const) {
      const arena = createArena(key);
      for (const fighter of FIGHTERS) {
        const [from, to] = arena.planets;
        const towards = to.center.clone().sub(from.center).normalize();
        const side = new Vector3(0, 1, 0).cross(towards).normalize();
        // Someone who wants to cross takes off before the point that faces the other planet.
        const crossed = [0, 0.3, 0.6, 0.9, 1.2, 1.5].some((early) => {
          const rider = new RiderState();
          rider.spawn(spawnPoints(arena, 2)[0], fighter, arena.planets.length);
          rider.planet = from.index;
          rider.up.copy(towards).applyAxisAngle(side, early);
          rider.forward.copy(towards).applyAxisAngle(side, early - Math.PI / 2);
          rider.right.crossVectors(rider.forward, rider.up);
          rider.pos.copy(from.center).addScaledVector(rider.up, from.radius);
          for (let i = 0; i < 360 && rider.planet === from.index; i++) {
            const input = { ...NEUTRAL_INPUT, jumpPressed: i === 0, jumpHeld: true };
            stepRider(rider, input, TICK, { arena, fighter, fuelRule: 'FINITE' });
          }
          return rider.planet === to.index;
        });
        expect(crossed, `${fighter.name} on ${key}`).toBe(true);
      }
    }
  });

  it('gives the same result for the same inputs', () => {
    const [a, b] = [spawnRider('CLUSTER'), spawnRider('CLUSTER')];
    for (let i = 0; i < 400; i++) {
      const input = { steer: Math.sin(i / 9), jetHeld: i % 90 < 50, jumpPressed: i % 70 === 0 };
      a.step(input);
      b.step(input);
    }
    expect(a.rider).toEqual(b.rider);
  });
});

describe('trails', () => {
  const [{ radius }] = createArena('MEDIUM').planets;

  function straightTrail(length: number, height = 0.56): TrailPath {
    const trail = new TrailPath();
    const up = new Vector3(0, 1, 0);
    trail.start(new Vector3(0, radius + height, 0), up, new Vector3(1, 0, 0), 0);
    for (let i = 1; i < length; i++) {
      trail.extend(new Vector3(i * TRAIL_STEP * 1.01, radius + height, 0), up, height - 0.56, i);
    }
    return trail;
  }

  it('adds points only after enough distance, and numbers them', () => {
    const trail = straightTrail(5);
    const last = trail.points[4];
    expect(trail.extend(last.pos.clone().addScalar(0.01), last.up, 0, 9)).toBeNull();
    expect(trail.points.map((p) => p.seq)).toEqual([1, 2, 3, 4, 5]);
    trail.prune(2.5);
    expect(trail.points[0].seq).toBe(4);
  });

  it('detects a hit, an underpass, and forgives the newest part of your own trail', () => {
    const arena = createArena('MEDIUM');
    const rider = new RiderState();
    rider.spawn(spawnPoints(arena, 2)[0], strider, 1);
    expect(touchTrail(rider, straightTrail(5), false, arena).hit).toBe(true);
    expect(touchTrail(rider, straightTrail(OWN_TRAIL_SKIP), true, arena).hit).toBe(false);
    expect(touchTrail(rider, straightTrail(5, 2.6), false, arena)).toEqual({
      hit: false,
      nearMiss: 'under',
    });
  });
});

describe('LocalMatch', () => {
  const straight: Controller = { sample: () => NEUTRAL_INPUT };

  it('counts down in equal steps', () => {
    const entrants = [0, 1].map((slot) => ({ slot, name: `P${slot + 1}`, fighter: 0 }));
    const match = new LocalMatch(
      { arena: 'MEDIUM', rules: DEFAULT_RULES, round: 1, entrants },
      () => straight,
    );
    const ticks: number[] = [];
    let tick = 0;
    match.onEvent = ({ kind }) => {
      if (kind === 'count' || kind === 'go') ticks.push(tick);
    };
    while (match.phase === 'COUNTDOWN') {
      tick++;
      match.advance(TICK);
    }
    expect(ticks).toHaveLength(4);
    for (let i = 1; i < 4; i++) {
      expect(Math.abs((ticks[i] - ticks[i - 1]) * TICK - COUNT_SECONDS)).toBeLessThan(0.02);
    }
  });

  function play(match: LocalMatch, seconds: number): MatchEvent[] {
    const events: MatchEvent[] = [];
    match.onEvent = (event) => events.push(event);
    for (let t = 0; t < seconds && match.phase !== 'OVER'; t += TICK) match.advance(TICK);
    return events;
  }

  it('counts down, then ends with the last rider standing', () => {
    // On the tiny planet, both riders run the same circle and soon meet each other's trail.
    const events = play(new LocalMatch(setup(2, { arena: 'TINY' }), () => straight), 30);
    expect(events.slice(0, 4).map((e) => e.kind)).toEqual(['count', 'count', 'count', 'go']);
    expect(events.at(-1)?.kind).toBe('over');
    expect(events.some((e) => e.kind === 'finish')).toBe(true);
  });

  it.each(Object.keys(ARENAS) as ArenaKey[])('bots finish a six-player round on %s', (arena) => {
    const match = new LocalMatch(setup(6, { arena }), (slot) => new BotController(slot));
    const events = play(match, 600);
    const finish = events.find((e) => e.kind === 'finish');
    expect(match.phase).toBe('OVER');
    expect(finish).toBeDefined();
    expect(match.survivors.length).toBeLessThanOrEqual(1);
    for (const { state } of match.entrants) {
      expect(Number.isFinite(state.pos.length() + state.fuel)).toBe(true);
    }
  });

  /** Puts a power-up right in front of a rider, and plays until it is picked up. */
  function give(match: LocalMatch, slot: number, power: PowerUp): MatchEvent[] {
    const { state } = match.entrants[slot];
    const pos = state.pos.clone().addScaledVector(state.up, ITEM_HEIGHT);
    match.items.set(99, { id: 99, power, pos: pos.toArray(), until: Infinity });
    return play(match, TICK * 1.5);
  }

  function running(change: Partial<RoundSetup> = {}): LocalMatch {
    const match = new LocalMatch(setup(2, { arena: 'TINY', ...change }), () => straight);
    play(match, 4);
    expect(match.phase).toBe('PLAYING');
    return match;
  }

  it('puts power-ups away from riders, lets them expire, and can do without', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.4);
    const rules = { ...DEFAULT_RULES, ownTrail: 'SAFE' as const };
    const apart: Partial<RoundSetup> = { arena: 'BINARY', rules };
    const events = play(new LocalMatch(setup(2, apart), () => straight), 30);
    vi.restoreAllMocks();
    expect(events.some((e) => e.kind === 'spawn')).toBe(true);
    const off = { ...apart, rules: { ...rules, powerUps: 'OFF' as const } };
    const without = play(new LocalMatch(setup(2, off), () => straight), 30);
    expect(without.some((e) => e.kind === 'spawn')).toBe(false);

    const match = running();
    match.items.set(5, { id: 5, power: 'BOOST', pos: [99, 0, 0], until: match.clock + 0.1 });
    play(match, 0.2);
    expect(match.items.has(5)).toBe(false);
  });

  it('boosts a rider for a while', () => {
    const match = running();
    const [boosted, normal] = match.entrants;
    expect(give(match, 0, 'BOOST').map((e) => e.kind)).toContain('pickup');
    play(match, TICK * 2);
    expect(boosted.state.vel.length()).toBeCloseTo(boosted.fighter.runSpeed * BOOST_SPEED);
    expect(normal.state.vel.length()).toBeCloseTo(normal.fighter.runSpeed);
  });

  /** A round of three in which the last one is out, and may change the ground. */
  function haunted(): { match: LocalMatch; ahead: (seconds: number) => Vector3 } {
    const rules = { ...DEFAULT_RULES, ownTrail: 'SAFE' as const, powerUps: 'OFF' as const };
    const match = new LocalMatch(setup(3, { arena: 'GIANT', rules }), () => straight);
    play(match, 4);
    match.entrants[2].alive = false;
    const { state, fighter } = match.entrants[0];
    const ahead = (seconds: number) => {
      const angle = (fighter.runSpeed * seconds) / match.arena.planets[0].radius;
      return state.up
        .clone()
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(state.forward, Math.sin(angle));
    };
    return { match, ahead };
  }

  function haunt(kind: HazardKind, seconds: number) {
    const { match, ahead } = haunted();
    match.placeHazard(2, kind, 0, ahead(HAZARD_WARNING_SECONDS + 0.5));
    return { match, victim: match.entrants[0], events: play(match, seconds) };
  }

  it.each(['SPIKE', 'HOLE', 'LAVA'] as const)('a spectator can end a round with %s', (kind) => {
    const { victim, events } = haunt(kind, HAZARD_WARNING_SECONDS + 0.8);
    expect(victim.alive).toBe(false);
    expect(events).toContainEqual(expect.objectContaining({ kind: 'crash', slot: 0, by: 2 }));
  });

  it('launches and knocks riders, who land again and live', () => {
    const pad = haunt('PAD', HAZARD_WARNING_SECONDS + 0.7);
    expect(pad.victim.state.altitude).toBeGreaterThan(1);
    play(pad.match, 5);
    expect(pad.victim).toMatchObject({ alive: true, state: { grounded: true } });

    const { match, ahead } = haunted();
    match.placeHazard(2, 'METEOR', 0, ahead(HAZARD_WARNING_SECONDS + 0.1));
    play(match, HAZARD_WARNING_SECONDS + 0.2);
    expect(match.entrants[0].state.grounded).toBe(false);
  });

  it('leaves little steering on ice', () => {
    const turned = (kind: HazardKind | null) => {
      const { rider } = spawnRider('GIANT');
      const arena = createArena('GIANT');
      const start = rider.forward.clone();
      const up = rider.up.toArray();
      const hazards = new Map(
        kind ? [[1, { id: 1, kind, slot: 1, planet: 0, up, along: up, from: 0, until: 9 }]] : [],
      );
      for (let i = 0; i < 10; i++) {
        stepRider(rider, { ...NEUTRAL_INPUT, steer: 1 }, TICK, {
          arena,
          fighter: strider,
          fuelRule: 'RECHARGE',
          ground: { hazards, clock: 1 },
        });
      }
      return start.angleTo(rider.forward);
    };
    expect(turned('ICE')).toBeLessThan(turned(null) / 2);
  });

  it('refuses hazards right on a rider, but not on the other side', () => {
    const match = new LocalMatch(setup(3), () => ({ sample: () => NEUTRAL_INPUT }));
    const { up, planet } = match.entrants[0].state;
    for (const kind of HAZARD_KINDS) {
      expect(match.hazardProblem(kind, planet, up)).not.toBeNull();
    }
    const free = new Vector3(1, 2, 3).normalize();
    const away = [free, free.clone().negate(), new Vector3(0, 1, 0), new Vector3(0, -1, 0)];
    expect(away.some((spot) => match.hazardProblem('SPIKE', planet, spot) === null)).toBe(true);
  });

  it('gives only those who are out one hazard every ten seconds', () => {
    const { match } = haunted();
    const far = match.entrants[0].state.up.clone().negate();
    match.placeHazard(0, 'ICE', 0, far);
    expect(match.hazards.size).toBe(0);
    match.placeHazard(2, 'ICE', 0, far);
    match.placeHazard(2, 'ICE', 0, far);
    expect(match.hazards.size).toBe(1);
    expect(match.canPlaceHazard(2)).toBe(false);
    expect(match.charge(2)).toBeCloseTo(0);
    // The round may end before that, so only move the clock.
    match.clock += HAZARD_CHARGE_SECONDS;
    expect(match.canPlaceHazard(2)).toBe(true);
    expect(HAZARD_KINDS).toHaveLength(6);
  });
});
