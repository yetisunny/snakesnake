import { TorusGeometry } from 'three';
import {
  ball,
  BLACK,
  BLUE,
  box,
  build,
  cone,
  CREAM,
  eyes,
  GOLD,
  GREEN,
  GREY,
  IRON,
  LAMP,
  LAVA,
  MEAT,
  ORANGE,
  pair,
  PINK,
  RED,
  SNOW,
  SOAP,
  STEEL,
  STORM,
  together,
  tube,
  WATER,
  WHITE,
  WOOD,
  BELLY_GREEN,
  type Part,
} from './workshop';

/** For the crashes in adventureActs.ts. */
export const ADVENTURE_PROPS = {
  plank: () => {
    const stand = build(
      [box(1.8, 1.7, 1.2), WOOD, [0, 0.85, 1.6]],
      [box(1.9, 0.16, 1.3), MEAT, [0, 0.5, 1.6]],
      [tube(0.08, 0.08, 4.2, 6), IRON, [-0.6, 2.1, 1.9]],
      [box(0.06, 1.1, 1.6), BLACK, [-0.6, 3.6, 1.05]],
      [ball(0.26), WHITE, [-0.55, 3.7, 1.05]],
      [box(0.08, 0.14, 0.7), WHITE, [-0.52, 3.35, 1.05], [0.4, 0, 0]],
      [box(0.08, 0.14, 0.7), WHITE, [-0.52, 3.35, 1.05], [-0.4, 0, 0]],
    );
    // Turns around the end that is stuck.
    const board = build([box(1.1, 0.14, 5), WOOD, [0, 0, -2.4]]);
    board.position.set(0, 1.75, 1.8);
    const pool = build(
      [tube(1.8, 1.8, 0.06, 16), WATER, [0, 0.12, 0]],
      [tube(1.95, 1.95, 0.05, 16), SNOW, [0, 0.07, 0]],
    );
    return together({ stand, board, pool });
  },
  sarcophagus: () => {
    // Stands up, and opens towards +X.
    const coffin = build(
      [box(0.2, 3.3, 2.0), GOLD, [-0.6, 1.65, 0]],
      ...pair((side): Part => [box(1.2, 3.3, 0.2), GOLD, [0, 1.65, side * 1.0]]),
      [box(1.3, 0.2, 2.2), BLUE, [0, 0.1, 0]],
      [box(1.3, 0.2, 2.2), BLUE, [0, 3.3, 0]],
      [box(0.05, 3.0, 1.8), BLACK, [-0.48, 1.65, 0]],
    );
    // Turns around its side.
    const lid = build(
      [box(0.2, 3.3, 2.2), GOLD, [0, 1.65, 1.1]],
      [ball(0.62, 2).scale(0.5, 1, 1), CREAM, [0.38, 2.55, 1.1]],
      ...pair((side): Part => [box(0.3, 1.1, 0.3), BLUE, [0.12, 2.4, 1.1 + side * 0.7]]),
      [box(0.3, 0.3, 1.7), BLUE, [0.1, 3.1, 1.1]],
      ...pair((side): Part => [ball(0.1), BLACK, [0.67, 2.62, 1.1 + side * 0.22]]),
      [box(0.1, 0.45, 0.14), BLUE, [0.55, 1.95, 1.1]],
      ...[0.5, 0.9, 1.3].map((y, i): Part => [
        box(0.1, 0.2, 1.8),
        i % 2 ? RED : BLUE,
        [0.1, y, 1.1],
      ]),
    );
    lid.position.set(0.62, 0, -1.1);
    return together({ coffin, lid });
  },
  boulder: () => ({
    object: build(
      [ball(2.1, 1), GREY],
      ...[0, 1, 2, 3, 4, 5].map((i): Part => [
        ball(0.75),
        i % 2 ? STORM : STEEL,
        [((i % 3) - 1) * 0.9, Math.sin(i * 1.05) * 1.55, Math.cos(i * 1.05) * 1.55],
      ]),
    ),
  }),
  chest: () => {
    const bottom = build(
      [box(2.0, 1.2, 2.8), WOOD, [0, 0.6, 0]],
      [box(2.06, 0.2, 2.86), GOLD, [0, 1.1, 0]],
      ...pair((side): Part => [box(2.06, 1.22, 0.24), GOLD, [0, 0.6, side * 1.1]]),
      ...[-0.9, -0.45, 0, 0.45, 0.9].map((z): Part => [
        cone(0.16, 0.42, 4),
        WHITE,
        [0.92, 1.35, z],
      ]),
      ...[-0.6, 0, 0.6].map((z): Part => [ball(0.4), LAMP, [-0.2, 1.1, z]]),
    );
    // Turns around its back.
    const lid = build(
      [tube(1.0, 1.0, 2.8, 12).scale(1, 0.75, 1), WOOD, [1, 0.05, 0], [Math.PI / 2, 0, 0]],
      ...pair((side): Part => [
        tube(1.04, 1.04, 0.24, 12),
        GOLD,
        [1, 0.05, side * 1.1],
        [Math.PI / 2, 0, 0],
      ]),
      ...[-0.7, -0.23, 0.23, 0.7].map((z): Part => [
        cone(0.16, 0.42, 4),
        WHITE,
        [1.92, -0.12, z],
        [Math.PI, 0, 0],
      ]),
      ...eyes(1.75, 0.75, 0.4),
    );
    lid.position.set(-1, 1.2, 0);
    const tongue = build([box(1.9, 0.1, 0.8), PINK, [0.95, 0, 0]], [ball(0.4), PINK, [1.9, 0, 0]]);
    tongue.position.y = 1.25;
    return together({ bottom, lid, tongue });
  },
  volcano: () => {
    const mountain = build(
      [tube(0.95, 2.7, 2.6, 9), MEAT, [0, 1.3, 0]],
      [tube(0.75, 0.75, 0.1, 9), LAMP, [0, 2.6, 0]],
      ...[0, 1, 2, 3].map((i): Part => [
        box(0.3, 1.5, 0.12),
        LAVA,
        [Math.sin(i * 1.6 + 0.8) * 1.5, 1.8, Math.cos(i * 1.6 + 0.8) * 1.5],
        [-0.6, i * 1.6 + 0.8, 0],
      ]),
      ...eyes(1.75, 1.35, 0.45),
    );
    // 1 high.
    const lava = build(
      [tube(0.85, 0.6, 1, 9).translate(0, 0.5, 0), LAVA],
      [tube(0.5, 0.35, 1.03, 7).translate(0, 0.5, 0), LAMP],
    );
    return together({ mountain, lava });
  },
  cuckoo: () => {
    // The bird comes out towards +Z.
    const clock = build(
      [box(2.4, 2.5, 1.0), WOOD, [0, 1.9, 0]],
      ...pair((side): Part => [
        box(0.25, 2.2, 1.4),
        MEAT,
        [side * 0.75, 3.6, 0],
        [0, 0, side * 0.85],
      ]),
      [tube(0.7, 0.7, 0.1, 14), CREAM, [0, 1.0, 0.52], [Math.PI / 2, 0, 0]],
      [box(0.08, 0.55, 0.08), BLACK, [0, 1.2, 0.6]],
      [box(0.4, 0.08, 0.08), BLACK, [0.15, 1.0, 0.6]],
      [box(1.0, 1.0, 0.1), BLACK, [0, 2.4, 0.5]],
      [tube(0.15, 0.2, 1.4, 6), IRON, [0, 0.1, 0]],
    );
    // 1 high.
    const spring = build(
      ...Array.from({ length: 8 }, (_, i): Part => [
        new TorusGeometry(0.22, 0.05, 4, 8),
        STEEL,
        [0, i / 7 - 0.5, 0],
        [Math.PI / 2 + 0.25, 0, 0],
      ]),
    );
    const bird = build(
      [ball(0.55, 2), BLUE],
      [ball(0.42), BLUE, [0, 0.55, 0.2]],
      [cone(0.18, 0.7, 5), ORANGE, [0, 0.52, 0.8], [Math.PI / 2, 0, 0]],
      ...pair((side): Part => [ball(0.13), WHITE, [side * 0.3, 0.7, 0.45]]),
      ...pair((side): Part => [ball(0.07), BLACK, [side * 0.36, 0.72, 0.55]]),
      ...pair((side): Part => [box(0.1, 0.4, 0.7), SNOW, [side * 0.55, 0, -0.1]]),
      [cone(0.1, 0.4, 4), RED, [0, 1.05, 0.1]],
    );
    return together({ clock, spring, bird });
  },
  dinosaur: () => {
    // Looks towards +X.
    const body = build(
      [ball(1.5, 2).scale(1.1, 1.2, 0.85), GREEN, [-0.4, 3.0, 0]],
      [ball(1.1, 2).scale(0.8, 1.1, 0.8), BELLY_GREEN, [0.5, 2.8, 0]],
      [cone(0.9, 3.6, 7), GREEN, [-2.9, 2.6, 0], [0, 0, 1.75]],
      // Far too short to do anything with.
      ...pair((side): Part => [box(0.6, 0.16, 0.16), GREEN, [1.3, 3.3, side * 0.5], [0, 0, -0.4]]),
    );
    const legs = [-1, 1].map((side) => {
      const leg = build(
        [box(0.75, 1.9, 0.6), GREEN, [0, -0.8, 0]],
        [box(1.3, 0.4, 0.75), GREEN, [0.3, -1.75, 0]],
        ...[-0.22, 0, 0.22].map((z): Part => [
          cone(0.1, 0.3, 4),
          WHITE,
          [1.05, -1.8, z],
          [0, 0, -1.57],
        ]),
      );
      leg.position.set(-0.3, 2.0, side * 0.85);
      return leg;
    });
    const head = build(
      [box(2.1, 0.8, 1.2), GREEN, [0.9, 0.35, 0]],
      [ball(0.75), GREEN, [0, 0.1, 0]],
      ...eyes(0.65, 0.95, 0.42),
      ...[0.5, 0.95, 1.4, 1.8].flatMap((x) =>
        pair((side): Part => [cone(0.12, 0.32, 4), WHITE, [x, -0.15, side * 0.5], [Math.PI, 0, 0]]),
      ),
    );
    // Turns around its back.
    const jaw = build(
      [box(1.9, 0.3, 1.0), BELLY_GREEN, [0.95, -0.15, 0]],
      ...[0.7, 1.2, 1.7].flatMap((x) =>
        pair((side): Part => [cone(0.1, 0.26, 4), WHITE, [x, 0.1, side * 0.4]]),
      ),
    );
    jaw.position.y = -0.15;
    head.add(jaw);
    const group = together({ body, legs, head });
    return { ...group, jaw };
  },
  banana: () => ({
    object: build(
      [tube(0.2, 0.35, 0.5, 6), GOLD, [0, 0.4, 0]],
      [tube(0.09, 0.12, 0.25, 5), MEAT, [0, 0.72, 0]],
      ...[0, 1, 2, 3].map((i): Part => [
        cone(0.32, 1.6, 4)
          .scale(1, 1, 0.3)
          .rotateX(Math.PI / 2)
          .translate(0, 0, 0.85)
          .rotateX(0.3),
        i % 2 ? GOLD : LAMP,
        [0, 0.42, 0],
        [0, (i * Math.PI) / 2 + 0.4, 0],
      ]),
    ),
  }),
  statue: () => {
    const plinth = build(
      [box(1.9, 0.9, 1.9), STEEL, [0, 0.45, 0]],
      [box(2.1, 0.2, 2.1), GREY, [0, 0.95, 0]],
      [box(0.06, 0.4, 1.1), GOLD, [0.98, 0.45, 0]],
    );
    // A brave pose, from the feet to the head.
    const stones = [
      build(...pair((side): Part => [box(0.3, 0.65, 0.26), GREY, [0, 0.32, side * 0.2]])),
      build([box(0.5, 0.7, 0.85), GREY, [0, 1.0, 0]]),
      build([box(0.22, 0.8, 0.22), GREY, [0.1, 1.6, -0.55], [-0.4, 0, 0]]),
      build([box(0.22, 0.65, 0.22), GREY, [0.1, 0.95, 0.58], [-0.6, 0, 0]]),
      build(
        [box(0.55, 0.5, 0.55), GREY, [0, 1.62, 0]],
        [box(0.06, 0.12, 0.4), IRON, [0.28, 1.66, 0]],
      ),
    ];
    const pigeon = build(
      [ball(0.34).scale(1.3, 0.9, 0.9), STORM],
      [ball(0.21), STORM, [0.36, 0.3, 0]],
      [cone(0.07, 0.24, 4), ORANGE, [0.6, 0.28, 0], [0, 0, -Math.PI / 2]],
      ...pair((side): Part => [ball(0.06), WHITE, [0.48, 0.38, side * 0.14]]),
      ...pair((side): Part => [box(0.45, 0.06, 0.5), STEEL, [-0.05, 0.12, side * 0.4]]),
    );
    const drop = build([ball(0.22).scale(1, 0.6, 1), WHITE]);
    return together({ plinth, stones, pigeon, drop });
  },
  bottle: () => {
    // Lies on its side, with its neck towards -Z.
    const glass = build(
      [tube(1.15, 1.15, 3.0, 14), SOAP, [0, 0, 0.4], [Math.PI / 2, 0, 0]],
      [tube(1.15, 0.45, 0.8, 14), SOAP, [0, 0, -1.5], [Math.PI / 2, 0, 0]],
      [tube(0.45, 0.45, 0.8, 12), SOAP, [0, 0, -2.3], [Math.PI / 2, 0, 0]],
      [new TorusGeometry(0.48, 0.09, 5, 12), WATER, [0, 0, -2.65]],
    );
    const cork = build([tube(0.42, 0.36, 0.7, 10), WOOD, [0, 0, 0], [-Math.PI / 2, 0, 0]]);
    const sea = build(
      ...[-1, 0, 1].flatMap((x) =>
        [-2, -1, 0, 1, 2].map((z): Part => [
          ball(0.7).scale(1, 0.35, 1),
          (x + z) % 2 ? BLUE : WATER,
          [x * 1.1, 0.1, z * 1.1],
        ]),
      ),
    );
    return together({ glass, cork, sea });
  },
};
