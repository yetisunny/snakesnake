import { TorusGeometry } from 'three';
import {
  ball,
  BLACK,
  box,
  BREAD,
  build,
  cone,
  eyes,
  GOLD,
  GREEN,
  IRON,
  JELLY,
  MEAT,
  openTube,
  ORANGE,
  PINK,
  RED,
  SEAWEED,
  SNOW,
  SOAP,
  STEEL,
  together,
  tube,
  WOOD,
  type Part,
} from './workshop';

/** For the crashes in kitchenActs.ts. */
export const KITCHEN_PROPS = {
  sushi: () => {
    // A roll that lies on its side. Its ends point to the camera and away from it.
    const rice = build([tube(0.85, 0.85, 1.0, 14), SNOW, [0, 0, 0], [0, 0, Math.PI / 2]]);
    const band = build([tube(0.92, 0.92, 0.7, 14), SEAWEED, [0, 0, 0], [0, 0, Math.PI / 2]]);
    const sticks = [-1, 1].map(() =>
      build([tube(0.16, 0.08, 11, 6), WOOD, [0, 5.2, 0]], [tube(0.17, 0.16, 2, 6), RED, [0, 9, 0]]),
    );
    return together({ rice, band, sticks });
  },
  blender: () => {
    const stand = build(
      [tube(0.9, 1.25, 0.9, 10), RED, [0, 0.45, 0]],
      [tube(0.2, 0.2, 0.12, 8), GOLD, [1.05, 0.45, 0], [0, 0, Math.PI / 2]],
    );
    const jar = build(
      [openTube(1.25, 0.95, 2.8), SOAP, [0, 2.3, 0]],
      [new TorusGeometry(1.25, 0.07, 5, 16), STEEL, [0, 3.7, 0], [Math.PI / 2, 0, 0]],
      [box(0.2, 1.6, 0.25), STEEL, [0, 2.4, -1.45]],
    );
    const blades = build(
      [box(1.4, 0.07, 0.22), STEEL, [0, 0, 0], [0.3, 0, 0]],
      [box(0.22, 0.07, 1.4), STEEL, [0, 0, 0], [0, 0, 0.3]],
    );
    blades.position.y = 1.05;
    // 1 high, from the bottom.
    const juice = build([tube(1.15, 0.92, 1, 12).translate(0, 0.5, 0), ORANGE]);
    const straw = build(
      [tube(0.1, 0.1, 6, 6), SNOW, [0, 3, 0]],
      [tube(0.11, 0.11, 0.6, 6), RED, [0, 3.4, 0]],
    );
    return together({ stand, jar, blades, juice, straw });
  },
  pizza: () => {
    const dough = build(
      [tube(1.8, 1.8, 0.14, 16), BREAD],
      [new TorusGeometry(1.75, 0.17, 5, 16), BREAD, [0, 0.05, 0], [Math.PI / 2, 0, 0]],
      [tube(1.6, 1.6, 0.06, 16), RED, [0, 0.09, 0]],
      [tube(1.45, 1.4, 0.06, 9), GOLD, [0, 0.12, 0]],
    );
    const toppings = Array.from({ length: 9 }, (_, i) =>
      i % 3 === 2
        ? build([ball(0.2), GREEN])
        : build([tube(0.27, 0.27, 0.08, 9), i % 3 ? MEAT : RED]),
    );
    return together({ dough, toppings });
  },
  pan: () => ({
    // The middle of the pan is at the origin, and the handle on the side of +Z.
    object: build(
      [tube(1.6, 1.4, 0.14, 16), IRON],
      [new TorusGeometry(1.6, 0.13, 5, 18), STEEL, [0, 0.16, 0], [Math.PI / 2, 0, 0]],
      [box(0.35, 0.16, 2.6), BLACK, [0, 0.2, 2.9], [-0.12, 0, 0]],
    ),
  }),
  soda: () => ({
    // Stands on the ground, 2.3 high.
    object: build(
      [tube(0.85, 0.85, 1.9, 14), RED, [0, 1.15, 0]],
      [tube(0.87, 0.87, 0.5, 14), SNOW, [0, 1.15, 0]],
      [tube(0.7, 0.85, 0.2, 14), STEEL, [0, 2.2, 0]],
      [tube(0.85, 0.7, 0.2, 14), STEEL, [0, 0.1, 0]],
      ...eyes(0.74, 1.6, 0.28),
      [box(0.08, 0.1, 0.5), BLACK, [0.87, 1.15, 0]],
    ),
  }),
  donut: () => {
    // Stands up, with the hole towards the camera.
    const ring = build(
      [new TorusGeometry(1.25, 0.56, 7, 16).rotateY(Math.PI / 2), BREAD],
      [new TorusGeometry(1.25, 0.5, 7, 16).rotateY(Math.PI / 2), PINK, [0.14, 0, 0]],
    );
    const paints = [GREEN, GOLD, SNOW, RED];
    ring.add(
      build(
        ...Array.from({ length: 14 }, (_, i): Part => {
          const angle = (i / 14) * Math.PI * 2;
          const radius = 1.25 + (i % 3) * 0.16 - 0.16;
          return [
            box(0.08, 0.28, 0.09),
            paints[i % 4],
            [0.62, Math.sin(angle) * radius, Math.cos(angle) * radius],
            [i * 1.3, 0, 0],
          ];
        }),
      ),
    );
    return together({ ring });
  },
  tea: () => {
    const cup = build(
      [openTube(1.6, 1.1, 1.7), SNOW, [0, 0.95, 0]],
      [tube(1.1, 0.9, 0.12, 12), SNOW, [0, 0.1, 0]],
      [new TorusGeometry(1.6, 0.09, 5, 18), GOLD, [0, 1.8, 0], [Math.PI / 2, 0, 0]],
      [new TorusGeometry(0.5, 0.13, 5, 12).rotateY(Math.PI / 2), SNOW, [0, 1.05, -1.75]],
      [tube(1.45, 1.4, 0.05, 14), MEAT, [0, 1.35, 0]],
      ...eyes(1.35, 1.1, 0.35),
    );
    const string = build([tube(0.04, 0.04, 14, 5), SNOW, [0, 7, 0]]);
    const label = build([box(0.06, 0.8, 0.7), GOLD], [box(0.08, 0.3, 0.3), GREEN]);
    label.position.y = 3.2;
    return together({ cup, string, label });
  },
  jelly: () => {
    const pudding = build([tube(1.05, 1.5, 2.1, 8), JELLY, [0, 1.05, 0]], ...eyes(1.35, 1.1, 0.4));
    const plate = build([tube(2.1, 1.5, 0.16, 16), SNOW, [0, 0.06, 0]]);
    const spoon = build(
      [ball(0.95, 2).scale(1, 0.35, 0.8), STEEL],
      [box(0.2, 9, 0.35), STEEL, [0, 4.6, -1.3], [-0.12, 0, 0]],
    );
    const cherry = build([ball(0.3), RED, [0, 0.25, 0]], [cone(0.04, 0.5, 4), WOOD, [0, 0.65, 0]]);
    return together({ plate, pudding, cherry, spoon });
  },
};
