import { TorusGeometry } from 'three';
import {
  ball,
  BLACK,
  BLUE,
  box,
  build,
  cone,
  CREAM,
  GOLD,
  GREEN,
  GREY,
  INSIDE_IRON,
  IRON,
  LAMP,
  openTube,
  pair,
  PURPLE,
  RED,
  SKY,
  SNOW,
  SOAP,
  STEEL,
  together,
  tube,
  WHITE,
  type Part,
} from './workshop';

/** The size of one square of the falling blocks. */
export const SQUARE = 0.9;

/** For the crashes in officeActs.ts. */
export const OFFICE_PROPS = {
  cursor: () => {
    // The tip is at the origin.
    const arrow = build(
      [
        cone(1.05, 2.3, 3)
          .scale(1, 1, 0.2)
          .rotateY(Math.PI / 2),
        BLACK,
        [-0.12, -1.05, 0],
      ],
      [
        cone(0.8, 1.8, 3)
          .scale(1, 1, 0.2)
          .rotateY(Math.PI / 2),
        WHITE,
        [0.12, -1.1, 0],
      ],
      [box(0.2, 1.3, 0.6), BLACK, [-0.12, -2.35, 0]],
      [box(0.2, 1.2, 0.34), WHITE, [0.12, -2.25, 0]],
    );
    arrow.rotation.x = 0.45;
    const bin = build(
      [openTube(1.1, 0.85, 2.1), INSIDE_IRON, [0, 1.05, 0]],
      [new TorusGeometry(1.1, 0.1, 5, 14), STEEL, [0, 2.1, 0], [Math.PI / 2, 0, 0]],
      [new TorusGeometry(0.98, 0.06, 5, 14), STEEL, [0, 1.05, 0], [Math.PI / 2, 0, 0]],
      [tube(0.85, 0.85, 0.08, 12), IRON, [0, 0.05, 0]],
    );
    // Turns around its far edge.
    const lid = build(
      [tube(1.0, 1.15, 0.2, 14), STEEL, [0, 0.1, 1.1]],
      [box(0.3, 0.16, 0.5), IRON, [0, 0.28, 1.1]],
    );
    return together({ arrow, bin, lid });
  },
  stapler: () => {
    const base = build(
      [box(1.5, 0.28, 5.4), IRON, [0, 0.14, 1.9]],
      [box(1.1, 0.7, 0.7), IRON, [0, 0.5, 4.1]],
    );
    // Turns around its back.
    const arm = build(
      [box(1.35, 0.75, 5.2), RED, [0, 0.35, -2.4]],
      [box(1.1, 0.3, 5.0), STEEL, [0, -0.1, -2.4]],
      [ball(0.68), RED, [0, 0.4, -4.9]],
    );
    arm.position.set(0, 0.85, 4.1);
    const staple = build(
      [box(0.14, 0.14, 1.9), STEEL, [0, 0.36, 0]],
      ...pair((side) => [box(0.14, 0.4, 0.14), STEEL, [0, 0.18, side * 0.88]]),
    );
    return together({ base, arm, staple });
  },
  shredder: () => {
    const machine = build(
      [box(2.2, 1.3, 3.0), GREY, [0, 2.2, 0]],
      [box(0.8, 0.06, 2.2), BLACK, [0, 2.88, 0]],
      [box(0.08, 0.3, 0.8), LAMP, [1.12, 2.4, 0.8]],
      [ball(0.14), RED, [1.12, 2.4, -0.9]],
      ...pair((side): Part => [box(2.0, 1.6, 0.2), IRON, [0, 0.8, side * 1.35]]),
    );
    // They hang down from their tops.
    const strips = Array.from({ length: 11 }, (_, i) =>
      build([
        box(0.12, 1.55, 0.17).translate(0, -0.775, 0),
        [WHITE, LAMP, SKY][i % 3],
        [0.55 + (i % 3) * 0.2, 0, 0],
      ]),
    );
    return together({ machine, strips });
  },
  magnet: () => ({
    // The poles point down, and end at Y = 0.
    object: build(
      [new TorusGeometry(1.2, 0.4, 7, 14, Math.PI).rotateY(Math.PI / 2), RED, [0, 1.6, 0]],
      ...pair((side): Part => [tube(0.4, 0.4, 1.0, 8), RED, [0, 1.1, side * 1.2]]),
      ...pair((side): Part => [tube(0.42, 0.42, 0.6, 8), SNOW, [0, 0.3, side * 1.2]]),
      [tube(0.07, 0.07, 14, 5), IRON, [0, 9.9, 0]],
    ),
  }),
  paperplane: () => {
    // Flies towards -Z.
    const wings = build(
      [
        cone(1.9, 4.2, 3)
          .rotateY(Math.PI)
          .scale(1, 1, 0.04)
          .rotateX(-Math.PI / 2),
        SNOW,
      ],
      [
        cone(0.7, 4.2, 3)
          .scale(1, 1, 0.08)
          .rotateY(Math.PI / 2)
          .rotateX(-Math.PI / 2),
        CREAM,
        [0, -0.2, 0],
      ],
      ...[0.5, 0.9, 1.3].map((z): Part => [box(1.1 + z * 0.6, 0.02, 0.06), BLUE, [0, 0.12, z]]),
    );
    const sheet = build(
      [box(3, 0.05, 4), SNOW],
      ...[-1.2, -0.4, 0.4, 1.2].map((z): Part => [box(2.4, 0.02, 0.08), BLUE, [0, 0.04, z]]),
    );
    return together({ wings, sheet });
  },
  lightbulb: () => {
    const glass = build(
      [ball(1.55, 2), SOAP, [0, 1.9, 0]],
      [tube(0.95, 0.65, 0.6, 12), SOAP, [0, 0.55, 0]],
    );
    const light = build([ball(1.6, 2), LAMP, [0, 1.9, 0]]);
    const screw = build(
      ...[0, 0.17, 0.34].map((y): Part => [
        new TorusGeometry(0.62, 0.11, 5, 14),
        STEEL,
        [0, y, 0],
        [Math.PI / 2 + 0.1, 0, 0],
      ]),
      [tube(0.6, 0.45, 0.4, 12), IRON, [0, 0.1, 0]],
    );
    return together({ glass, light, screw });
  },
  blocks: () => {
    const piece = (paint: Part[1], ...squares: [column: number, row: number][]) =>
      build(
        ...squares.map(([column, row]): Part => [
          box(SQUARE * 0.95, SQUARE * 0.95, SQUARE * 0.95),
          paint,
          [0, (row + 0.5) * SQUARE, column * SQUARE],
        ]),
      );
    const pieces = [
      piece(GOLD, [1.5, 0], [2.5, 0], [1.5, 1], [2.5, 1]),
      piece(PURPLE, [-1.5, 0], [-2.5, 0], [-2.5, 1]),
      piece(GREEN, [-1.5, 1], [-1.5, 2], [-2.5, 2]),
      piece(BLUE, [-0.5, 2], [0.5, 2], [1.5, 2], [2.5, 2]),
    ];
    // Fills the rows once they are complete.
    const flash = build([box(1.1, SQUARE * 3, SQUARE * 6.1), WHITE, [0, SQUARE * 1.5, 0]]);
    return together({ pieces, flash });
  },
  mail: () => {
    const back = build([box(0.08, 2.4, 3.6), CREAM, [-0.55, 1.2, 0]]);
    const front = build(
      [box(0.08, 2.3, 3.6), WHITE, [0.6, 1.15, 0]],
      ...pair((side): Part => [
        box(0.05, 0.06, 2.1),
        GREY,
        [0.66, 1.65, side * 0.88],
        [side * -0.55, 0, 0],
      ]),
      [box(0.05, 0.6, 0.5), RED, [0.66, 0.5, -1.35]],
      [box(0.05, 0.4, 0.3), CREAM, [0.69, 0.5, -1.35]],
    );
    // Turns around the top of the back.
    const flap = build(
      [box(1.2, 0.08, 3.6), CREAM, [0.6, 0, 0]],
      [ball(0.24), RED, [1.15, 0.1, 0]],
    );
    const wings = [-1, 1].map((side) =>
      build(
        [box(0.12, 0.5, 1.5), WHITE, [0, 0.2, side * 0.75]],
        [box(0.12, 0.4, 1.0), WHITE, [0, -0.15, side * 0.5]],
      ),
    );
    return together({ back, front, flap, wings });
  },
  camera: () => {
    // Looks towards +X.
    const camera = build(
      [box(1.3, 1.5, 2.3), IRON, [0, 2.4, 0]],
      [box(1.34, 0.4, 2.34), STEEL, [0, 2.95, 0]],
      [tube(0.6, 0.6, 0.7, 14), GREY, [0.9, 2.3, 0], [0, 0, Math.PI / 2]],
      [tube(0.42, 0.42, 0.06, 14), BLUE, [1.28, 2.3, 0], [0, 0, Math.PI / 2]],
      [box(0.5, 0.45, 0.8), WHITE, [0.4, 3.4, 0]],
      ...[0, 1, 2].map((i): Part => [
        tube(0.07, 0.07, 1.9, 5),
        WHITE,
        [Math.cos(i * 2.1) * 0.4, 0.85, Math.sin(i * 2.1) * 0.4],
        [Math.sin(i * 2.1) * -0.35, 0, Math.cos(i * 2.1) * 0.35],
      ]),
    );
    const flash = build([ball(1, 2), WHITE]);
    // Faces +X, with room for someone in the middle.
    const photo = build(
      [box(0.1, 3.3, 2.8), WHITE, [-0.1, 1.65, 0]],
      [box(0.06, 2.3, 2.4), BLUE, [-0.05, 1.95, 0]],
      [ball(0.3).scale(0.1, 1, 1), LAMP, [0, 2.7, -0.75]],
      [box(0.07, 0.5, 2.4), GREEN, [-0.04, 1.0, 0]],
    );
    return together({ camera, flash, photo });
  },
  chair: () => {
    const feet = build(
      ...[0, 1, 2, 3, 4].flatMap((i): Part[] => {
        const angle = i * 1.257;
        return [
          [
            box(1.1, 0.12, 0.18),
            IRON,
            [Math.cos(angle) * 0.55, 0.3, -Math.sin(angle) * 0.55],
            [0, angle, 0],
          ],
          [ball(0.15), GREY, [Math.cos(angle) * 1.05, 0.15, -Math.sin(angle) * 1.05]],
        ];
      }),
      [tube(0.12, 0.12, 0.8, 7), STEEL, [0, 0.65, 0]],
    );
    // Whoever sits on it looks towards -Z.
    const seat = build(
      [box(1.5, 0.28, 1.4), PURPLE, [0, 1.1, 0]],
      [box(1.4, 1.7, 0.24), PURPLE, [0, 2.2, 0.75], [0.1, 0, 0]],
      ...pair((side): Part => [box(0.16, 0.12, 0.9), IRON, [side * 0.82, 1.65, 0.1]]),
      ...pair((side): Part => [box(0.12, 0.5, 0.12), IRON, [side * 0.82, 1.4, 0.3]]),
    );
    return together({ feet, seat });
  },
};
