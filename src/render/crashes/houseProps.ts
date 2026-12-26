import { TorusGeometry } from 'three';
import {
  STEEL,
  IRON,
  RED,
  GOLD,
  WOOD,
  GREY,
  SNOW,
  WATER,
  PINK,
  BLACK,
  box,
  tube,
  build,
  together,
} from './workshop';

/** For the crashes in houseActs.ts. */
export const HOUSE_PROPS = {
  vacuum: () => {
    // The opening is at Y = 0.
    const nozzle = build(
      [box(1.0, 0.5, 2.0), RED, [0, 0.25, 0]],
      [box(0.7, 0.06, 1.7), BLACK, [0, -0.01, 0]],
      [tube(0.45, 0.6, 0.9, 8), IRON, [0, 0.9, 0]],
    );
    const hose = Array.from({ length: 12 }, (_, i) =>
      build([tube(0.5, 0.5, 0.75, 8), i % 2 ? GREY : IRON, [0, 1.6 + i * 0.8, 0]]),
    );
    return together({ nozzle, hose });
  },
  eraser: () => ({
    // The rubber end is at Y = 0.
    object: build(
      [tube(0.75, 0.68, 1.1, 10), PINK, [0, 0.55, 0]],
      [tube(0.8, 0.8, 0.6, 10), STEEL, [0, 1.35, 0]],
      [tube(0.75, 0.75, 12, 6), GOLD, [0, 7.6, 0]],
    ),
  }),
  plunger: () => {
    // The edge of the rubber is at Y = 0.
    const cup = build(
      [tube(0.35, 0.85, 0.7, 12), RED, [0, 0.35, 0]],
      [tube(0.88, 0.88, 0.14, 12), RED, [0, 0.05, 0]],
    );
    const stick = build([tube(0.11, 0.11, 12, 6), WOOD, [0, 6.6, 0]]);
    return together({ cup, stick });
  },
  toilet: () => {
    const bowl = build(
      [tube(1.0, 0.65, 0.9, 12), SNOW, [0, 0.75, 0]],
      [tube(0.6, 0.8, 0.4, 10), SNOW, [0, 0.2, 0]],
      [new TorusGeometry(0.92, 0.16, 5, 16), STEEL, [0, 1.2, 0], [Math.PI / 2, 0, 0]],
      [tube(0.82, 0.82, 0.04, 14), WATER, [0, 1.17, 0]],
      [box(0.65, 1.5, 1.7), SNOW, [-1.25, 1.75, 0]],
      [box(0.75, 0.16, 1.8), STEEL, [-1.25, 2.55, 0]],
    );
    const lid = build([tube(0.95, 0.95, 0.12, 14), SNOW, [0.95, 0, 0]]);
    lid.position.set(-0.95, 1.35, 0);
    const handle = build([box(0.12, 0.12, 0.5), GOLD, [0, 0, 0.25]]);
    handle.position.set(-0.86, 2.2, 0.5);
    return together({ bowl, lid, handle });
  },
};
