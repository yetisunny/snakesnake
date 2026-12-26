import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { ARENAS, type ArenaKey } from '../src/config/arenas';
import { FIGHTERS } from '../src/config/fighters';
import {
  CHAOS,
  CHAOS_KINDS,
  CHAOS_WARNING_SECONDS,
  GHOST_CHARGE_SECONDS,
  GHOST_HARMLESS_SECONDS,
  GHOST_PACE,
  GHOST_TRAIL_SECONDS,
  SNAG_PACE,
  SNAG_SECONDS,
  type ChaosKind,
} from '../src/config/ghosts';
import { BOOST_SPEED, ITEM_HEIGHT, type PowerUp } from '../src/config/powerUps';
import {
  COUNT_SECONDS,
  OWN_TRAIL_SKIP,
  TICK,
  TRAIL_HEIGHT,
  TRAIL_STEP,
} from '../src/config/tuning';
import { altitudeOver, createArena, spawnPoints } from '../src/sim/arena';
import { BotController } from '../src/sim/bot';
import { effectsAt, type ChaosSetup } from '../src/sim/chaos';
import { touchTrail } from '../src/sim/collision';
import { PATHS, type Entrant } from '../src/sim/entrant';
import { distanceToHazard } from '../src/sim/hazards';
import { LocalMatch, type Controller } from '../src/sim/localMatch';
import { segmentDistanceSq } from '../src/sim/math';
import type { MatchEvent } from '../src/sim/match';
import { NEUTRAL_INPUT, RiderState, stepRider, type RiderInput } from '../src/sim/rider';
import { RoundStats } from '../src/sim/roundStats';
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
      hat: null,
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

describe('RoundStats', () => {
  it('gives prizes to whoever stands out, and to different riders first', () => {
    const stats = new RoundStats();
    for (let i = 0; i < 9; i++) stats.add('JUMPS', 0);
    stats.add('JUMPS', 1, 2);
    stats.add('AIR', 0, 12.7);
    stats.add('SELF', 2);
    // Two with the same score, and too little to mention.
    stats.add('EMPTY', 1);
    stats.add('EMPTY', 2);
    stats.add('PASSES', 1);
    stats.crashed(1, 4.2);
    stats.crashed(2, 1);
    const awards = stats.awards();
    expect(awards).toHaveLength(3);
    expect(new Set(awards.map(({ slot }) => slot))).toEqual(new Set([0, 1, 2]));
    expect(awards).toContainEqual({ kind: 'FIRST', slot: 1, value: 4 });
    expect(awards).toContainEqual({ kind: 'SELF', slot: 2, value: 1 });
  });
});

describe('LocalMatch', () => {
  const straight: Controller = { sample: () => NEUTRAL_INPUT };

  it('counts down in equal steps', () => {
    const entrants = [0, 1].map((slot) => ({ slot, name: `P${slot + 1}`, fighter: 0, hat: null }));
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

  const calm = { ...DEFAULT_RULES, ownTrail: 'SAFE' as const, powerUps: 'OFF' as const };

  const wake: Controller = {
    sample: ({ riding }) => ({ ...NEUTRAL_INPUT, jumpPressed: !riding }),
  };

  /** Takes someone out, and lets them come back as a ghost without the wait. */
  function turnIntoGhost(match: LocalMatch, entrant: Entrant): MatchEvent[] {
    entrant.crash(match.clock - GHOST_CHARGE_SECONDS);
    const events = play(match, TICK * 2.5);
    expect(entrant).toMatchObject({ ghost: true, power: null });
    return events;
  }

  /** A round of three on a big planet, in which the last one is out. */
  function threesome(last: Controller = wake) {
    const match = new LocalMatch(setup(3, { arena: 'GIANT', rules: calm }), (slot) =>
      slot === 2 ? last : straight,
    );
    play(match, 3);
    const [victim, other, ghost] = match.entrants;
    return { match, victim, other, ghost };
  }

  function haunted() {
    const round = threesome();
    return { ...round, events: turnIntoGhost(round.match, round.ghost) };
  }

  /** Puts a piece of ghost trail right across the way of someone. */
  function cutOff(match: LocalMatch, ghost: Entrant, { state }: Entrant): void {
    const path = ghost.paths[PATHS.GHOST];
    const spot = new Vector3();
    for (let i = -8; i <= 8; i++) {
      spot
        .copy(state.pos)
        .addScaledVector(state.up, TRAIL_HEIGHT)
        .addScaledVector(state.forward, 1.5)
        .addScaledVector(state.right, i * TRAIL_STEP * 1.01);
      path.append(spot, state.up, 0, match.clock);
    }
  }

  it('lets nobody become a ghost before it is charged, or without asking', () => {
    let pressed = true;
    const four = new LocalMatch(setup(4, { arena: 'CLUSTER', rules: calm }), () => ({
      sample: ({ riding }) => ({ ...NEUTRAL_INPUT, jumpPressed: !riding && pressed }),
    }));
    play(four, 3);
    const out = four.entrants[3];
    out.crash(four.clock);
    play(four, 1);
    expect(out.ghost).toBe(false);
    out.since -= GHOST_CHARGE_SECONDS;
    pressed = false;
    play(four, 0.1);
    expect(out.ghost).toBe(false);
    pressed = true;
    play(four, 0.1);
    expect(out.ghost).toBe(true);
  });

  it('turns whoever crashed into a slower ghost, that is harmless at first', () => {
    const { match, ghost, victim, events } = haunted();
    expect(events).toContainEqual(expect.objectContaining({ kind: 'ghost', slot: 2 }));
    expect(ghost).toMatchObject({ alive: false, ghost: true });
    play(match, 1);
    expect(ghost.state.vel.length()).toBeLessThan(victim.state.vel.length());
    expect(ghost.trail.points).toHaveLength(0);
    play(match, GHOST_HARMLESS_SECONDS + GHOST_TRAIL_SECONDS + 1);
    const [oldest] = ghost.trail.points;
    expect(match.clock - oldest.time).toBeLessThan(GHOST_TRAIL_SECONDS + 0.2);
  });

  it('slows a ghost down that goes through a trail, until a moment later', () => {
    const { match, ghost, victim } = haunted();
    play(match, GHOST_HARMLESS_SECONDS + 0.1);
    expect(ghost.state.snag).toBe(0);
    const speed = ghost.state.vel.length();
    // A wall of someone else, right across.
    const { state } = ghost;
    const path = victim.paths[PATHS.LATER];
    for (let i = -8; i <= 8; i++) {
      const spot = state.pos
        .clone()
        .addScaledVector(state.up, TRAIL_HEIGHT)
        .addScaledVector(state.forward, 1.5)
        .addScaledVector(state.right, i * TRAIL_STEP * 1.01);
      path.append(spot, state.up, 0, match.clock);
    }
    const events = play(match, 0.4);
    expect(events.filter(({ kind }) => kind === 'snag')).toEqual([{ kind: 'snag', slot: 2 }]);
    expect(ghost.ghost).toBe(true);
    expect(state.vel.length()).toBeCloseTo(speed * SNAG_PACE, 1);
    play(match, 1 + SNAG_SECONDS);
    expect(state.snag).toBe(0);
    expect(state.vel.length()).toBeCloseTo(speed, 1);
  });

  it('brings a ghost back once for catching someone, but never when two are left', () => {
    const { match, ghost, victim } = haunted();
    cutOff(match, ghost, victim);
    const last = play(match, 0.5);
    expect(last).toContainEqual(expect.objectContaining({ kind: 'crash', slot: 0, by: 2 }));
    expect(last.some(({ kind }) => kind === 'revive')).toBe(false);
    expect(match.phase).not.toBe('PLAYING');

    const four = new LocalMatch(setup(4, { arena: 'GIANT', rules: calm }), () => wake);
    play(four, 3);
    const [first, , , haunter] = four.entrants;
    turnIntoGhost(four, haunter);
    cutOff(four, haunter, first);
    expect(play(four, 0.5)).toContainEqual({ kind: 'revive', slot: 3 });
    expect(haunter).toMatchObject({ alive: true, ghost: false, revived: true });
    expect(haunter.isSafe(four.clock)).toBe(true);

    // One choice per round, so the second time is the last.
    haunter.crash(four.clock - GHOST_CHARGE_SECONDS);
    play(four, 0.2);
    expect(haunter.riding).toBe(false);
  });

  it('lets someone who is out use a power instead of becoming a ghost', () => {
    const both: RiderInput = { ...NEUTRAL_INPUT, powerPressed: true };
    let input = both;
    const { match, ghost } = threesome({ sample: () => input });
    ghost.crash(match.clock);
    expect(play(match, 1).map(({ kind }) => kind)).not.toContain('chaos');
    ghost.since -= GHOST_CHARGE_SECONDS;
    const kinds = play(match, 0.1).map(({ kind }) => kind);
    expect(kinds.filter((kind) => kind === 'offer' || kind === 'chaos')).toEqual([
      'offer',
      'chaos',
    ]);
    input = { ...both, jumpPressed: true };
    play(match, 0.5);
    expect(ghost).toMatchObject({ ghost: false, alive: false, spent: true, power: null });
    expect(match.chaos.size).toBe(1);
  });

  /** Lets the third rider use this power, and plays until just after it starts to work. */
  function unleash(power: ChaosKind, prepare: (match: LocalMatch) => void = () => undefined) {
    let pressed = false;
    const round = threesome({ sample: () => ({ ...NEUTRAL_INPUT, powerPressed: pressed }) });
    const { match, ghost } = round;
    ghost.crash(match.clock - GHOST_CHARGE_SECONDS);
    play(match, TICK * 1.5);
    ghost.power = power;
    pressed = true;
    const events = play(match, TICK * 1.5);
    prepare(match);
    events.push(...play(match, CHAOS_WARNING_SECONDS + 0.05));
    return { ...round, events };
  }

  it.each(CHAOS_KINDS)('%s warns first, and is over in time', (power) => {
    const { match, events } = unleash(power);
    const start = events.findIndex(({ kind }) => kind === 'chaos');
    expect(start).toBeGreaterThanOrEqual(0);
    expect(events.findIndex(({ kind }) => kind === 'pulse')).toBeGreaterThan(start);
    expect(match.chaos.size).toBe(1);
    for (let t = 0; t < CHAOS[power].seconds + 0.2; t += TICK) match.advance(TICK);
    if (match.phase === 'PLAYING') expect(match.chaos.size + match.hazards.size).toBe(0);
  });

  it('throws everyone up in a quake, and lets them live', () => {
    const { victim, other } = unleash('QUAKE');
    expect(victim.state.grounded || other.state.grounded).toBe(false);
    expect(victim.alive && other.alive).toBe(true);
  });

  it('burns whoever runs into the lava', () => {
    const { events } = unleash('LAVA', (match) => {
      const [lava] = match.hazards.values();
      const [{ state }] = match.entrants;
      lava.up = state.right.toArray();
      const { radius } = match.arena.planets[0];
      expect(distanceToHazard(lava, state.up, radius)).toBeLessThan(0);
    });
    expect(events).toContainEqual(expect.objectContaining({ kind: 'crash', slot: 0, by: 2 }));
  });

  it('changes how everyone moves, except the ghosts', () => {
    const turned = (kind: ChaosKind | null) => {
      const { rider } = spawnRider('GIANT');
      const chaos: ChaosSetup[] = kind ? [{ id: 1, kind, slot: 1, from: 0, until: 9 }] : [];
      const world = {
        arena: createArena('GIANT'),
        fighter: strider,
        fuelRule: 'RECHARGE' as const,
        effects: effectsAt(1, chaos),
      };
      const side = rider.right.clone();
      for (let i = 0; i < 10; i++) stepRider(rider, { ...NEUTRAL_INPUT, steer: 1 }, TICK, world);
      return rider.forward.dot(side);
    };
    expect(turned('ICE')).toBeLessThan(turned(null) / 2);
    expect(turned('FLIP')).toBeCloseTo(-turned(null));
    expect(unleash('RUSH').match.effects.pace).toBeGreaterThan(1);
    const { match, ghost } = haunted();
    play(match, 0.2);
    expect(ghost.state.vel.length()).toBeCloseTo(ghost.fighter.runSpeed * GHOST_PACE);
  });
});
