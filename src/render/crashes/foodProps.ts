import { TorusGeometry, type BufferGeometry, type Material } from 'three';
import {
  STEEL,
  GREEN,
  RED,
  GOLD,
  PURPLE,
  SNOW,
  PINK,
  BREAD,
  CREAM,
  MEAT,
  BLACK,
  box,
  tube,
  cone,
  ball,
  build,
  together,
  eyes,
  type Part,
} from './workshop';

/** For the crashes in foodActs.ts. */
export const FOOD_PROPS = {
  toaster: () => {
    // Stands on the ground, with the slot on top.
    const body = build(
      [box(1.3, 1.9, 2.3), STEEL, [0, 0.95, 0]],
      [box(0.75, 0.06, 1.8), BLACK, [0, 1.9, 0]],
      [box(1.36, 0.2, 2.36), RED, [0, 0.12, 0]],
      ...eyes(0.6, 1.25, 0.42),
      [box(0.1, 0.12, 0.6), BLACK, [0.66, 0.75, 0]],
    );
    const lever = build([box(0.35, 0.18, 0.3), BLACK, [0, 0, 1.25]]);
    const toasts = [-1, 1].map((side) => {
      const toast = build([box(0.22, 0.95, 0.95), BREAD], [box(0.24, 0.7, 0.7), CREAM]);
      toast.position.z = side * 0.55;
      return toast;
    });
    return together({ body, lever, toasts });
  },
  burger: () => {
    const layer = (shape: BufferGeometry, paint: Material) => build([shape, paint]);
    const bottom = layer(tube(1.5, 1.35, 0.4, 12), BREAD);
    const lettuce = layer(tube(1.75, 1.6, 0.12, 9), GREEN);
    const patty = layer(tube(1.5, 1.5, 0.35, 12), MEAT);
    const cheese = layer(box(2.4, 0.1, 2.4), GOLD);
    const top = build([ball(1.5, 2).scale(1, 0.5, 1), BREAD]);
    top.add(
      ...[0, 1, 2, 3, 4, 5, 6].map((i) =>
        build([
          box(0.16, 0.08, 0.08),
          CREAM,
          [
            Math.sin(i * 2.4) * (0.3 + i * 0.12),
            0.72 - i * 0.045,
            Math.cos(i * 2.4) * (0.3 + i * 0.12),
          ],
        ]),
      ),
    );
    return together({ bottom, lettuce, patty, cheese, top });
  },
  popcorn: () => ({
    object: build(
      [ball(0.62), SNOW],
      [ball(0.5), SNOW, [0.5, 0.25, 0.3]],
      [ball(0.52), CREAM, [-0.45, 0.3, 0.2]],
      [ball(0.48), SNOW, [0.1, 0.55, -0.4]],
      [ball(0.45), CREAM, [0.2, -0.3, -0.5]],
      [ball(0.4), GOLD, [-0.1, -0.45, 0.25]],
      ...eyes(0.85, 0.2, 0.22),
    ),
  }),
  fork: () => {
    // The tips are at Y = 0.
    const fork = build(
      ...[-0.6, -0.2, 0.2, 0.6].map((z): Part => [box(0.12, 1.9, 0.12), STEEL, [0, 0.95, z]]),
      [box(0.14, 0.5, 1.4), STEEL, [0, 2.1, 0]],
      [box(0.16, 14, 0.3), STEEL, [0, 9.2, 0]],
    );
    const pasta = Array.from({ length: 6 }, (_, i) => {
      const loop = build([
        new TorusGeometry(0.75 + (i % 3) * 0.1, 0.12, 5, 14),
        i % 2 ? CREAM : GOLD,
        [0, 0.35 + i * 0.22, 0],
        [Math.PI / 2 + Math.sin(i * 5) * 0.3, Math.cos(i * 3) * 0.3, 0],
      ]);
      return loop;
    });
    const balls = build([ball(0.35), MEAT, [0.5, 1.7, 0.3]], [ball(0.3), MEAT, [0.2, 1.5, -0.7]]);
    return together({ fork, pasta, balls });
  },
  icecream: () => ({
    // Upside down. The edge of the scoop is at Y = 0.
    object: build(
      [ball(0.8, 2), PINK, [0, 0.35, 0]],
      [ball(0.3), PINK, [0.5, -0.1, 0.35]],
      [ball(0.26), PINK, [0.45, -0.15, -0.4]],
      [cone(0.72, 2.0, 9), BREAD, [0, 1.65, 0]],
      [box(0.13, 0.06, 0.06), GREEN, [0.72, 0.45, 0.2]],
      [box(0.06, 0.13, 0.06), GOLD, [0.7, 0.35, -0.25]],
      [box(0.06, 0.06, 0.13), PURPLE, [0.6, 0.15, 0.5]],
    ),
  }),
};
