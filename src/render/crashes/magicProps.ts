import { TorusGeometry } from 'three';
import {
  ball,
  beamOf,
  BLACK,
  BLUE,
  box,
  build,
  cone,
  eyes,
  flat,
  GOLD,
  GREEN,
  IRON,
  LAMP,
  openTube,
  ORANGE,
  PINK,
  PURPLE,
  RED,
  SNOW,
  together,
  tube,
  WATER,
  WHITE,
  WOOD,
  type Part,
} from './workshop';

const pair = (make: (side: number) => Part): Part[] => [-1, 1].map(make);

/** For the crashes in magicActs.ts. */
export const MAGIC_PROPS = {
  magician: () => {
    // Upside down, so that it fits over someone.
    const hat = build(
      [tube(1.0, 1.15, 2.4, 14), IRON, [0, 1.25, 0]],
      [tube(1.17, 1.2, 0.4, 14), RED, [0, 0.35, 0]],
      [tube(1.75, 1.75, 0.1, 16), IRON, [0, 0.06, 0]],
    );
    const wand = build(
      [tube(0.09, 0.09, 2.6, 6), BLACK, [0, 1.3, 0]],
      [tube(0.1, 0.1, 0.45, 6), WHITE, [0, 0.2, 0]],
    );
    const rabbit = build(
      [ball(0.72, 2).scale(1, 1.1, 1), SNOW, [0, 0.7, 0]],
      [ball(0.55, 2), SNOW, [0.15, 1.6, 0]],
      ...eyes(0.56, 1.72, 0.22),
      [ball(0.09), PINK, [0.7, 1.52, 0]],
      ...pair((side): Part => [
        box(0.12, 0.95, 0.24),
        SNOW,
        [0.05, 2.4, side * 0.22],
        [side * 0.12, 0, 0],
      ]),
      ...pair((side): Part => [
        box(0.06, 0.65, 0.12),
        PINK,
        [0.12, 2.38, side * 0.22],
        [side * 0.12, 0, 0],
      ]),
      ...pair((side): Part => [ball(0.26), SNOW, [0.5, 0.18, side * 0.4]]),
    );
    return together({ hat, wand, rabbit });
  },
  lamp: () => {
    // The spout points to -Z.
    const lamp = build(
      [ball(0.95, 2).scale(0.9, 0.55, 1.2), GOLD, [0, 0.85, 0]],
      [tube(0.35, 0.65, 0.35, 9), GOLD, [0, 0.18, 0]],
      [cone(0.45, 0.6, 9), GOLD, [0, 1.5, 0]],
      [ball(0.14), RED, [0, 1.85, 0]],
      [tube(0.16, 0.34, 1.3, 7), GOLD, [0, 1.15, -1.45], [-1.0, 0, 0]],
      [new TorusGeometry(0.45, 0.1, 5, 12).rotateY(Math.PI / 2), GOLD, [0, 1.0, 1.25]],
      [ball(0.16), PURPLE, [0.8, 0.9, 0]],
    );
    return together({ lamp });
  },
  portals: () => {
    const make = (color: number) =>
      build(
        [new TorusGeometry(1.25, 0.13, 6, 20), flat(color), [0, 0, 0], [Math.PI / 2, 0, 0]],
        [tube(1.2, 1.2, 0.02, 20), BLACK],
        [openTube(1.35, 1.2, 0.5), beamOf(color)],
      );
    return together({ below: make(0x3fa9ff), above: make(0xff9a2e) });
  },
  stage: () => {
    const light = build([openTube(0.3, 1.9, 9).translate(0, 4.5, 0), beamOf(0xfff2b0)]);
    const curtains = [-1, 1].map((side) =>
      build(
        ...[0, 1, 2, 3].map((i): Part => [
          tube(0.42, 0.42, 4.8, 7),
          i % 2 ? RED : PINK,
          [i % 2 ? 0 : 0.12, 2.4, side * (0.4 + i * 0.62)],
        ]),
      ),
    );
    const bar = build([box(0.4, 0.5, 6.6), GOLD, [0.1, 4.9, 0]]);
    const tomatoes = [0, 1, 2].map(() =>
      build([ball(0.34, 2), RED], [cone(0.2, 0.15, 5), GREEN, [0, 0.32, 0]]),
    );
    // The hook itself is around the origin, and the stick goes to -Z.
    const hook = build(
      [
        new TorusGeometry(0.75, 0.11, 6, 12, Math.PI * 1.1),
        WOOD,
        [0, 0, 0],
        [Math.PI / 2, 0, -Math.PI / 2],
      ],
      [tube(0.11, 0.11, 14, 6), WOOD, [-0.75, 0, -7], [Math.PI / 2, 0, 0]],
    );
    return together({ light, curtains, bar, tomatoes, hook });
  },
  rainbow: () => {
    const bow = build(
      ...[RED, ORANGE, GOLD, GREEN, BLUE, PURPLE].map((paint, i): Part => [
        new TorusGeometry(3.9 - i * 0.2, 0.12, 5, 22, Math.PI).rotateY(Math.PI / 2),
        paint,
      ]),
    );
    const pot = build(
      [ball(1.0, 2).scale(1, 0.85, 1), IRON, [0, 0.8, 0]],
      [new TorusGeometry(0.82, 0.16, 5, 14), IRON, [0, 1.4, 0], [Math.PI / 2, 0, 0]],
      ...Array.from({ length: 9 }, (_, i): Part => {
        const [angle, far] = [i * 2.4, 0.18 + (i % 3) * 0.22];
        return [
          tube(0.26, 0.26, 0.09, 9),
          LAMP,
          [Math.sin(angle) * far, 1.45 + (2 - (i % 3)) * 0.08, Math.cos(angle) * far],
          [0.4, i, 0.3],
        ];
      }),
    );
    return together({ bow, pot });
  },
  snowman: () => {
    const bottom = build(
      [ball(1.25, 2), SNOW],
      ...[0.35, -0.1].map((y): Part => [ball(0.12), BLACK, [1.24 - Math.abs(y) * 0.1, y, 0]]),
    );
    const middle = build(
      [ball(0.92, 2), SNOW],
      ...[0.25, -0.2].map((y): Part => [ball(0.11), BLACK, [0.92, y, 0]]),
      ...pair((side): Part => [
        tube(0.05, 0.07, 1.5, 5),
        WOOD,
        [0, 0.35, side * 1.4],
        [side * 1.05, 0, 0],
      ]),
    );
    const top = build(
      [ball(0.66, 2), SNOW],
      ...eyes(0.52, 0.16, 0.24),
      [cone(0.12, 0.8, 6), ORANGE, [0.95, -0.05, 0], [0, 0, -Math.PI / 2]],
      ...[-2, -1, 0, 1, 2].map((i): Part => [
        ball(0.055),
        BLACK,
        [0.6, -0.36 + Math.abs(i) * 0.05, i * 0.1],
      ]),
    );
    const hat = build(
      [tube(0.48, 0.5, 0.75, 10), IRON, [0, 0.4, 0]],
      [tube(0.8, 0.8, 0.08, 12), IRON],
      [tube(0.52, 0.52, 0.16, 10), RED, [0, 0.14, 0]],
    );
    const puddle = build([tube(1.5, 1.5, 0.06, 14), WATER, [0, 0.04, 0]]);
    return together({ bottom, middle, top, hat, puddle });
  },
  sun: () => {
    const sun = build(
      [ball(1.5, 2), LAMP],
      ...pair((side): Part => [box(0.12, 0.55, 0.85), BLACK, [1.4, 0.3, side * 0.55]]),
      [box(0.12, 0.12, 0.5), BLACK, [1.45, 0.42, 0]],
      [box(0.1, 0.14, 0.9), RED, [1.42, -0.5, 0]],
    );
    const rays = build(
      ...Array.from({ length: 10 }, (_, i): Part => {
        const angle = (i / 10) * Math.PI * 2;
        return [
          cone(0.3, 0.9, 4),
          GOLD,
          [0, Math.cos(angle) * 2.15, Math.sin(angle) * 2.15],
          [angle, 0, 0],
        ];
      }),
    );
    const puddle = build([tube(1.3, 1.3, 0.06, 13), WATER, [0, 0.04, 0]]);
    return together({ sun, rays, puddle });
  },
};
