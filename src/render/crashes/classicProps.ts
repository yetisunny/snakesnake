import { Group, OctahedronGeometry, TorusGeometry } from 'three';
import {
  beamOf,
  STEEL,
  IRON,
  GREEN,
  BELLY_GREEN,
  RED,
  GOLD,
  WOOD,
  GREY,
  STORM,
  PURPLE,
  SNOW,
  ICE,
  SOAP,
  WATER,
  WIND,
  BLACK,
  WHITE,
  LAMP,
  INSIDE_IRON,
  box,
  tube,
  openTube,
  cone,
  ball,
  EYE,
  PUPIL,
  build,
  around,
  together,
  eyes,
  type Triple,
  type Part,
} from './workshop';

/** For the crashes in groundActs.ts and skyActs.ts, and some of those in bodyActs.ts. */
export const CLASSIC_PROPS = {
  ufo: () => {
    const saucer = build(
      [tube(0.9, 2.1, 0.45, 12), STEEL, [0, 0.2, 0]],
      [tube(2.1, 0.8, 0.4, 12), STEEL, [0, -0.2, 0]],
      [ball(0.55), GREEN, [0, 0.8, 0]],
      [cone(0.05, 0.6, 4), GREEN, [-0.25, 1.5, 0], [0, 0, 0.35]],
      [cone(0.05, 0.6, 4), GREEN, [0.25, 1.5, 0], [0, 0, -0.35]],
    );
    saucer.add(
      around(8, 2.05, () => build([new OctahedronGeometry(0.15), LAMP])),
      around(4, 0.47, () => build([ball(0.17), BLACK, [0, 0.9, 0]])),
    );
    const beam = build([openTube(0.5, 1.5, 4.4), beamOf(0x8dffb0), [0, -2.2, 0]]);
    beam.position.y = -0.3;
    return together({ saucer, beam });
  },
  twinkle: () => {
    const object = new Group();
    const long: Triple[] = [
      [1, 0.09, 0.09],
      [0.09, 1, 0.09],
      [0.09, 0.09, 1],
    ];
    for (const size of long) {
      const ray = build([new OctahedronGeometry(1), WHITE]);
      ray.scale.set(...size);
      object.add(ray);
    }
    return { object };
  },
  ice: () => ({ object: build([box(1.6, 2.1, 1.5), ICE]) }),
  bubble: () => ({
    object: build([ball(1.35, 2), SOAP], [ball(0.16), WHITE, [0.7, 0.75, 0.55]]),
  }),
  angel: () => {
    const halo = build([
      new TorusGeometry(0.36, 0.06, 5, 14),
      LAMP,
      [0, 0, 0],
      [Math.PI / 2, 0, 0],
    ]);
    const wings = [-1, 1].map((side) => {
      const wing = build(
        [box(1.0, 0.28, 0.07), SNOW, [side * 0.55, 0.25, 0], [0, 0, side * 0.5]],
        [box(0.75, 0.24, 0.07), SNOW, [side * 0.45, 0.02, 0], [0, 0, side * 0.2]],
        [box(0.5, 0.2, 0.07), SNOW, [side * 0.35, -0.18, 0]],
      );
      wing.position.set(side * 0.15, 1.05, 0.5);
      return wing;
    });
    const light = build([openTube(0.9, 1.7, 26), beamOf(0xffe9a0), [0, 13, 0]]);
    return together({ halo, wings, light });
  },
  disco: () => {
    const mirror = build([ball(0.75), STEEL], [tube(0.04, 0.04, 12, 4), IRON, [0, 6.6, 0]]);
    mirror.add(around(6, 0.7, () => build([box(0.2, 0.2, 0.12), WHITE])));
    const colors = [0xff3b6b, 0x3bd4ff, 0xffe14d, 0x7dff5a];
    const lights = new Group();
    colors.forEach((color, i) => {
      const light = build([openTube(0.08, 0.8, 5), beamOf(color), [0, -2.5, 0]]);
      light.rotation.set(0.5, (i / colors.length) * Math.PI * 2, 0, 'YXZ');
      lights.add(light);
    });
    return together({ mirror, lights });
  },
  hand: () => {
    const palm = build(
      [box(1.7, 1.5, 0.45), PURPLE, [0, 2.4, 0]],
      [tube(0.5, 0.65, 3, 7), PURPLE, [0, 0.4, 0]],
    );
    const fingers = [-0.63, -0.21, 0.21, 0.63].map((x) => {
      const finger = build(
        [box(0.34, 1.1, 0.36), PURPLE, [0, 0.5, 0]],
        [box(0.26, 0.24, 0.1), LAMP, [0, 0.92, 0.2]],
      );
      finger.position.set(x, 3.1, 0);
      return finger;
    });
    return together({ palm, fingers });
  },
  geyser: () => ({
    // Stands on the ground, 1 high.
    object: build(
      [tube(0.75, 0.5, 1, 9).translate(0, 0.5, 0), WATER],
      [tube(0.35, 0.3, 1.02, 7).translate(0, 0.5, 0), SNOW],
    ),
  }),
  trapdoor: () => {
    const hole = build([tube(1.25, 1.25, 0.04, 16), BLACK, [0, 0.07, 0]]);
    const flaps = [-1, 1].map((side) => {
      const flap = build(
        [box(1.3, 0.1, 2.5), WOOD, [-side * 0.65, 0, 0]],
        [box(0.14, 0.12, 2.52), IRON, [-side * 1.1, 0.01, 0]],
      );
      flap.position.set(side * 1.3, 0.14, 0);
      return flap;
    });
    return together({ hole, flaps });
  },
  shark: () => {
    const fin = build([cone(0.7, 1.5, 4).scale(1, 1, 0.22), GREY, [0, 0.4, 0]]);
    const upper = build(
      [cone(1.25, 2.6, 7).scale(1, 1, 0.9), GREY, [0, 1.3, 0]],
      ...eyes(0.72, 0.95, 0.62),
    );
    upper.add(
      around(9, 1.0, () => build([cone(0.16, 0.42, 4), WHITE, [0, -0.1, 0], [Math.PI, 0, 0]])),
    );
    return together({ fin, upper });
  },
  cannon: () => {
    const barrel = build(
      [openTube(0.78, 0.95, 2.6), INSIDE_IRON, [0, 1, 0]],
      [new TorusGeometry(0.8, 0.13, 5, 12), GOLD, [0, 2.3, 0], [Math.PI / 2, 0, 0]],
      [ball(0.95), IRON, [0, -0.3, 0]],
    );
    barrel.position.y = 0.9;
    const wheels = build(
      [tube(0.75, 0.75, 0.25, 10), WOOD, [0, 0.7, 1.05], [Math.PI / 2, 0, 0]],
      [tube(0.75, 0.75, 0.25, 10), WOOD, [0, 0.7, -1.05], [Math.PI / 2, 0, 0]],
    );
    return together({ barrel, wheels });
  },
  snake: () => {
    const head = build(
      [ball(1.05).scale(1.05, 1.15, 1), GREEN],
      [box(0.12, 0.7, 0.12), RED, [0, 1.35, 0]],
      [EYE, WHITE, [0.75, 0.45, 0.45]],
      [EYE, WHITE, [0.75, 0.45, -0.45]],
      [PUPIL, BLACK, [0.88, 0.5, 0.45]],
      [PUPIL, BLACK, [0.88, 0.5, -0.45]],
    );
    const links = Array.from({ length: 11 }, (_, i) =>
      build([ball(0.85 - i * 0.045), i % 2 ? BELLY_GREEN : GREEN]),
    );
    return together({ head, links });
  },
  anvil: () => ({
    // Stands on the ground.
    object: build(
      [box(1.5, 0.35, 1.1), IRON, [0, 0.18, 0]],
      [box(0.8, 0.6, 0.7), IRON, [0, 0.6, 0]],
      [box(2.0, 0.55, 1.0), IRON, [0, 1.15, 0]],
      [cone(0.4, 1.0, 5), IRON, [1.45, 1.2, 0], [0, 0, -Math.PI / 2]],
    ),
  }),
  boot: () => ({
    // The sole is at Y = 0.
    object: build(
      [box(1.7, 0.3, 3.2), WHITE, [0, 0.15, -0.3]],
      [box(1.5, 0.9, 2.9), RED, [0, 0.75, -0.3]],
      [box(1.45, 1.5, 1.5), RED, [0, 1.6, 0.35]],
      [box(1.5, 0.3, 1.6), SNOW, [0, 2.4, 0.35]],
      [tube(0.6, 0.55, 14, 8), STORM, [0, 9.5, 0.35]],
      ...[-0.3, -0.75, -1.2].map((z): Part => [box(0.9, 0.12, 0.14), WHITE, [0, 1.23, z]]),
    ),
  }),
  claw: () => {
    const cable = build(
      [tube(0.06, 0.06, 16, 5), IRON, [0, 8.3, 0]],
      [tube(0.35, 0.55, 0.5, 8), RED, [0, 0.3, 0]],
    );
    const prongs = Array.from({ length: 3 }, () => {
      const prong = build(
        [box(0.16, 1.1, 0.16), STEEL, [0, -0.45, 0.35], [-0.6, 0, 0]],
        [box(0.16, 1.0, 0.16), STEEL, [0, -1.3, 0.45], [0.5, 0, 0]],
      );
      return prong;
    });
    prongs.forEach((prong, i) => prong.rotation.set(0, (i / 3) * Math.PI * 2, 0, 'YXZ'));
    return together({ cable, prongs });
  },
  storm: () => {
    const cloud = build(
      [ball(1.0), STORM],
      [ball(0.75), STORM, [1.0, -0.15, 0.2]],
      [ball(0.8), STORM, [-0.95, -0.1, -0.1]],
      [ball(0.7), STORM, [0.2, 0.1, 0.8]],
      [ball(0.7), STORM, [-0.2, 0, -0.8]],
      ...eyes(1.6, -0.1, 0.3),
    );
    const bolt = build(
      [box(0.22, 1.2, 0.22), LAMP, [0.15, -0.6, 0], [0, 0, 0.45]],
      [box(0.22, 1.0, 0.22), LAMP, [0.1, -1.25, 0], [0, 0, -0.9]],
      [box(0.18, 1.5, 0.18), LAMP, [0, -2.1, 0], [0, 0, 0.4]],
    );
    const ash = build([cone(0.75, 0.65, 8), IRON, [0, 0.3, 0]], ...eyes(0.42, 0.5, 0.22));
    return together({ cloud, bolt, ash });
  },
  present: () => {
    const crate = build(
      [box(1.9, 2.1, 1.9), PURPLE, [0, 1.05, 0]],
      [box(0.36, 2.12, 1.94), GOLD, [0, 1.05, 0]],
      [box(1.94, 2.12, 0.36), GOLD, [0, 1.05, 0]],
    );
    const lid = build(
      [box(2.15, 0.35, 2.15), PURPLE, [0, 0.17, 0]],
      [box(0.38, 0.37, 2.19), GOLD, [0, 0.17, 0]],
      [ball(0.3), GOLD, [0.28, 0.5, 0]],
      [ball(0.3), GOLD, [-0.28, 0.5, 0]],
    );
    return together({ crate, lid });
  },
  tornado: () => {
    const rings = Array.from({ length: 7 }, (_, i) => {
      const ring = build(
        [tube(0.75 + i * 0.3, 0.5 + i * 0.3, 0.6, 9), WIND],
        [box(0.2, 0.2, 0.2), WOOD, [0.7 + i * 0.3, 0, 0]],
      );
      ring.position.y = 0.4 + i * 0.7;
      return ring;
    });
    return together({ rings });
  },
};
