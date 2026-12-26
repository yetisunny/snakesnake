import { TorusGeometry } from 'three';
import {
  ball,
  BLACK,
  BLUE,
  box,
  build,
  cone,
  GOLD,
  IRON,
  LAMP,
  ORANGE,
  RED,
  SNOW,
  STEEL,
  together,
  tube,
  WHITE,
  WOOD,
  type Part,
} from './workshop';

/** For the crashes in sportActs.ts. */
export const SPORT_PROPS = {
  football: () => {
    // Swings from the origin, 6 above the ground.
    const leg = build(
      [tube(0.5, 0.42, 5, 8), SNOW, [0, -2.4, 0]],
      ...[-3.4, -3.9].map((y): Part => [tube(0.47, 0.47, 0.25, 8), RED, [0, y, 0]]),
      [box(0.75, 0.7, 0.9), BLACK, [0, -5.2, 0]],
      [box(0.75, 0.45, 1.7), BLACK, [0, -5.55, -0.5]],
      ...[-1.1, -0.5, 0.1].map((z): Part => [box(0.6, 0.15, 0.2), GOLD, [0, -5.84, z]]),
    );
    // Opens towards +Z.
    const goal = build(
      [tube(0.12, 0.12, 3.4, 8), WHITE, [-2.4, 1.7, 0]],
      [tube(0.12, 0.12, 3.4, 8), WHITE, [2.4, 1.7, 0]],
      [tube(0.12, 0.12, 5.0, 8), WHITE, [0, 3.4, 0], [0, 0, Math.PI / 2]],
    );
    // Hangs from the bar, and bulges.
    const net = build(
      ...Array.from({ length: 6 }, (_, i): Part => [
        box(0.04, 3.4, 0.04),
        STEEL,
        [i - 2.5 + 0.1, 1.7, -1.3],
      ]),
      ...Array.from({ length: 5 }, (_, i): Part => [
        box(4.8, 0.04, 0.04),
        STEEL,
        [0, 0.4 + i * 0.7, -1.3],
      ]),
      ...[-2.4, 2.4].flatMap((x) =>
        Array.from({ length: 4 }, (_, i): Part => [
          box(0.04, 0.04, 1.3),
          STEEL,
          [x, 0.5 + i * 0.9, -0.65],
        ]),
      ),
    );
    return together({ leg, goal, net });
  },
  basketball: () => {
    const hoop = build(
      [tube(0.16, 0.22, 6, 8), IRON, [0, 3, -1.9]],
      [box(3.0, 2.1, 0.16), WHITE, [0, 6, -1.5]],
      [box(1.1, 0.8, 0.18), RED, [0, 5.7, -1.48]],
      [new TorusGeometry(1.0, 0.09, 6, 16), ORANGE, [0, 5, -0.35], [Math.PI / 2, 0, 0]],
    );
    const net = build(
      ...Array.from({ length: 10 }, (_, i): Part => {
        const angle = (i / 10) * Math.PI * 2;
        return [
          box(0.05, 1.3, 0.05),
          SNOW,
          [Math.sin(angle) * 0.85, -0.65, Math.cos(angle) * 0.85],
        ];
      }),
      [new TorusGeometry(0.85, 0.035, 4, 14), SNOW, [0, -0.6, 0], [Math.PI / 2, 0, 0]],
      [new TorusGeometry(0.8, 0.035, 4, 14), SNOW, [0, -1.2, 0], [Math.PI / 2, 0, 0]],
    );
    net.position.set(0, 5, -0.35);
    return together({ hoop, net });
  },
  pinball: () => {
    const paints = [RED, GOLD, BLUE];
    const bumpers = paints.map((paint) =>
      build(
        [tube(0.95, 1.05, 0.7, 14), WHITE, [0, 0.35, 0]],
        [tube(1.15, 1.15, 0.3, 14), paint, [0, 0.85, 0]],
        [tube(0.7, 0.85, 0.25, 14), LAMP, [0, 1.1, 0]],
      ),
    );
    const flipper = build(
      [box(0.5, 0.45, 2.2), RED, [0, 0.3, -1.0]],
      [tube(0.4, 0.4, 0.6, 10), WHITE, [0, 0.3, 0]],
    );
    return together({ bumpers, flipper });
  },
  trampoline: () => {
    const frame = build(
      [new TorusGeometry(1.9, 0.16, 6, 20), BLUE, [0, 0.9, 0], [Math.PI / 2, 0, 0]],
      ...Array.from({ length: 6 }, (_, i): Part => {
        const angle = (i / 6) * Math.PI * 2;
        return [
          tube(0.08, 0.08, 0.9, 6),
          STEEL,
          [Math.sin(angle) * 1.85, 0.45, Math.cos(angle) * 1.85],
        ];
      }),
    );
    // A bowl that is as deep as something is heavy.
    const sheet = build([cone(1.8, 1, 16).rotateX(Math.PI).translate(0, -0.5, 0), IRON]);
    sheet.position.y = 0.92;
    return together({ frame, sheet });
  },
  slingshot: () => {
    const posts = build(
      [tube(0.22, 0.28, 1.6, 7), WOOD, [0, 0.6, 0]],
      ...[-1, 1].map((side): Part => [
        tube(0.18, 0.2, 2.2, 7),
        WOOD,
        [0, 2.0, side * 0.65],
        [side * 0.62, 0, 0],
      ]),
      ...[-1, 1].map((side): Part => [
        tube(0.24, 0.24, 0.3, 8),
        RED,
        [0, 2.75, side * 1.2],
        [side * 0.62, 0, 0],
      ]),
    );
    const bands = [-1, 1].map(() => build([box(0.12, 1, 0.22), RED]));
    return together({ posts, bands });
  },
  dominoes: () => {
    // They turn around the bottom.
    const stones = Array.from({ length: 6 }, (_, i) => {
      const dots = (i % 3) + 1;
      return build(
        [box(1.5, 2.9, 0.42).translate(0, 1.45, 0), i % 2 ? SNOW : IRON],
        [box(1.3, 0.08, 0.46), RED, [0, 1.45, 0]],
        ...[0.75, 2.15].flatMap((y) =>
          Array.from({ length: dots }, (_, d): Part => [
            tube(0.14, 0.14, 0.48, 8),
            i % 2 ? BLACK : WHITE,
            [(d - (dots - 1) / 2) * 0.42, y + (d - (dots - 1) / 2) * 0.3, 0],
            [Math.PI / 2, 0, 0],
          ]),
        ),
      );
    });
    const finger = build(
      [tube(0.3, 0.34, 9, 8), GOLD, [0, 0, -4.5], [Math.PI / 2, 0, 0]],
      [ball(0.34), GOLD],
    );
    return together({ stones, finger });
  },
};
