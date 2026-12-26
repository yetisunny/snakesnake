import { TorusGeometry } from 'three';
import {
  ball,
  BLACK,
  BLUE,
  box,
  BREAD,
  build,
  CREAM,
  GOLD,
  GREEN,
  ICE,
  IRON,
  LAMP,
  ORANGE,
  pair,
  PINK,
  PURPLE,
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

/** For the crashes in partyActs.ts. */
export const PARTY_PROPS = {
  pie: () => {
    // Flies towards +Z, with the cream first.
    const dish = build(
      [tube(1.35, 1.0, 0.45, 14), BREAD, [0, 0, 0], [Math.PI / 2, 0, 0]],
      [new TorusGeometry(1.32, 0.14, 5, 16), BREAD, [0, 0, 0.2]],
      [tube(1.02, 1.02, 0.05, 14), STEEL, [0, 0, -0.25], [Math.PI / 2, 0, 0]],
    );
    const cream = build(
      [ball(1.1, 2).scale(1, 1, 0.4), WHITE],
      ...[0, 1, 2, 3, 4, 5].map((i): Part => [
        ball(0.4),
        SNOW,
        [Math.sin(i * 1.05) * 0.85, Math.cos(i * 1.05) * 0.85, 0.1],
      ]),
      [ball(0.24), RED, [0, 0, 0.55]],
    );
    return together({ dish, cream });
  },
  drum: () => {
    const kettle = build(
      [tube(1.7, 1.7, 1.3, 16), RED, [0, 0.65, 0]],
      ...[0.1, 1.25].map((y): Part => [
        new TorusGeometry(1.7, 0.1, 5, 18),
        GOLD,
        [0, y, 0],
        [Math.PI / 2, 0, 0],
      ]),
      ...[0, 1, 2, 3, 4, 5].map((i): Part => [
        box(0.1, 1.2, 0.1),
        GOLD,
        [Math.sin(i * 1.05) * 1.72, 0.65, Math.cos(i * 1.05) * 1.72],
      ]),
    );
    const skin = build([tube(1.62, 1.62, 0.08, 16), CREAM, [0, 1.36, 0]]);
    // They turn around their ends, and hit towards the middle.
    const sticks = [-1, 1].map((side) =>
      build(
        [tube(0.09, 0.13, 3.2, 6), WOOD, [0, 0, side * -1.6], [Math.PI / 2, 0, 0]],
        [ball(0.24), CREAM, [0, 0, side * -3.2]],
      ),
    );
    const cymbal = build(
      [tube(0.35, 1.25, 0.18, 16), GOLD, [0, 3.0, 0]],
      [tube(0.06, 0.06, 3.1, 6), STEEL, [0, 1.5, 0]],
      [ball(0.12), IRON, [0, 3.2, 0]],
    );
    return together({ kettle, skin, sticks, cymbal });
  },
  piano: () => {
    // Stands on the ground, and has its keys towards +X.
    const body = build(
      [box(1.3, 2.6, 3.8), IRON, [-0.3, 1.5, 0]],
      [box(0.8, 0.3, 3.8), IRON, [0.6, 1.2, 0]],
      ...Array.from({ length: 9 }, (_, i): Part => [
        box(0.7, 0.12, 0.36),
        WHITE,
        [0.65, 1.42, (i - 4) * 0.4],
      ]),
      ...[-2.5, -1.5, 0.5, 1.5, 2.5].map((i): Part => [
        box(0.4, 0.14, 0.18),
        BLACK,
        [0.5, 1.47, i * 0.4],
      ]),
      ...pair((side): Part => [box(0.2, 1.1, 0.2), IRON, [0.8, 0.55, side * 1.7]]),
      [box(0.08, 0.7, 1.2), CREAM, [0.42, 2.1, 0], [0, 0, 0.15]],
    );
    const lid = build([box(1.4, 0.14, 3.9), IRON, [0.7, 0, 0]]);
    lid.position.set(-1.0, 2.86, 0);
    // One quaver each.
    const notes = [PINK, GOLD, BLUE].map((paint) =>
      build(
        [ball(0.22), paint],
        [box(0.08, 0.8, 0.08), paint, [0, 0.4, -0.18]],
        [box(0.08, 0.14, 0.4), paint, [0, 0.78, -0.35], [0.4, 0, 0]],
      ),
    );
    return together({ body, lid, notes });
  },
  bed: () => {
    // The pillow is at +Z.
    const frame = build(
      [box(2.2, 0.35, 4.0), WOOD, [0, 0.55, 0]],
      [box(2.3, 1.7, 0.2), WOOD, [0, 1.0, 2.0]],
      [box(2.3, 1.0, 0.2), WOOD, [0, 0.7, -2.0]],
      [box(2.0, 0.35, 3.7), SNOW, [0, 0.85, 0]],
      [box(1.5, 0.3, 0.8), WHITE, [0, 1.15, 1.4]],
      ...[-1.9, 1.9].flatMap((z) =>
        pair((side): Part => [box(0.2, 0.5, 0.2), WOOD, [side, 0.25, z]]),
      ),
    );
    const blanket = build(
      [box(2.2, 0.5, 2.5), PURPLE, [0, 0.12, 0]],
      ...[-0.8, 0, 0.8].map((z): Part => [box(2.24, 0.52, 0.2), PINK, [0, 0.12, z]]),
    );
    // Read from +X.
    const snores = Array.from({ length: 3 }, () =>
      build(
        [box(0.1, 0.13, 0.7), WHITE, [0, 0.35, 0]],
        [box(0.1, 0.13, 0.85), WHITE, [0, 0, 0], [0.8, 0, 0]],
        [box(0.1, 0.13, 0.7), WHITE, [0, -0.35, 0]],
      ),
    );
    return together({ frame, blanket, snores });
  },
  bath: () => {
    const tub = build(
      [box(1.9, 1.0, 3.3), SNOW, [0, 0.8, 0]],
      [box(2.1, 0.18, 3.5), WHITE, [0, 1.32, 0]],
      ...[-1.2, 1.2].flatMap((z) => pair((side): Part => [ball(0.25), GOLD, [side * 0.7, 0.2, z]])),
      [tube(0.1, 0.1, 0.9, 6), STEEL, [0, 1.8, -1.6]],
      [tube(0.1, 0.1, 0.6, 6), STEEL, [0, 2.2, -1.35], [Math.PI / 2, 0, 0]],
    );
    const foam = build(
      ...Array.from({ length: 14 }, (_, i): Part => [
        ball(0.34 + (i % 3) * 0.1),
        i % 2 ? WHITE : SNOW,
        [((i % 3) - 1) * 0.55, 1.42, (i / 13 - 0.5) * 2.7],
      ]),
    );
    const bubbles = Array.from({ length: 8 }, (_, i) =>
      build([ball(0.3 + (i % 3) * 0.14, 2), SOAP]),
    );
    return together({ tub, foam, bubbles });
  },
  puppet: () => {
    const cross = build(
      [box(0.2, 0.16, 2.6), WOOD],
      [box(1.4, 0.16, 0.2), WOOD],
      [tube(0.32, 0.4, 0.9, 8), PINK, [0, 0.5, 0]],
      ...[-0.3, -0.1, 0.1, 0.3].map((z): Part => [box(0.5, 0.2, 0.17), PINK, [0.15, 0.1, z]]),
      [tube(0.5, 0.42, 9, 8), PURPLE, [0, 5.3, 0]],
    );
    // 1 high.
    const strings = [0, 1, 2].map(() => build([box(0.045, 1, 0.045), WHITE]));
    // Faces +X.
    const scissors = build(
      ...pair((side): Part => [
        box(0.08, 0.2, 1.9),
        STEEL,
        [side * 0.05, side * 0.12, -0.5],
        [side * 0.2, 0, 0],
      ]),
      ...pair((side): Part => [
        new TorusGeometry(0.32, 0.09, 5, 10).rotateY(Math.PI / 2),
        RED,
        [0, side * -0.35, 0.75],
      ]),
    );
    return together({ cross, strings, scissors });
  },
  hamster: () => {
    const wheel = build(
      ...pair((side): Part => [
        new TorusGeometry(1.7, 0.09, 5, 22).rotateY(Math.PI / 2),
        BLUE,
        [side * 0.75, 0, 0],
      ]),
      ...Array.from({ length: 16 }, (_, i): Part => [
        box(1.5, 0.07, 0.22),
        i % 4 ? STEEL : GOLD,
        [0, Math.cos((i * Math.PI) / 8) * 1.7, Math.sin((i * Math.PI) / 8) * 1.7],
        [(i * Math.PI) / 8, 0, 0],
      ]),
      ...[0, 1].map((i): Part => [box(0.07, 3.4, 0.09), BLUE, [-0.75, 0, 0], [i * 1.57, 0, 0]]),
    );
    const stand = build(
      ...pair((side): Part => [
        box(0.14, 2.3, 0.14),
        ORANGE,
        [-0.95, 0.95, side * 0.65],
        [side * -0.55, 0, 0],
      ]),
      [box(2.2, 0.14, 3.0), ORANGE, [0, 0.07, 0]],
    );
    return together({ wheel, stand });
  },
  boxed: () => {
    const card = build(
      [box(0.12, 3.6, 2.6), PINK, [-0.62, 1.8, 0]],
      [box(1.3, 0.12, 2.6), PINK, [0, 0.06, 0]],
      ...pair((side): Part => [box(1.3, 2.8, 0.1), PINK, [0, 1.4, side * 1.27]]),
      ...[0, 1, 2, 3, 4, 5].map((i): Part => [
        box(0.03, 2.0, 0.22),
        GOLD,
        [-0.54, 1.5, 0],
        [(i * Math.PI) / 6, 0, 0],
      ]),
    );
    const front = build(
      [box(0.06, 2.7, 2.5), ICE, [0.62, 1.4, 0]],
      [box(0.14, 0.8, 2.6), PURPLE, [0.62, 3.1, 0]],
      ...[-0.8, -0.4, 0, 0.4, 0.8].map((z): Part => [box(0.05, 0.35, 0.24), LAMP, [0.72, 3.1, z]]),
      [box(0.05, 0.5, 0.7), RED, [0.68, 0.4, -0.8]],
    );
    return together({ card, front });
  },
  vending: () => {
    // Everything is on sale at the side of +X.
    const machine = build(
      [box(0.3, 4.4, 3.2), RED, [-0.95, 2.2, 0]],
      ...pair((side): Part => [box(2.0, 4.4, 0.2), RED, [0, 2.2, side * 1.6]]),
      [box(2.0, 0.4, 3.2), RED, [0, 4.4, 0]],
      [box(2.0, 1.0, 3.2), RED, [-0.05, 0.5, 0]],
      [box(0.06, 0.55, 1.8), BLACK, [0.98, 0.55, 0.3]],
      [box(0.08, 0.7, 0.4), STEEL, [0.98, 0.6, -1.15]],
      [ball(0.09), LAMP, [1.04, 0.8, -1.15]],
      ...[-1.1, -0.65, 0.65, 1.1].flatMap((z, i) =>
        [1.0, 2.75].map((y, k): Part => [
          box(0.5, 0.75, 0.34),
          [GOLD, GREEN, BLUE, ORANGE][(i + k) % 4],
          [0.1, y + 0.45, z],
        ]),
      ),
      ...pair((side): Part => [box(1.5, 0.08, 0.95), STEEL, [0, 2.72, side * 1.05]]),
    );
    const glass = build([box(0.06, 3.2, 3.0), ICE, [0.95, 2.6, 0]]);
    return together({ machine, glass });
  },
  nesting: () => {
    // The largest first. The tops start at their own bottoms, and all look towards +X.
    const make = (paint: Part[1], scarf: Part[1]) => {
      const bottom = build(
        [tube(1.0, 0.72, 1.1, 14), paint, [0, 0.55, 0]],
        [new TorusGeometry(1.0, 0.07, 5, 16), GOLD, [0, 1.08, 0], [Math.PI / 2, 0, 0]],
        ...[-0.4, 0, 0.4].map((z): Part => [ball(0.15), CREAM, [0.85, 0.6, z]]),
      );
      const top = build(
        [tube(0.72, 1.0, 0.6, 14), paint, [0, 0.3, 0]],
        [ball(0.78, 2), scarf, [0, 1.0, 0]],
        [ball(0.55, 2).scale(0.5, 1, 1), CREAM, [0.52, 1.0, 0]],
        ...pair((side): Part => [ball(0.08), BLACK, [0.78, 1.08, side * 0.2]]),
        ...pair((side): Part => [ball(0.1), PINK, [0.74, 0.9, side * 0.32]]),
        [box(0.06, 0.06, 0.2), RED, [0.8, 0.78, 0]],
      );
      return { bottom, top };
    };
    const dolls = [make(RED, GOLD), make(BLUE, PINK), make(GREEN, PURPLE)];
    const { object } = together({
      bottoms: dolls.map(({ bottom }) => bottom),
      tops: dolls.map(({ top }) => top),
    });
    return { object, dolls };
  },
};
