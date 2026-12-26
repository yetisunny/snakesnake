import {
  GREEN,
  BELLY_GREEN,
  RED,
  SNOW,
  PINK,
  ORANGE,
  CREAM,
  BLACK,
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

/** For the crashes in animalActs.ts. All of them look towards +X, where the camera ends up. */
export const ANIMAL_PROPS = {
  chicken: () => {
    const body = build(
      [ball(1.05, 2).scale(1.1, 0.9, 0.9), SNOW, [0, 1.6, 0]],
      [cone(0.6, 1.1, 5), SNOW, [-1.1, 2.2, 0], [0, 0, 0.9]],
      [ball(0.6).scale(1, 0.7, 0.3), CREAM, [-0.1, 1.65, 0.95]],
      [ball(0.6).scale(1, 0.7, 0.3), CREAM, [-0.1, 1.65, -0.95]],
    );
    // Turns around the bottom of its neck.
    const head = build(
      [tube(0.38, 0.5, 1.3, 8), SNOW, [0.1, 0.5, 0]],
      [ball(0.52), SNOW, [0.15, 1.25, 0]],
      [cone(0.22, 0.65, 5), ORANGE, [0.8, 1.2, 0], [0, 0, -Math.PI / 2]],
      [box(0.5, 0.35, 0.12), RED, [0.1, 1.85, 0]],
      [ball(0.15), RED, [0.6, 0.85, 0]],
      ...eyes(0.42, 1.42, 0.3),
    );
    head.position.set(0.75, 1.9, 0);
    const legs = [-1, 1].map((side) => {
      const leg = build(
        [tube(0.08, 0.08, 0.9, 5), ORANGE, [0, -0.45, 0]],
        [box(0.55, 0.08, 0.4), ORANGE, [0.15, -0.88, 0]],
      );
      leg.position.set(0, 0.92, side * 0.4);
      return leg;
    });
    const egg = build([ball(0.42, 2).scale(1, 1.3, 1), CREAM, [0, 0.5, 0]]);
    return together({ body, head, legs, egg });
  },
  frog: () => {
    const body = build(
      [ball(1.2, 2).scale(1.1, 0.75, 1.1), GREEN, [0, 0.9, 0]],
      [ball(0.95, 2).scale(1, 0.6, 1), BELLY_GREEN, [0.35, 0.65, 0]],
      [ball(0.42), GREEN, [0.45, 1.75, 0.6]],
      [ball(0.42), GREEN, [0.45, 1.75, -0.6]],
      ...eyes(0.8, 1.8, 0.6),
      [box(0.3, 0.08, 1.3), BLACK, [1.12, 1.05, 0]],
      [ball(0.55).scale(1.3, 0.5, 0.6), GREEN, [-0.3, 0.3, 1.15]],
      [ball(0.55).scale(1.3, 0.5, 0.6), GREEN, [-0.3, 0.3, -1.15]],
    );
    // 1 long, away from the mouth.
    const tongue = build([box(1, 0.2, 0.42).translate(0.5, 0, 0), PINK]);
    const tip = build([ball(0.42), PINK]);
    return together({ body, tongue, tip });
  },
  cow: () => ({
    // Stands on the ground.
    object: build(
      [box(2.6, 1.4, 1.4), SNOW, [0, 1.6, 0]],
      [box(0.8, 0.75, 1.44), BLACK, [-0.6, 1.8, 0]],
      [box(0.6, 0.6, 1.44), BLACK, [0.7, 1.4, 0]],
      [box(0.9, 0.95, 0.95), SNOW, [1.65, 2.35, 0]],
      [box(0.4, 0.5, 1.0), PINK, [2.1, 2.1, 0]],
      ...eyes(2.05, 2.62, 0.3),
      [cone(0.12, 0.45, 5), CREAM, [1.5, 3.0, 0.4], [0.3, 0, 0]],
      [cone(0.12, 0.45, 5), CREAM, [1.5, 3.0, -0.4], [-0.3, 0, 0]],
      [ball(0.4), PINK, [-0.6, 0.85, 0]],
      ...[0.95, -0.95].flatMap((x): Part[] => [
        [box(0.35, 1.0, 0.35), SNOW, [x, 0.5, 0.48]],
        [box(0.35, 1.0, 0.35), SNOW, [x, 0.5, -0.48]],
      ]),
    ),
  }),
  fish: () => ({
    // Stands on its tail, which is at the origin.
    object: build(
      [ball(1.0, 2).scale(0.55, 1.75, 0.9), BLUE, [0, 2.7, 0]],
      [ball(0.8, 2).scale(0.5, 1.5, 0.7), SNOW, [0.2, 2.6, 0]],
      [cone(0.9, 1.3, 4).scale(0.3, 1, 1), ORANGE, [0, 0.6, 0]],
      [cone(0.5, 0.9, 4).scale(0.3, 1, 1), ORANGE, [0, 2.6, 1.05], [-1.2, 0, 0]],
      [cone(0.5, 0.9, 4).scale(0.3, 1, 1), ORANGE, [0, 2.6, -1.05], [1.2, 0, 0]],
      ...eyes(0.42, 3.6, 0.32),
      [ball(0.24), PINK, [0.35, 4.15, 0]],
    ),
  }),
};
