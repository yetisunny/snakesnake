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
  /**
   * Riders farther than this from the centre are pulled back. It begins a little above the
   * outermost ground, so that nobody drifts off into space.
   */
  leashDistance: number;
  planets: readonly PlanetConfig[];
}

const BLUE_SKY: Triple = [0.55, 0.82, 1.0];

/**
 * Changes the size of all arenas at once: planets, the space between them and the camera.
 * Smaller planets need more gravity, or fast fighters nearly go into orbit when they jump.
 */
const SIZE = 0.75;

/** Half-edge of the cube whose corners hold the four CLUSTER planets. */
const T = 30 / Math.sqrt(3);

export const ARENAS: Readonly<Record<ArenaKey, ArenaConfig>> = {
  TINY: {
    orbitDistance: 52 * SIZE,
    leashDistance: 29 * SIZE,
    planets: [planet('LUNA-S', [0, 0, 0], 18, 29, [0.94, 1.0, 1.08], BLUE_SKY)],
  },
  MEDIUM: {
    orbitDistance: 78 * SIZE,
    leashDistance: 39 * SIZE,
    planets: [planet('ORBITA', [0, 0, 0], 28, 27, [0.94, 1.0, 1.1], BLUE_SKY)],
  },
  LARGE: {
    orbitDistance: 114 * SIZE,
    leashDistance: 53 * SIZE,
    planets: [planet('SOLARIS', [0, 0, 0], 42, 27, [0.95, 1.0, 1.06], BLUE_SKY)],
  },
  GIANT: {
    orbitDistance: 148 * SIZE,
    leashDistance: 67 * SIZE,
    planets: [planet('COLOSSUS', [0, 0, 0], 56, 27.5, [0.92, 0.98, 1.08], BLUE_SKY)],
  },
  BINARY: {
    orbitDistance: 116 * SIZE,
    leashDistance: 60 * SIZE,
    planets: [
      planet('ALPHA', [-28, 0, 0], 20, 26, [0.96, 1.0, 1.05], BLUE_SKY),
      planet('BETA', [28, 0, 0], 20, 26, [0.84, 0.96, 1.14], [0.48, 0.76, 1.0]),
    ],
  },
  CLUSTER: {
    orbitDistance: 132 * SIZE,
    leashDistance: 58 * SIZE,
    planets: [
      planet('CORE-A', [T, T, T], 16, 25, [0.95, 1.0, 1.06], BLUE_SKY),
      planet('TITAN-B', [T, -T, -T], 16, 25, [1.08, 0.98, 0.9], [0.95, 0.78, 0.58]),
      planet('FROST-C', [-T, T, -T], 16, 25, [0.9, 1.02, 1.14], [0.62, 0.88, 1.0]),
      planet('IRON-D', [-T, -T, T], 16, 25, [0.84, 0.88, 0.96], [0.68, 0.74, 0.95]),
    ],
  },
  ARCHIPELAGO: {
    orbitDistance: 146 * SIZE,
    leashDistance: 75 * SIZE,
    planets: [
      planet('HUB', [0, 0, 0], 21, 26, [0.95, 1.0, 1.08], BLUE_SKY),
      planet('VESTA', [50, 5, 0], 13, 22.5, [1.06, 0.96, 0.9], [0.92, 0.76, 0.58]),
      planet('CERES', [-50, -5, 0], 13, 22.5, [0.88, 1.0, 1.12], [0.58, 0.84, 1.0]),
      planet('PALLAS', [0, 5, -50], 13, 22.5, [0.96, 0.92, 1.08], [0.76, 0.68, 1.0]),
      planet('JUNO', [0, -5, 50], 13, 22.5, [0.86, 0.94, 0.96], [0.55, 0.9, 0.85]),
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
  const [x, y, z] = center;
  return {
    name,
    center: [x * SIZE, y * SIZE, z * SIZE],
    radius: radius * SIZE,
    gravity,
    tint,
    atmosphere,
  };
}
