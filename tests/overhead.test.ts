import type { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { ArenaKey } from '../src/config/arenas';
import { Overhead } from '../src/render/overhead';
import { nearestPlanet } from '../src/sim/arena';
import { LocalMatch } from '../src/sim/localMatch';
import { NEUTRAL_INPUT } from '../src/sim/rider';
import { DEFAULT_RULES } from '../src/sim/rules';

const STEP = 1 / 60;

function ride(arena: ArenaKey) {
  const entrants = [0, 1, 2].map((slot) => ({ slot, name: `P${slot}`, fighter: 0, hat: null }));
  const setup = {
    round: 1,
    arena,
    rules: { ...DEFAULT_RULES, ownTrail: 'SAFE' as const },
    entrants,
  };
  const match = new LocalMatch(setup, () => ({ sample: () => NEUTRAL_INPUT }));
  for (const entrant of match.entrants) entrant.isSafe = () => true;
  return match;
}

describe('Overhead', () => {
  it.each(['MEDIUM', 'CLUSTER', 'ARCHIPELAGO'] as const)(
    'stays above one rider without jumps, outside of every planet: %s',
    (key) => {
      const match = ride(key);
      const overhead = new Overhead();
      overhead.choose(match.survivors, match.entrants[0]);
      expect(overhead.name).toBe('P0');
      let last: Vector3 | null = null;
      for (let t = 0; t < 14; t += STEP) {
        match.advance(STEP);
        // Halfway, on to someone on the other side.
        if (Math.abs(t - 7) < STEP / 2) overhead.next(match.survivors);
        overhead.choose(match.survivors, match.entrants[0]);
        expect(overhead.update(STEP, match.arena)).toBe(true);
        const planet = nearestPlanet(match.arena, overhead.position);
        expect(overhead.position.distanceTo(planet.center)).toBeGreaterThan(planet.radius + 5);
        expect(Math.abs(overhead.top.length() - 1)).toBeLessThan(0.001);
        if (last) expect(overhead.position.distanceTo(last)).toBeLessThan(9);
        last = overhead.position.clone();
      }
      expect(overhead.name).toBe('P1');
      expect(overhead.focus.distanceTo(match.entrants[1].pose.pos)).toBeLessThan(6);
    },
  );

  it('goes on to someone else when a rider is out, and stops when nobody is left', () => {
    const match = ride('MEDIUM');
    const overhead = new Overhead();
    const [a, b, c] = match.entrants;
    overhead.choose([b, c], a);
    const first = overhead.name;
    overhead.choose([first === 'P1' ? c : b], a);
    expect(overhead.name).not.toBe(first);
    overhead.choose([], a);
    expect(overhead.update(STEP, match.arena)).toBe(false);
  });
});
