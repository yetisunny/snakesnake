import { OctahedronGeometry, TorusGeometry } from 'three';
import {
  around,
  ball,
  BLUE,
  box,
  build,
  cone,
  CREAM,
  eyes,
  GOLD,
  GREEN,
  IRON,
  LAMP,
  ORANGE,
  PINK,
  PURPLE,
  RED,
  SNOW,
  SOAP,
  STEEL,
  together,
  tube,
  WOOD,
  type Part,
} from './workshop';

const PARTY = [RED, GOLD, GREEN, BLUE, PINK, PURPLE, ORANGE];

/** For the crashes in fairActs.ts. */
export const FAIR_PROPS = {
  train: () => {
    const wheels = (z: number): Part[] =>
      [-1, 0, 1].map((x) => [
        tube(0.38, 0.38, 0.16, 10),
        GOLD,
        [x * 0.85, 0.38, z],
        [Math.PI / 2, 0, 0],
      ]);
    // Drives towards +X.
    const engine = build(
      [tube(0.72, 0.72, 2.0, 10), RED, [0.35, 1.25, 0], [0, 0, Math.PI / 2]],
      [box(1.0, 1.9, 1.5), BLUE, [-0.95, 1.6, 0]],
      [box(1.25, 0.16, 1.75), GOLD, [-0.95, 2.6, 0]],
      [box(2.9, 0.3, 1.3), IRON, [0, 0.55, 0]],
      [tube(0.32, 0.2, 0.8, 8), IRON, [0.85, 2.2, 0]],
      [tube(0.25, 0.25, 0.1, 10), LAMP, [1.4, 1.6, 0], [0, 0, Math.PI / 2]],
      [cone(0.75, 0.8, 4), GOLD, [1.65, 0.4, 0], [0, 0, -Math.PI / 2]],
      ...eyes(1.3, 1.3, 0.32),
      ...wheels(0.72),
      ...wheels(-0.72),
    );
    const wagons = [GREEN, PURPLE].map((paint) =>
      build(
        [box(2.1, 1.0, 1.5), paint, [0, 1.05, 0]],
        [box(0.9, 0.12, 0.15), IRON, [1.4, 0.55, 0]],
        ...PARTY.slice(0, 5).map((color, i): Part => [
          ball(0.4),
          color,
          [i * 0.4 - 0.8, 1.6, i % 2 ? 0.3 : -0.3],
        ]),
        ...wheels(0.72),
        ...wheels(-0.72),
      ),
    );
    return together({ engine, wagons });
  },
  pinata: () => {
    const rope = build([tube(0.06, 0.06, 14, 5), CREAM, [0, 7, 0]]);
    // Ends at the hand, which is at the origin.
    const bat = build(
      [tube(0.3, 0.14, 4.2, 9), WOOD, [0, 2.3, 0]],
      [tube(0.16, 0.16, 0.8, 8), RED, [0, 0.4, 0]],
    );
    const frills = build(
      ...PARTY.slice(0, 5).map((paint, i): Part => [
        cone(0.72, 0.42, 9),
        paint,
        [0, 0.55 - i * 0.3, 0],
      ]),
    );
    const candy = Array.from({ length: 16 }, (_, i) =>
      build(
        [ball(0.2), PARTY[i % PARTY.length]],
        [cone(0.14, 0.22, 4), SNOW, [0.26, 0, 0], [0, 0, Math.PI / 2]],
        [cone(0.14, 0.22, 4), SNOW, [-0.26, 0, 0], [0, 0, -Math.PI / 2]],
      ),
    );
    return together({ rope, bat, frills, candy });
  },
  kite: () => {
    // Looks towards +X.
    const kite = build(
      [new OctahedronGeometry(1).scale(0.08, 1.7, 1.25), RED],
      [new OctahedronGeometry(1).scale(0.1, 0.95, 0.7), GOLD],
      ...eyes(0.12, 0.35, 0.3),
      [box(0.08, 0.1, 0.5), IRON, [0.14, -0.15, 0]],
    );
    const tail = Array.from({ length: 6 }, (_, i) =>
      build([box(0.06, 0.24, 0.5), PARTY[i % PARTY.length], [0, 0, 0], [0.4, 0, 0]]),
    );
    const string = build([tube(0.03, 0.03, 1, 4), SNOW]);
    return together({ kite, tail, string });
  },
  snowglobe: () => {
    // Turns around the middle of the glass.
    const globe = build(
      [ball(2.0, 3), SOAP],
      [tube(1.55, 1.85, 0.75, 14), WOOD, [0, -1.75, 0]],
      [tube(1.6, 1.6, 0.14, 14), GOLD, [0, -1.36, 0]],
      [tube(1.35, 1.5, 0.14, 12), SNOW, [0, -1.24, 0]],
      ...[-0.95, 0.95].flatMap((z): Part[] => [
        [cone(0.4, 0.75, 6), GREEN, [-0.55, -0.7, z]],
        [cone(0.3, 0.6, 6), GREEN, [-0.55, -0.3, z]],
      ]),
    );
    const flakes = Array.from({ length: 18 }, () => build([ball(0.075), SNOW]));
    return together({ globe, flakes });
  },
  carousel: () => {
    const wheel = build(
      [tube(2.7, 2.7, 0.24, 18), RED, [0, 0.14, 0]],
      [tube(0.3, 0.3, 4, 8), GOLD, [0, 2, 0]],
      [cone(3.0, 1.3, 12), PINK, [0, 4.4, 0]],
      [tube(3.0, 3.0, 0.3, 12), GOLD, [0, 3.75, 0]],
      [ball(0.3), LAMP, [0, 5.15, 0]],
    );
    // One of them is for the rider.
    const horses = around(4, 1.9, () =>
      build(
        [tube(0.05, 0.05, 3.4, 5), GOLD, [0, 1.9, 0]],
        [box(1.15, 0.5, 0.42), SNOW, [0, 1.0, 0]],
        [box(0.3, 0.75, 0.3), SNOW, [0.5, 1.4, 0], [0, 0, -0.4]],
        [box(0.5, 0.3, 0.3), SNOW, [0.8, 1.7, 0]],
        [box(0.12, 0.6, 0.1), ORANGE, [0.36, 1.55, 0], [0, 0, -0.4]],
        [box(0.45, 0.12, 0.46), PURPLE, [-0.05, 1.28, 0]],
        ...[-0.42, 0.42].map((x): Part => [box(0.14, 0.6, 0.3), SNOW, [x, 0.55, 0], [0, 0, x]]),
      ),
    );
    wheel.add(horses);
    return together({ wheel, horses });
  },
  firework: () => {
    const rocket = build(
      [tube(0.42, 0.42, 1.9, 10), RED],
      [tube(0.44, 0.44, 0.3, 10), GOLD, [0, 0.4, 0]],
      [tube(0.44, 0.44, 0.3, 10), BLUE, [0, -0.3, 0]],
      [cone(0.6, 0.85, 10), GOLD, [0, 1.35, 0]],
      [tube(0.07, 0.07, 2.4, 5), WOOD, [-0.4, -1.5, 0]],
      [new TorusGeometry(0.62, 0.05, 4, 12), CREAM, [0.25, 0.05, 0], [Math.PI / 2, 0, 0]],
      [tube(0.03, 0.03, 0.5, 4), STEEL, [0, -1.15, 0]],
    );
    return together({ rocket });
  },
};
