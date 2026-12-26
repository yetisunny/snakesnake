import { OctahedronGeometry, TorusGeometry } from 'three';
import {
  STEEL,
  IRON,
  RED,
  GOLD,
  WOOD,
  PURPLE,
  SNOW,
  PINK,
  ORANGE,
  BLACK,
  LAMP,
  box,
  tube,
  cone,
  ball,
  build,
  together,
  eyes,
  BLUE,
  type Part,
} from './workshop';

/** For the crashes in toyActs.ts. */
export const TOY_PROPS = {
  jackbox: () => {
    const crate = build(
      [box(1.9, 1.8, 1.9), RED, [0, 0.9, 0]],
      [box(1.94, 0.25, 1.94), GOLD, [0, 0.13, 0]],
      [box(1.94, 0.25, 1.94), GOLD, [0, 1.67, 0]],
      [new OctahedronGeometry(0.5), LAMP, [0.75, 0.9, 0]],
    );
    const lid = build([box(1.96, 0.14, 1.96), GOLD, [0.98, 0.07, 0]]);
    lid.position.set(-0.98, 1.8, 0);
    const crank = build(
      [box(0.12, 0.12, 0.4), IRON, [0, 0, 0.2]],
      [box(0.12, 0.6, 0.12), IRON, [0, 0.25, 0.4]],
      [ball(0.17), LAMP, [0, 0.55, 0.45]],
    );
    crank.position.set(0, 0.9, 0.95);
    const coils = Array.from({ length: 8 }, () =>
      build([new TorusGeometry(0.42, 0.07, 5, 12), STEEL, [0, 0, 0], [Math.PI / 2, 0.15, 0]]),
    );
    return together({ crate, lid, crank, coils });
  },
  bowling: () => {
    const roller = build(
      [ball(1.25, 2), PURPLE],
      [ball(0.2), BLACK, [0.35, 1.1, 0.1]],
      [ball(0.2), BLACK, [-0.1, 1.12, 0.35]],
      [ball(0.2), BLACK, [-0.2, 1.12, -0.2]],
    );
    const pins = Array.from({ length: 7 }, () =>
      build(
        [tube(0.17, 0.34, 1.0, 8), SNOW, [0, 0.5, 0]],
        [tube(0.18, 0.18, 0.1, 8), RED, [0, 1.03, 0]],
        [ball(0.24), SNOW, [0, 1.25, 0]],
      ),
    );
    return together({ roller, pins });
  },
  golf: () => {
    // Hangs down from the hands, which are at Y = 0.
    const club = build(
      [tube(0.07, 0.07, 6.2, 6), STEEL, [0, -2.9, 0]],
      [tube(0.13, 0.13, 1.4, 6), BLACK, [0, -0.3, 0]],
      [box(0.45, 0.75, 1.5), IRON, [0, -5.9, 0]],
    );
    const tee = build([cone(0.35, 0.5, 8), ORANGE, [0, 0.25, 0], [Math.PI, 0, 0]]);
    return together({ club, tee });
  },
  pingpong: () => {
    const paddles = [-1, 1].map((side) =>
      build(
        [tube(1.15, 1.15, 0.14, 14), side < 0 ? RED : BLUE, [0, 1.2, 0], [Math.PI / 2, 0, 0]],
        [box(0.3, 1.1, 0.2), WOOD, [0, -0.3, 0]],
      ),
    );
    return together({ paddles });
  },
  yoyo: () => {
    const discs = build(
      [tube(1.05, 1.05, 0.3, 14), RED, [0, 0, 0.62], [Math.PI / 2, 0, 0]],
      [tube(1.05, 1.05, 0.3, 14), RED, [0, 0, -0.62], [Math.PI / 2, 0, 0]],
      [tube(0.5, 0.5, 0.34, 5), LAMP, [0, 0, 0.65], [Math.PI / 2, 0, 0]],
      [tube(0.5, 0.5, 0.34, 5), LAMP, [0, 0, -0.65], [Math.PI / 2, 0, 0]],
    );
    const string = build([tube(0.05, 0.05, 20, 5), SNOW, [0, 10, 0]]);
    return together({ discs, string });
  },
  moles: () => {
    const holes = [-2.3, 0, 2.3].map((z) =>
      build(
        [tube(0.95, 1.2, 0.2, 12), WOOD, [0, 0.06, z]],
        [tube(0.8, 0.8, 0.04, 12), BLACK, [0, 0.17, z]],
      ),
    );
    // The handle ends at the origin, and the head is over the hole.
    const hammer = build(
      [box(3.4, 0.2, 0.2), WOOD, [1.7, 0, 0]],
      [tube(0.7, 0.7, 1.5, 10), RED, [3.4, 0, 0]],
      [tube(0.74, 0.74, 0.25, 10), GOLD, [3.4, -0.7, 0]],
    );
    return together({ holes, hammer });
  },
  seesaw: () => {
    const plank = build(
      [box(1.3, 0.18, 6.6), WOOD],
      [box(1.34, 0.2, 0.3), RED, [0, 0, 3.1]],
      [box(1.34, 0.2, 0.3), RED, [0, 0, -3.1]],
    );
    const base = build([tube(0.1, 0.75, 0.9, 4), BLUE, [0, 0.45, 0]]);
    const pig = build(
      [ball(1.15, 2), PINK, [0, 1.1, 0]],
      [tube(0.36, 0.4, 0.3, 8), PINK, [1.15, 1.1, 0], [0, 0, Math.PI / 2]],
      [ball(0.08), BLACK, [1.32, 1.15, 0.13]],
      [ball(0.08), BLACK, [1.32, 1.15, -0.13]],
      ...eyes(0.95, 1.6, 0.35),
      [cone(0.25, 0.45, 4), PINK, [0.35, 2.15, 0.5], [0.3, 0, 0]],
      [cone(0.25, 0.45, 4), PINK, [0.35, 2.15, -0.5], [-0.3, 0, 0]],
      ...[0.5, -0.5].flatMap((x): Part[] => [
        [tube(0.22, 0.2, 0.5, 6), PINK, [x, 0.2, 0.5]],
        [tube(0.22, 0.2, 0.5, 6), PINK, [x, 0.2, -0.5]],
      ]),
    );
    return together({ plank, base, pig });
  },
};
