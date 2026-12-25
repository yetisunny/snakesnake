import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ARENAS, type ArenaKey } from '../src/config/arenas';
import { FIGHTERS } from '../src/config/fighters';
import { OWN_TRAIL_SKIP, TICK, TRAIL_STEP } from '../src/config/tuning';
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
  function straightTrail(length: number, height = 0.56): TrailPath {
    const trail = new TrailPath();
    const up = new Vector3(0, 1, 0);
    trail.start(new Vector3(0, 28 + height, 0), up, new Vector3(1, 0, 0), 0);
    for (let i = 1; i < length; i++) {
      trail.extend(new Vector3(i * TRAIL_STEP * 1.01, 28 + height, 0), up, height - 0.56, i);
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
});
