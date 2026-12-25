import { Vector3 } from 'three';
import { ARENAS, type ArenaKey } from '../config/arenas';
import { GRAVITY_SCALE } from '../config/tuning';
import { safeNormalize } from './math';

export interface Planet {
  index: number;
  name: string;
  center: Vector3;
  radius: number;
  gravity: number;
}

export interface Arena {
  key: ArenaKey;
  leashDistance: number;
  planets: readonly Planet[];
}

export interface SpawnPoint {
  planet: Planet;
  up: Vector3;
  forward: Vector3;
}

export function createArena(key: ArenaKey): Arena {
  const config = ARENAS[key];
  return {
    key,
    leashDistance: config.leashDistance,
    planets: config.planets.map((p, index) => ({
      index,
      name: p.name,
      center: new Vector3(...p.center),
      radius: p.radius,
      gravity: p.gravity * GRAVITY_SCALE,
    })),
  };
}

export function altitudeOver(planet: Planet, pos: Vector3): number {
  return pos.distanceTo(planet.center) - planet.radius;
}

export function nearestPlanet(arena: Arena, pos: Vector3): Planet {
  let best = arena.planets[0];
  let bestAltitude = Infinity;
  for (const planet of arena.planets) {
    const altitude = altitudeOver(planet, pos);
    if (altitude < bestAltitude) {
      bestAltitude = altitude;
      best = planet;
    }
  }
  return best;
}

/** Start positions spread evenly over the arena, sharing out the planets in turn. */
export function spawnPoints(arena: Arena, count: number): SpawnPoint[] {
  return spawnDirections(count).map((up, i) => {
    const reference = Math.abs(up.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
    return {
      planet: arena.planets[i % arena.planets.length],
      up,
      forward: safeNormalize(new Vector3().crossVectors(reference, up), 0, 0, -1),
    };
  });
}

function spawnDirections(count: number): Vector3[] {
  const poles = [new Vector3(0, 1, 0), new Vector3(0, -1, 0)];
  const equator = [0, 1, 2].map((i) => {
    const angle = (i / 3) * Math.PI * 2;
    return new Vector3(Math.cos(angle), 0, Math.sin(angle));
  });
  switch (count) {
    case 1:
    case 2:
      return poles.slice(0, count);
    case 3:
      return equator;
    case 4:
      return [
        new Vector3(1, 1, 1),
        new Vector3(1, -1, -1),
        new Vector3(-1, 1, -1),
        new Vector3(-1, -1, 1),
      ].map((v) => v.normalize());
    case 5:
      return [...poles, ...equator];
    default:
      return [
        new Vector3(1, 0, 0),
        new Vector3(-1, 0, 0),
        ...poles,
        new Vector3(0, 0, 1),
        new Vector3(0, 0, -1),
      ];
  }
}
