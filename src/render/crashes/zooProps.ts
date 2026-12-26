import { Group } from 'three';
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
  GREY,
  IRON,
  MEAT,
  ORANGE,
  PINK,
  PURPLE,
  RED,
  SNOW,
  STEEL,
  together,
  tube,
  WATER,
  WHITE,
  WIND,
  type Part,
} from './workshop';

const pair = (make: (side: number) => Part): Part[] => [-1, 1].map(make);

/** For the crashes in zooActs.ts. All of them look towards +X. */
export const ZOO_PROPS = {
  octopus: () => {
    const head = build(
      [ball(1.5, 2).scale(1, 1.15, 1), PURPLE, [0, 1.2, 0]],
      ...eyes(1.4, 1.5, 0.5),
      [box(0.1, 0.12, 0.7), BLACK, [1.45, 0.85, 0]],
    );
    // Every arm is a row of balls, that zooActs.ts bends.
    const arms = Array.from({ length: 4 }, () =>
      Array.from({ length: 9 }, (_, i) => build([ball(0.42 - i * 0.03), i % 2 ? PINK : PURPLE])),
    );
    const group = new Group();
    group.add(head, ...arms.flat());
    return { object: group, head, arms };
  },
  spider: () => {
    const body = build(
      [ball(1.05, 2), IRON, [-0.5, 0.3, 0]],
      [ball(0.65), IRON, [0.6, 0, 0]],
      ...eyes(1.12, 0.12, 0.25),
      ...pair((side) => [cone(0.09, 0.35, 5), WHITE, [1.05, -0.5, side * 0.18], [Math.PI, 0, 0]]),
    );
    const legs = Array.from({ length: 8 }, (_, i) => {
      const side = i < 4 ? -1 : 1;
      const leg = build(
        [box(0.12, 0.12, 1.3), IRON, [0, 0.35, side * 0.6], [-side * 0.6, 0, 0]],
        [box(0.1, 1.5, 0.1), IRON, [0, 0, side * 1.25], [side * -0.15, 0, 0]],
      );
      leg.position.x = 0.55 - (i % 4) * 0.36;
      return leg;
    });
    const thread = build([tube(0.035, 0.035, 20, 4), SNOW, [0, 10, 0]]);
    const web = build(
      ...Array.from({ length: 6 }, (_, i): Part => [
        tube(0.5 - Math.abs(i - 2.5) * 0.06, 0.52 - Math.abs(i - 2.5) * 0.06, 0.24, 9),
        i % 2 ? SNOW : CREAM,
        [0, i * 0.29 - 0.72, 0],
        [0.12, 0, i % 2 ? 0.14 : -0.14],
      ]),
    );
    return together({ body, legs, thread, web });
  },
  elephant: () => {
    const body = build(
      [ball(1.7, 2).scale(1.15, 0.95, 0.95), GREY, [-0.9, 2.4, 0]],
      [ball(1.05, 2), GREY, [1.1, 3.0, 0]],
      ...pair((side): Part => [
        tube(1.0, 1.0, 0.14, 10),
        STEEL,
        [0.8, 3.1, side * 1.4],
        [Math.PI / 2, 0, side * 0.3],
      ]),
      ...eyes(1.95, 3.4, 0.42),
      ...pair((side): Part => [cone(0.13, 0.9, 6), SNOW, [2.0, 2.4, side * 0.45], [0, 0, -1.9]]),
      ...[0.1, -1.9].flatMap((x) =>
        pair((side): Part => [tube(0.42, 0.46, 1.4, 8), GREY, [x, 0.7, side * 0.75]]),
      ),
    );
    const trunk = Array.from({ length: 7 }, (_, i) => build([ball(0.4 - i * 0.025), GREY]));
    return together({ body, trunk });
  },
  penguins: () => {
    const birds = Array.from({ length: 3 }, () =>
      // On their bellies, with their heads first.
      build(
        [ball(0.75, 2).scale(1.5, 0.75, 0.9), IRON, [0, 0.62, 0]],
        [ball(0.7, 2).scale(1.4, 0.6, 0.8), SNOW, [0.05, 0.48, 0]],
        [ball(0.48), IRON, [1.15, 0.95, 0]],
        [cone(0.16, 0.45, 5), ORANGE, [1.7, 0.9, 0], [0, 0, -Math.PI / 2]],
        ...eyes(1.45, 1.12, 0.22),
        ...pair((side): Part => [
          box(0.8, 0.08, 0.35),
          IRON,
          [-0.1, 0.65, side * 0.8],
          [side * 0.3, side * 0.5, 0],
        ]),
        ...pair((side): Part => [box(0.4, 0.1, 0.25), ORANGE, [-1.25, 0.5, side * 0.25]]),
      ),
    );
    return together({ birds });
  },
  crab: () => {
    const body = build(
      [ball(1.3, 2).scale(0.8, 0.5, 1.2), RED, [0, 1.0, 0]],
      ...pair((side): Part => [tube(0.07, 0.07, 0.6, 5), RED, [0.6, 1.7, side * 0.4]]),
      ...eyes(0.65, 2.05, 0.4),
      [box(0.1, 0.1, 0.6), BLACK, [1.02, 1.05, 0]],
    );
    const legs = Array.from({ length: 6 }, (_, i) => {
      const side = i < 3 ? -1 : 1;
      const leg = build([box(0.14, 1.2, 0.14), RED, [0, -0.45, side * 0.25], [side * -0.45, 0, 0]]);
      leg.position.set(0.5 - (i % 3) * 0.5, 1.0, side * 1.25);
      return leg;
    });
    const claws = [-1, 1].map((side) => {
      const claw = build(
        [tube(0.14, 0.14, 1.1, 6), RED, [0, 0.55, 0]],
        [ball(0.45), RED, [0, 1.25, side * 0.12]],
        [cone(0.2, 0.7, 5), RED, [0, 1.75, side * 0.32]],
        [cone(0.2, 0.7, 5), RED, [0, 1.75, side * -0.12]],
      );
      claw.position.set(0.2, 1.1, side * 1.2);
      return claw;
    });
    return together({ body, legs, claws });
  },
  bees: () => {
    const swarm = Array.from({ length: 9 }, () =>
      build(
        [ball(0.26).scale(1.3, 1, 1), GOLD],
        [tube(0.27, 0.27, 0.12, 8), BLACK, [-0.05, 0, 0], [0, 0, Math.PI / 2]],
        [cone(0.07, 0.25, 4), BLACK, [-0.42, 0, 0], [0, 0, Math.PI / 2]],
        [ball(0.09), WHITE, [0.3, 0.08, 0.1]],
        [ball(0.09), WHITE, [0.3, 0.08, -0.1]],
        [box(0.2, 0.03, 0.75), WIND, [0, 0.27, 0]],
      ),
    );
    return together({ swarm });
  },
  whale: () => {
    // Lies in the ground up to its middle.
    const body = build(
      [ball(2.4, 2).scale(1.0, 0.75, 1.35), BLUE, [0, 0, 0]],
      ...eyes(2.2, 0.75, 1.15),
      [box(0.12, 0.12, 2.2), BLACK, [2.35, 0.25, 0]],
      [cone(0.9, 1.6, 4).scale(1, 1, 0.3), BLUE, [0, 1.3, -3.6], [-0.7, 0, 0]],
    );
    // 1 high.
    const water = build([tube(0.75, 0.35, 1, 10).translate(0, 0.5, 0), WATER]);
    const foam = build(
      ...[0, 1, 2, 3, 4].map((i): Part => [
        ball(0.42),
        SNOW,
        [Math.sin(i * 1.26) * 0.65, 0, Math.cos(i * 1.26) * 0.65],
      ]),
    );
    return together({ body, water, foam });
  },
  dog: () => {
    const body = build(
      [box(2.4, 1.15, 1.1), ORANGE, [0, 1.6, 0]],
      [box(0.8, 0.9, 1.14), CREAM, [0.6, 1.5, 0]],
      [box(1.1, 1.05, 1.05), ORANGE, [1.5, 2.6, 0]],
      [box(0.75, 0.5, 0.7), CREAM, [2.3, 2.4, 0]],
      [ball(0.17), BLACK, [2.7, 2.65, 0]],
      ...eyes(2.05, 2.95, 0.28),
      ...pair((side): Part => [
        box(0.4, 0.85, 0.14),
        MEAT,
        [1.35, 2.65, side * 0.6],
        [side * 0.2, 0, 0],
      ]),
      [box(1.12, 0.16, 1.16), RED, [1.1, 2.15, 0], [0, 0, 0.6]],
    );
    const tail = build([box(0.9, 0.2, 0.2), ORANGE, [-0.45, 0, 0]]);
    tail.position.set(-1.15, 2.05, 0);
    tail.rotation.z = -0.7;
    const legs = [1, -1].flatMap((x) =>
      [-1, 1].map((side) => {
        const leg = build([box(0.3, 1.15, 0.3), ORANGE, [0, -0.55, 0]]);
        leg.position.set(x * 0.9, 1.15, side * 0.38);
        return leg;
      }),
    );
    return together({ body, tail, legs });
  },
  paw: () => ({
    // The bottom is at Y = 0, and the arm comes from above.
    object: build(
      [ball(0.95, 2).scale(0.8, 0.85, 1), SNOW, [0, 0.75, 0]],
      [tube(0.75, 0.7, 11, 9), ORANGE, [0, 6.6, 0]],
      ...[2.5, 4.2, 5.9].map((y): Part => [tube(0.77, 0.77, 0.45, 9), MEAT, [0, y, 0]]),
      ...[-0.5, 0, 0.5].map((z): Part => [ball(0.33), SNOW, [0.35, 0.3, z]]),
      ...[-0.5, 0, 0.5].map((z): Part => [ball(0.15), PINK, [0.62, 0.22, z]]),
      [ball(0.32), PINK, [0.55, 0.75, 0]],
    ),
  }),
  kangaroo: () => {
    const body = build(
      [ball(1.1, 2).scale(0.9, 1.35, 0.95), MEAT, [0, 2.0, 0]],
      [ball(0.85, 2).scale(0.6, 1.2, 0.85), CREAM, [0.55, 1.9, 0]],
      [ball(0.6), MEAT, [0.4, 3.75, 0]],
      [ball(0.36), CREAM, [0.95, 3.6, 0]],
      [ball(0.12), BLACK, [1.28, 3.68, 0]],
      ...eyes(0.85, 3.98, 0.26),
      ...pair((side): Part => [
        cone(0.18, 0.95, 5),
        MEAT,
        [0.2, 4.6, side * 0.32],
        [side * 0.15, 0, 0],
      ]),
      [cone(0.35, 2.2, 6), MEAT, [-1.5, 0.8, 0], [0, 0, 1.2]],
      ...pair((side): Part => [box(0.8, 0.18, 0.2), MEAT, [0.85, 2.75, side * 0.6], [0, 0, -0.5]]),
      ...pair((side): Part => [ball(0.55), MEAT, [0, 1.0, side * 0.75]]),
      ...pair((side): Part => [box(1.5, 0.2, 0.36), MEAT, [0.45, 0.12, side * 0.7]]),
    );
    const pouch = build([ball(0.85, 2).scale(0.55, 0.65, 0.95), CREAM, [1.05, 1.45, 0]]);
    return together({ body, pouch });
  },
  butterfly: () => {
    const cocoon = build(
      [ball(0.75, 2).scale(1, 1.7, 1), CREAM],
      ...[-0.6, -0.2, 0.2, 0.6].map((y): Part => [
        tube(0.72 - Math.abs(y) * 0.2, 0.74 - Math.abs(y) * 0.2, 0.12, 10),
        GOLD,
        [0, y, 0],
        [0, 0, 0.2],
      ]),
    );
    const wings = [-1, 1].map((side) =>
      build(
        [
          tube(1.0, 1.0, 0.06, 9).scale(0.8, 1, 1.1),
          PURPLE,
          [0, 0.55, side * 1.05],
          [0, 0, Math.PI / 2],
        ],
        [tube(0.7, 0.7, 0.06, 9), ORANGE, [0, -0.5, side * 0.8], [0, 0, Math.PI / 2]],
        [tube(0.4, 0.4, 0.08, 8), GOLD, [0, 0.6, side * 1.1], [0, 0, Math.PI / 2]],
      ),
    );
    return together({ cocoon, wings });
  },
};
