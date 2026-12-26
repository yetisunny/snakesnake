import { TorusGeometry } from 'three';
import {
  around,
  ball,
  BELLY_GREEN,
  BLACK,
  BLUE,
  box,
  build,
  cone,
  CREAM,
  eyes,
  GOLD,
  GREEN,
  IRON,
  MEAT,
  ORANGE,
  pair,
  PINK,
  RED,
  SEAWEED,
  SNOW,
  STEEL,
  together,
  tube,
  WATER,
  WHITE,
  WOOD,
  type Part,
} from './workshop';

/** For the crashes in gardenActs.ts. */
export const GARDEN_PROPS = {
  flytrap: () => {
    const stem = build(
      [tube(0.25, 0.35, 1, 7).translate(0, 0.5, 0), GREEN],
      ...pair((side): Part => [
        ball(0.8).scale(1, 0.15, 0.5),
        GREEN,
        [0, 0.12, side * 1.2],
        [side * 0.2, 0.6, 0],
      ]),
    );
    // Two halves that close around the X axis.
    const jaws = [-1, 1].map((side) =>
      build(
        [ball(1.35, 2).scale(1, 0.22, 0.9), GREEN, [0, 0, side * 1.15]],
        [ball(1.2, 2).scale(1, 0.2, 0.85), PINK, [0, 0.09, side * 1.12]],
        ...[-0.9, -0.45, 0, 0.45, 0.9].map((x): Part => [
          cone(0.09, 0.7, 4),
          CREAM,
          [x, 0.35, side * (2.3 - Math.abs(x) * 0.35)],
          [side * -0.3, 0, 0],
        ]),
      ),
    );
    return together({ stem, jaws });
  },
  flower: () => {
    const pot = build(
      [tube(1.05, 0.75, 1.1, 10), ORANGE, [0, 0.55, 0]],
      [tube(1.2, 1.2, 0.3, 10), ORANGE, [0, 1.1, 0]],
      [tube(1.0, 1.0, 0.06, 10), MEAT, [0, 1.25, 0]],
    );
    // 1 high.
    const stalk = build([tube(0.14, 0.18, 1, 6).translate(0, 0.5, 0), GREEN]);
    const leaves = build(
      ...pair((side): Part => [
        ball(0.55).scale(0.7, 0.16, 1.2),
        GREEN,
        [0, 0, side * 0.65],
        [side * -0.4, 0, 0],
      ]),
    );
    // Faces +X.
    const petals = build(
      ...Array.from({ length: 9 }, (_, i): Part => [
        ball(0.55).scale(0.25, 1.2, 0.75),
        i % 2 ? PINK : RED,
        [-0.35, Math.cos(i * 0.698) * 1.25, Math.sin(i * 0.698) * 1.25],
        [i * 0.698, 0, 0],
      ]),
      [tube(0.95, 0.95, 0.12, 12), GOLD, [-0.35, 0, 0], [0, 0, Math.PI / 2]],
    );
    // Pours towards +Z.
    const can = build(
      [tube(0.7, 0.8, 1.3, 10), BLUE],
      [tube(0.12, 0.16, 1.5, 6), BLUE, [0, 0.25, 1.1], [0.95, 0, 0]],
      [tube(0.35, 0.12, 0.25, 8), STEEL, [0, 0.72, 1.75], [0.95, 0, 0]],
      [new TorusGeometry(0.55, 0.09, 5, 10).rotateY(Math.PI / 2), BLUE, [0, 0.3, -0.7]],
    );
    return together({ pot, stalk, leaves, petals, can });
  },
  mushroom: () => {
    // 1 high.
    const stem = build([tube(0.55, 0.75, 1, 9).translate(0, 0.5, 0), CREAM]);
    const hat = build(
      [ball(1.7, 2).scale(1, 0.55, 1), RED],
      [tube(1.55, 0.7, 0.4, 12), CREAM, [0, -0.4, 0]],
      ...[0, 1, 2, 3, 4].map((i): Part => [
        ball(0.32).scale(1, 0.6, 1),
        WHITE,
        [Math.sin(i * 1.26) * 1.05, 0.65, Math.cos(i * 1.26) * 1.05],
      ]),
    );
    const face = build(...eyes(0.62, 0, 0.28));
    return together({ stem, hat, face });
  },
  snail: () => {
    // Looks towards +X.
    const body = build(
      [ball(1, 2).scale(2.2, 0.45, 0.8), GOLD, [0, 0.35, 0]],
      [ball(0.7, 2).scale(0.9, 1.2, 0.9), GOLD, [1.7, 0.9, 0]],
      ...pair((side): Part => [
        tube(0.07, 0.09, 0.9, 5),
        GOLD,
        [1.95, 1.9, side * 0.3],
        [side * 0.2, 0, -0.2],
      ]),
      ...eyes(2.05, 2.4, 0.4),
      [box(0.1, 0.08, 0.5), BLACK, [2.3, 0.95, 0]],
    );
    const shell = build(
      [tube(1.35, 1.35, 1.0, 14), MEAT, [0, 0, 0], [Math.PI / 2, 0, 0]],
      ...[1.0, 0.6, 0.25].map((r, i): Part => [
        tube(r, r, 1.08 + i * 0.1, 12),
        i % 2 ? MEAT : ORANGE,
        [0.05 * i, -0.05 * i, 0],
        [Math.PI / 2, 0, 0],
      ]),
    );
    shell.position.set(-0.3, 1.7, 0);
    return together({ body, shell });
  },
  apple: () => {
    // Stands on the ground.
    const fruit = build(
      [ball(1.5, 2).scale(1, 0.92, 1), RED, [0, 1.35, 0]],
      [tube(0.08, 0.12, 0.7, 5), WOOD, [0, 2.95, 0], [0.2, 0, 0]],
      [ball(0.45).scale(0.8, 0.18, 1.2), GREEN, [0, 3.0, -0.45], [0.4, 0, 0]],
      [tube(0.42, 0.42, 0.06, 10), BLACK, [1.42, 1.6, 0], [0, 0, Math.PI / 2 - 0.15]],
    );
    // Comes out towards +X.
    const worm = build(
      [ball(0.36), BELLY_GREEN, [0.0, 0, 0]],
      [ball(0.36), GREEN, [-0.35, -0.05, 0]],
      [ball(0.34), BELLY_GREEN, [-0.7, -0.05, 0]],
      [ball(0.34), GREEN, [-1.05, 0, 0]],
      ...eyes(0.22, 0.24, 0.17),
      [box(0.08, 0.06, 0.24), BLACK, [0.34, -0.1, 0]],
    );
    return together({ fruit, worm });
  },
  surf: () => {
    // Rolls towards -Z.
    const wave = build(
      ...[-2, -1, 0, 1, 2].flatMap((x): Part[] => [
        [ball(1.4).scale(1, 0.9, 1.3), BLUE, [x * 1.3, 0.5, 0.9]],
        [ball(1.1), WATER, [x * 1.3, 1.5, 0.3 + (x % 2) * 0.2]],
        [ball(0.55), SNOW, [x * 1.3 + 0.3, 2.45, -0.3]],
        [ball(0.45), WHITE, [x * 1.3 - 0.3, 2.2, -0.8]],
      ]),
    );
    const board = build(
      [ball(1, 2).scale(0.55, 0.1, 1.9), GOLD],
      [box(0.14, 0.04, 3.2), RED, [0, 0.1, 0]],
      [cone(0.25, 0.5, 4).scale(0.3, 1, 1), RED, [0, -0.25, 1.4], [Math.PI, 0, 0]],
    );
    return together({ wave, board });
  },
  cactus: () => ({
    object: build(
      [tube(0.62, 0.68, 2.2, 9), GREEN, [0, 1.1, 0]],
      [ball(0.62), GREEN, [0, 2.2, 0]],
      ...pair((side): Part => [
        tube(0.28, 0.28, 0.9, 7),
        GREEN,
        [0, 1.2 + side * 0.2, side * 0.9],
        [Math.PI / 2, 0, 0],
      ]),
      ...pair((side): Part => [tube(0.28, 0.28, 0.9, 7), GREEN, [0, 1.6 + side * 0.2, side * 1.3]]),
      [ball(0.3), PINK, [0, 2.2, 1.3]],
      ...eyes(0.6, 1.6, 0.25),
      ...[0.4, 0.8, 1.2, 2.0, 2.5].flatMap((y, i) =>
        [0, 1, 2, 3].map((k): Part => [
          cone(0.04, 0.3, 3),
          CREAM,
          [Math.cos(k * 1.57 + i + 0.7) * 0.72, y, Math.sin(k * 1.57 + i + 0.7) * 0.72],
          [0, -(k * 1.57 + i + 0.7), -Math.PI / 2],
        ]),
      ),
    ),
  }),
  timber: () => {
    // Falls around its foot.
    const tree = build(
      [tube(0.35, 0.55, 4.5, 8), WOOD, [0, 2.25, 0]],
      [cone(1.9, 2.4, 8), SEAWEED, [0, 4.2, 0]],
      [cone(1.5, 2.1, 8), GREEN, [0, 5.4, 0]],
      [cone(1.0, 1.7, 8), SEAWEED, [0, 6.5, 0]],
    );
    const stump = build(
      [tube(0.6, 0.75, 0.5, 9), WOOD, [0, 0.25, 0]],
      [tube(0.5, 0.5, 0.04, 9), CREAM, [0, 0.52, 0]],
    );
    // Chops towards -Z.
    const axe = build(
      [tube(0.08, 0.08, 2.2, 6), WOOD, [0, 1.1, 0]],
      [box(0.16, 0.7, 0.9), STEEL, [0, 2.0, -0.3]],
      [box(0.08, 0.9, 0.16), SNOW, [0, 2.0, -0.8]],
    );
    return together({ tree, stump, axe });
  },
  duck: () => ({
    // Stands on the ground, and looks towards +X.
    object: build(
      [ball(1.7, 2).scale(1.2, 0.8, 1), GOLD, [0, 1.3, 0]],
      [ball(1.05, 2), GOLD, [0.9, 3.1, 0]],
      [ball(0.5).scale(1.1, 0.35, 1), ORANGE, [1.95, 2.95, 0]],
      ...eyes(1.72, 3.5, 0.42),
      [cone(0.5, 1.0, 6), GOLD, [-1.9, 2.0, 0], [0, 0, 0.9]],
      ...pair((side): Part => [ball(0.9).scale(1, 0.6, 0.3), ORANGE, [-0.3, 1.5, side * 1.6]]),
    ),
  }),
  mower: () => {
    // Drives towards -Z.
    const machine = build(
      [box(2.4, 0.7, 2.6), RED, [0, 0.75, 0]],
      [box(1.2, 0.6, 1.2), IRON, [0, 1.35, -0.2]],
      [tube(0.35, 0.35, 0.3, 8), STEEL, [0, 1.75, -0.2]],
      ...pair((side): Part => [
        tube(0.07, 0.07, 3.2, 5),
        STEEL,
        [side * 0.8, 2.0, 2.3],
        [0.9, 0, 0],
      ]),
      [box(1.8, 0.14, 0.14), BLACK, [0, 3.0, 3.55]],
      ...[-1, 1].flatMap((z) =>
        pair((side): Part => [
          tube(0.45, 0.45, 0.25, 10),
          BLACK,
          [side * 1.3, 0.45, z],
          [0, 0, Math.PI / 2],
        ]),
      ),
    );
    const grass = around(8, 1.3, () => build([cone(0.12, 0.7, 4), GREEN, [0, 0.3, 0]]));
    return together({ machine, grass });
  },
};
