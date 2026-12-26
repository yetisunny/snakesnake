import { TorusGeometry } from 'three';
import {
  ball,
  BLACK,
  BLUE,
  box,
  build,
  cone,
  eyes,
  GOLD,
  GREY,
  IRON,
  LAMP,
  ORANGE,
  PINK,
  RED,
  SNOW,
  SOAP,
  STEEL,
  together,
  tube,
  WHITE,
  WOOD,
  type Part,
} from './workshop';

/** For the crashes in gadgetActs.ts. */
export const GADGET_PROPS = {
  washer: () => {
    const machine = build(
      [box(2.2, 2.9, 2.6), SNOW, [-0.1, 1.45, 0]],
      [box(0.1, 0.45, 2.4), STEEL, [1.02, 2.6, 0]],
      [tube(0.14, 0.14, 0.12, 8), RED, [1.1, 2.6, 0.8], [0, 0, Math.PI / 2]],
      [tube(0.14, 0.14, 0.12, 8), BLUE, [1.1, 2.6, 0.4], [0, 0, Math.PI / 2]],
      [tube(0.95, 0.95, 0.04, 16), BLACK, [1.03, 1.3, 0], [0, 0, Math.PI / 2]],
      [new TorusGeometry(0.98, 0.12, 6, 18).rotateY(Math.PI / 2), STEEL, [1.05, 1.3, 0]],
    );
    // Turns around its side.
    const door = build(
      [tube(0.92, 0.92, 0.06, 16), SOAP, [0, 0, 1.0], [0, 0, Math.PI / 2]],
      [new TorusGeometry(0.92, 0.1, 6, 18).rotateY(Math.PI / 2), BLUE, [0, 0, 1.0]],
    );
    door.position.set(1.95, 1.3, -1.0);
    const suds = Array.from({ length: 7 }, (_, i) => build([ball(0.1 + (i % 3) * 0.05), WHITE]));
    return together({ machine, door, suds });
  },
  fan: () => {
    // Blows towards +X.
    const stand = build(
      [tube(0.95, 1.1, 0.24, 14), BLUE, [0, 0.12, 0]],
      [tube(0.14, 0.14, 1.6, 8), STEEL, [0, 0.9, 0]],
      [tube(0.4, 0.4, 0.8, 10), BLUE, [-0.25, 2.1, 0], [0, 0, Math.PI / 2]],
      ...[1.55, 1.05, 0.55].map((r): Part => [
        new TorusGeometry(r, 0.05, 5, 20).rotateY(Math.PI / 2),
        STEEL,
        [0.55, 2.1, 0],
      ]),
      ...[0, 1, 2, 3].map((i): Part => [
        box(0.05, 3.1, 0.05),
        STEEL,
        [0.55, 2.1, 0],
        [(i * Math.PI) / 4, 0, 0],
      ]),
    );
    const blades = build(
      ...[0, 1, 2].map((i): Part => {
        const angle = (i / 3) * Math.PI * 2;
        return [
          box(0.08, 1.3, 0.75),
          RED,
          [0, Math.cos(angle) * 0.75, Math.sin(angle) * 0.75],
          [angle, 0.4, 0],
        ];
      }),
      [ball(0.25), GOLD],
    );
    blades.position.set(0.3, 2.1, 0);
    return together({ stand, blades });
  },
  stamp: () => {
    const stamp = build(
      [box(2.2, 0.25, 2.6), RED, [0, 0.13, 0]],
      [box(2.3, 0.45, 2.7), WOOD, [0, 0.48, 0]],
      [tube(0.35, 0.55, 1.5, 9), WOOD, [0, 1.4, 0]],
      [ball(0.7, 2), WOOD, [0, 2.4, 0]],
    );
    const print = build(
      [new TorusGeometry(1.5, 0.1, 4, 20).scale(1, 1, 0.3), RED, [0, 0.05, 0], [Math.PI / 2, 0, 0]],
      ...[-1, 1].map((side): Part => [
        box(0.26, 0.04, 2.6),
        RED,
        [0, 0.07, 0],
        [0, side * 0.785, 0],
      ]),
    );
    return together({ stamp, print });
  },
  mousetrap: () => {
    const board = build(
      [box(2.4, 0.26, 5.4), WOOD, [0, 0.13, 0]],
      [new TorusGeometry(0.3, 0.09, 5, 9).rotateY(Math.PI / 2), STEEL, [0.5, 0.42, 0]],
      [new TorusGeometry(0.3, 0.09, 5, 9).rotateY(Math.PI / 2), STEEL, [-0.5, 0.42, 0]],
      [tube(0.07, 0.07, 2.3, 6), STEEL, [0, 0.42, 0], [0, 0, Math.PI / 2]],
    );
    const cheese = build(
      [tube(0.6, 0.6, 0.5, 3), GOLD, [0, 0.5, 0]],
      [ball(0.13), ORANGE, [0.3, 0.6, 0.15]],
      [ball(0.1), ORANGE, [0.3, 0.45, -0.12]],
    );
    // Lies on the side of +Z until it swings over.
    const bar = build(
      ...[-1, 1].map((side): Part => [
        tube(0.09, 0.09, 2.3, 6),
        STEEL,
        [side * 0.95, 0, 1.15],
        [Math.PI / 2, 0, 0],
      ]),
      [tube(0.11, 0.11, 2.0, 6), STEEL, [0, 0, 2.3], [0, 0, Math.PI / 2]],
    );
    bar.position.y = 0.42;
    return together({ board, cheese, bar });
  },
  umbrella: () => {
    // 1 wide when it is open. The handle is at the origin.
    const canopy = build(
      [cone(1.65, 0.95, 9), RED],
      [cone(0.75, 0.44, 9), SNOW, [0, 0.29, 0]],
      [tube(1.66, 1.66, 0.09, 9), RED, [0, -0.47, 0]],
      [ball(0.1), GOLD, [0, 0.55, 0]],
    );
    canopy.position.y = 2.1;
    const stick = build(
      [tube(0.06, 0.06, 2.4, 6), IRON, [0, 1.15, 0]],
      [new TorusGeometry(0.2, 0.06, 5, 9, Math.PI), WOOD, [0.2, -0.05, 0], [Math.PI, 0, 0]],
    );
    return together({ canopy, stick });
  },
  elevator: () => {
    const cabin = build(
      [box(0.16, 3.2, 2.7), GREY, [-1.1, 1.6, 0]],
      [box(2.2, 3.2, 0.16), IRON, [0, 1.6, 1.35]],
      [box(2.2, 3.2, 0.16), IRON, [0, 1.6, -1.35]],
      [box(2.3, 0.16, 2.8), STEEL, [0, 0.08, 0]],
      [box(2.3, 0.5, 2.8), STEEL, [0, 3.4, 0]],
      ...[-0.45, 0, 0.45].map((z, i): Part => [ball(0.13), i === 1 ? LAMP : PINK, [1.17, 3.42, z]]),
      [tube(0.05, 0.05, 14, 5), IRON, [0, 10.5, 0]],
    );
    const doors = [-1, 1].map((side) =>
      build(
        [box(0.12, 3.05, 1.28), GOLD, [1.08, 1.63, 0]],
        [box(0.14, 2.4, 0.1), WOOD, [1.1, 1.6, side * -0.45]],
      ),
    );
    const face = build(...eyes(1.05, 3.78, 0.35));
    return together({ cabin, doors, face });
  },
};
