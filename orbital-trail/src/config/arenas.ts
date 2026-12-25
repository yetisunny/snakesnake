export type ArenaKey = 'TINY' | 'MEDIUM' | 'LARGE' | 'GIANT' | 'BINARY' | 'CLUSTER' | 'ARCHIPELAGO';

type Triple = readonly [number, number, number];

export interface PlanetConfig {
  name: string;
  center: Triple;
  radius: number;
  gravity: number;
  /** Multiplies the grey surface colour, per RGB channel. */
  tint: Triple;
  /** Colour of the atmosphere glow. */
  atmosphere: Triple;
}

export interface ArenaConfig {
  /** Camera distance that shows the whole arena. */
  orbitDistance: number;
  /** Riders farther than this from the centre are pulled back. */
  leashDistance: number;
  planets: readonly PlanetConfig[];
}

const BLUE_SKY: Triple = [0.55, 0.82, 1.0];

/** Half-edge of the cube whose corners hold the four CLUSTER planets. */
const T = 30 / Math.sqrt(3);

export const ARENAS: Readonly<Record<ArenaKey, ArenaConfig>> = {
  TINY: {
    orbitDistance: 52,
    leashDistance: 44,
    planets: [planet('LUNA-S', [0, 0, 0], 18, 24, [0.94, 1.0, 1.08], BLUE_SKY)],
  },
  MEDIUM: {
    orbitDistance: 78,
    leashDistance: 58,
    planets: [planet('ORBITA', [0, 0, 0], 28, 24.5, [0.94, 1.0, 1.1], BLUE_SKY)],
  },
  LARGE: {
    orbitDistance: 114,
    leashDistance: 78,
    planets: [planet('SOLARIS', [0, 0, 0], 42, 25, [0.95, 1.0, 1.06], BLUE_SKY)],
  },
  GIANT: {
    orbitDistance: 148,
    leashDistance: 96,
    planets: [planet('COLOSSUS', [0, 0, 0], 56, 25.5, [0.92, 0.98, 1.08], BLUE_SKY)],
  },
  BINARY: {
    orbitDistance: 116,
    leashDistance: 78,
    planets: [
      planet('ALPHA', [-28, 0, 0], 20, 22, [0.96, 1.0, 1.05], BLUE_SKY),
      planet('BETA', [28, 0, 0], 20, 22, [0.84, 0.96, 1.14], [0.48, 0.76, 1.0]),
    ],
  },
  CLUSTER: {
    orbitDistance: 132,
    leashDistance: 86,
    planets: [
      planet('CORE-A', [T, T, T], 16, 21, [0.95, 1.0, 1.06], BLUE_SKY),
      planet('TITAN-B', [T, -T, -T], 16, 21, [1.08, 0.98, 0.9], [0.95, 0.78, 0.58]),
      planet('FROST-C', [-T, T, -T], 16, 21, [0.9, 1.02, 1.14], [0.62, 0.88, 1.0]),
      planet('IRON-D', [-T, -T, T], 16, 21, [0.84, 0.88, 0.96], [0.68, 0.74, 0.95]),
    ],
  },
  ARCHIPELAGO: {
    orbitDistance: 146,
    leashDistance: 96,
    planets: [
      planet('HUB', [0, 0, 0], 21, 22.5, [0.95, 1.0, 1.08], BLUE_SKY),
      planet('VESTA', [50, 5, 0], 13, 19.5, [1.06, 0.96, 0.9], [0.92, 0.76, 0.58]),
      planet('CERES', [-50, -5, 0], 13, 19.5, [0.88, 1.0, 1.12], [0.58, 0.84, 1.0]),
      planet('PALLAS', [0, 5, -50], 13, 19.5, [0.96, 0.92, 1.08], [0.76, 0.68, 1.0]),
      planet('JUNO', [0, -5, 50], 13, 19.5, [0.86, 0.94, 0.96], [0.55, 0.9, 0.85]),
    ],
  },
};

export function isArenaKey(value: unknown): value is ArenaKey {
  return typeof value === 'string' && Object.hasOwn(ARENAS, value);
}

function planet(
  name: string,
  center: Triple,
  radius: number,
  gravity: number,
  tint: Triple,
  atmosphere: Triple,
): PlanetConfig {
  return { name, center, radius, gravity, tint, atmosphere };
}
