import {
  DIRT,
  flail,
  flatten,
  landing,
  link,
  MIDDLE,
  once,
  pose,
  shown,
  TURN,
  watching,
  type CrashAct,
} from './scenery';
import { ENTER, pop, pulse, smooth, speedUp, steady } from './timing';

/** What a shot. What a goal! */
const football: CrashAct = {
  name: 'football',
  seconds: 2.4,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { leg, goal, net } = prop('football');
    const [kick, scores] = [0.42, 0.62];
    const line = -6;
    const smack = once(kick, () => {
      sparks(0, floor + 0.8, 0, { count: 18, speed: 9, color: 0xffffff });
    });
    const cheer = once(scores, () => {
      for (const color of [0xffd84d, 0x5cc8ff, 0xff5c8a]) {
        sparks(0, floor + 3, line, { count: 12, speed: 10, color });
      }
    });
    return (t) => {
      smack(t);
      cheer(t);
      const base = landing(t, floor);
      const back = -1.1 * smooth(t, 0.12, 0.32);
      const swing = 2.1 * smooth(t, 0.34, 0.5);
      leg.position.set(
        0,
        floor + 6 + (1 - smooth(t, 0.05, ENTER)) * 9 + speedUp(t, 0.6, 0.85) * 14,
        0.6,
      );
      leg.rotation.x = back + swing;
      const size = shown(t, 0.04);
      const low = ground(0, line);
      goal.position.set(0, low, line);
      goal.scale.setScalar(size);
      const bulge = pop(t, scores - 0.02, scores + 0.08) * 0.35 * (1 - smooth(t, 0.7, 0.85) * 0.6);
      net.position.copy(goal.position);
      net.scale.set(size, size, size * (1 + bulge));
      const flown = steady(t, kick, scores);
      const slid = smooth(t, scores + 0.02, 0.78);
      const arc = (flown - flown ** 2) * 9;
      const z = (line - 1) * flown;
      const goalY = low + 1.9;
      const stand = base + MIDDLE;
      const y = stand + (goalY - stand) * flown + arc * 0.6 - slid * 1.45;
      flail(rig, t, smooth(t, kick, 0.5) * (1 - slid * 0.7));
      pose(rig, 0, y, z, {
        turn: [-flown * TURN * 1.75, 0, slid * 0.3],
        size: 1 - smooth(t, 0.9, 1) * 0.97,
      });
      focus.set(0, base + 1.2 + arc * 0.2, -3.4 * smooth(t, 0.3, 0.6) * watching(t));
    };
  },
};

/** Two points. */
const basketball: CrashAct = {
  name: 'basketball',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object, net } = prop('basketball');
    const far = -5;
    const bounces = [0.22, 0.34, 0.46];
    const [throws, through] = [0.46, 0.72];
    const thuds = bounces.map((at) =>
      once(at, () => {
        sparks(0, floor, 0, { count: 8, speed: 6, color: DIRT });
      }),
    );
    const swish = once(through, () => {
      sparks(0, ground(0, far) + 4.4, far, { count: 24, speed: 8, color: 0xffa040 });
    });
    return (t) => {
      for (const thud of thuds) thud(t);
      swish(t);
      const base = landing(t, floor);
      const low = ground(0, far);
      object.position.set(0, low, far + 0.35);
      object.scale.setScalar(shown(t));
      const curled = smooth(t, 0.04, 0.18);
      for (const { joint, middle } of rig.legs) {
        joint.rotation.x = 1.8 * curled;
        middle.rotation.x = -1.9 * curled;
      }
      for (const { joint } of rig.arms) joint.rotation.x = 1.3 * curled;
      const hop = pulse(t, 0.08, 0.22) * 1.6 + pulse(t, 0.22, 0.34) * 2 + pulse(t, 0.34, 0.46) * 2;
      const squash = Math.max(...bounces.map((at) => pulse(t, at - 0.02, at + 0.025))) * 0.4;
      const flown = steady(t, throws, through);
      const fallen = speedUp(t, through, 0.86);
      const top = low + 5.2;
      const ball = base + 0.55 + (MIDDLE - 0.55) * (1 - curled);
      const y = ball + (top - ball) * flown + (flown - flown ** 2) * 14 + hop - fallen * 4.7;
      net.scale.set(1 + 0.2 * pulse(t, through - 0.02, 0.8), 1 + 0.4 * pulse(t, through, 0.84), 1);
      pose(rig, 0, y, far * flown, {
        turn: [-t * 15 * curled - flown * 6, 0, 0],
        size: [
          (1 + squash) * (1 - smooth(t, 0.92, 1) * 0.95),
          (1 - squash) * (1 - smooth(t, 0.92, 1) * 0.95),
          (1 + squash) * (1 - smooth(t, 0.92, 1) * 0.95),
        ],
      });
      const look = smooth(t, 0.36, 0.7) * watching(t);
      focus.set(0, base + 1.3 + look * 2, look * far * 0.6);
    };
  },
};

/** Ding! Ding! Ding! High score. */
const pinball: CrashAct = {
  name: 'pinball',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { bumpers, flipper } = prop('pinball');
    const spots = [
      [-2.6, 2.4],
      [-2.6, -2.4],
      [-4.8, 0],
    ] as const;
    // From one bumper to the next. The last one is the flipper.
    const path: readonly (readonly [number, number])[] = [
      [0, 0],
      [-1.5, 1.7],
      [-1.6, -1.6],
      [-3.4, 0.1],
      [-1.8, 1.5],
      [-1.8, -1.6],
      [0, 0],
    ];
    const hitBy = [0, 1, 2, 0, 1];
    const [first, last] = [0.26, 0.76];
    let hits = 0;
    return (t) => {
      const base = landing(t, floor);
      const way = steady(t, first, last) * (path.length - 1);
      const leg = Math.min(path.length - 2, Math.floor(way));
      const along = way - leg;
      const [from, to] = [path[leg], path[leg + 1]];
      const shot = speedUp(t, last, 1);
      const x = from[0] + (to[0] - from[0]) * along - shot * 16;
      const z = from[1] + (to[1] - from[1]) * along - shot * 9;
      bumpers.forEach((bumper, i) => {
        const [bx, bz] = spots[i];
        const lit = Math.max(
          0,
          ...hitBy.map((by, n) => (by === i ? pulse(way, n + 0.93, n + 1.3) : 0)),
        );
        const size = shown(t, 0.03 + i * 0.04);
        bumper.position.set(bx, ground(bx, bz), bz);
        bumper.scale.set(size * (1 + lit * 0.3), size * (1 + lit * 0.15), size * (1 + lit * 0.3));
      });
      flipper.position.set(0.7, floor, 1.4);
      flipper.scale.setScalar(shown(t, 0.5));
      flipper.rotation.y = -0.5 + 1.1 * pop(t, last - 0.02, last + 0.05);
      const curled = smooth(t, 0.14, first);
      flail(rig, t, curled);
      pose(rig, x, base + (ground(x, z) - floor) + MIDDLE + shot * 9, z, {
        turn: [way * 3 * curled + shot * 12, way * 4, 0],
        size: 1 - smooth(t, 0.93, 1) * 0.95,
      });
      const stay = smooth(t, 0.1, 0.4) * watching(t);
      focus.set(-1.7 * stay - shot * 3 * watching(t), base + 1.1, 0);
      if (Math.floor(way) <= hits) return;
      hits = Math.floor(way);
      sparks(x, floor + 1.1, z, { count: 14, speed: 9, color: hits % 2 ? 0xffe14d : 0xff5c8a });
    };
  },
};

/** Higher! Higher! Too high. */
const trampoline: CrashAct = {
  name: 'trampoline',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, sheet } = prop('trampoline');
    const lands = [0.28, 0.46, 0.68];
    const boing = once(lands[2], () => {
      sparks(0, floor + 1, 0, { count: 20, speed: 9, color: 0x5cc8ff });
    });
    return (t) => {
      boing(t);
      const base = landing(t, floor);
      const size = shown(t);
      object.position.y = floor;
      object.scale.setScalar(size);
      const weights = [0.35, 0.55, 0.8];
      const dip = Math.max(...lands.map((at, i) => pulse(t, at - 0.02, at + 0.045) * weights[i]));
      const ring = Math.sin(t * 130) * 0.08 * (1 - steady(t, lands[2], 0.85)) * (t > 0.73 ? 1 : 0);
      sheet.scale.y = Math.max(0.02, dip + Math.max(0, ring) + 0.04);
      const on = smooth(t, 0.02, 0.18) * 0.9;
      const hop =
        pulse(t, 0.06, lands[0]) * 1.4 +
        pulse(t, lands[0] + 0.03, lands[1]) * 3 +
        pulse(t, lands[1] + 0.03, lands[2]) * 5.2;
      const gone = speedUp(t, lands[2] + 0.02, 1) * 21;
      const tricks =
        smooth(t, lands[0] + 0.03, lands[1]) + 2 * smooth(t, lands[1] + 0.03, lands[2]);
      rig.arms[0].joint.rotation.z = -2.4 * Math.min(1, hop + gone);
      rig.arms[1].joint.rotation.z = 2.4 * Math.min(1, hop + gone);
      const tall = 1 - dip * 0.35;
      pose(rig, -gone * 0.15, base + on + MIDDLE * tall - dip * 0.8 + hop + gone, 0, {
        turn: [tricks * TURN + gone * 0.7, 0, 0],
        size: [2 - tall, tall, 2 - tall],
      });
      focus.set(0, base + 1.6 + hop * 0.4 + gone * 0.3 * watching(t), 0);
    };
  },
};

/** Pull... a bit more... and let go. */
const slingshot: CrashAct = {
  name: 'slingshot',
  seconds: 2.3,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { posts, bands } = prop('slingshot');
    const loose = 0.66;
    const twang = once(loose, () => {
      sparks(0, floor + 2, 0, { count: 18, speed: 10, color: 0xffffff });
    });
    return (t) => {
      twang(t);
      const base = landing(t, floor);
      const size = shown(t, 0.02);
      const x = -1.5;
      const back = smooth(t, 0.3, 0.6);
      const strain = Math.sin(t * 170) * 0.05 * pulse(t, 0.46, loose + 0.04);
      const flown = speedUp(t, loose, 1);
      const snap = smooth(t, loose, loose + 0.04);
      const up = smooth(t, 0.06, 0.24) * 0.9;
      const [px, py, pz] = [
        back * 1.7 - snap * 3.4 - flown * 30,
        base + MIDDLE + up - back * 0.45 + snap * 0.7 + flown * 13,
        strain,
      ];
      posts.position.set(x, floor, 0);
      posts.scale.setScalar(size);
      posts.rotation.z =
        -back * 0.12 * (1 - snap) + Math.sin(t * 90) * 0.12 * pulse(t, loose, 0.84);
      const held = 1 - snap;
      const slack = Math.sin(t * 100) * 0.4 * pulse(t, loose, 0.86);
      bands.forEach((band, i) => {
        const side = i === 0 ? -1 : 1;
        band.visible = t > 0.14 && t < 0.92;
        link(
          band,
          [x, floor + 2.75, side * 1.2],
          [
            (px + 0.35) * held + (x - 0.5 + slack) * (1 - held),
            py * held + (floor + 2.4) * (1 - held),
            side * 0.2 * held,
          ],
        );
      });
      flail(rig, t, smooth(t, loose, 0.72));
      const lean = back * (1 - snap) * 0.5;
      pose(rig, px, py, pz, {
        turn: [0, flown * 6, -lean + snap * 1.3 + flown * 3],
        size: 1 - smooth(t, 0.92, 1) * 0.95,
      });
      const look = flown * watching(t);
      focus.set(-0.6 * smooth(t, 0, 0.3) * watching(t) - look * 8, base + 1.5 + look * 4, 0);
    };
  },
};

/** Click, clack, click, clack, oh no. */
const dominoes: CrashAct = {
  name: 'dominoes',
  seconds: 2.4,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { stones, finger } = prop('dominoes');
    const gap = 1.45;
    const starts = 0.3;
    const beat = 0.065;
    const last = stones.length - 1;
    const falls = starts + last * beat;
    const hits = falls + 0.13;
    const splat = once(hits, () => {
      sparks(0, floor + 0.2, 0, { count: 24, speed: 9, color: DIRT });
      sparks(0, floor + 0.2, 0, { count: 12, speed: 7 });
    });
    return (t) => {
      splat(t);
      const base = landing(t, floor);
      stones.forEach((stone, i) => {
        const z = -1.7 - (last - i) * gap;
        const at = starts + i * beat;
        const end = i === last ? Math.PI / 2 : 1.12;
        stone.position.set(0, ground(0, z), z);
        stone.scale.setScalar(shown(t, 0.02 + i * 0.02));
        stone.rotation.x =
          end * speedUp(t, at, at + 0.13) - (i === last ? 0.04 * pulse(t, hits, hits + 0.08) : 0);
      });
      const z = -1.7 - last * gap;
      const push = smooth(t, 0.22, starts + 0.03) - smooth(t, 0.4, 0.55);
      finger.position.set(0, ground(0, z) + 2.5, z - 0.6 - (1 - push) * 6);
      finger.visible = push > 0.01;
      // Looks back too late.
      rig.head.rotation.x = 0.5 * pulse(t, falls - 0.06, hits);
      const flat = smooth(t, hits - 0.012, hits + 0.012);
      flail(rig, t, smooth(t, falls - 0.1, falls) * 0.8);
      if (flat > 0) flatten(rig, 0, floor, 0, flat);
      else pose(rig, 0, base + MIDDLE, 0);
      focus.set(0, base + 1.2, -2.2 * smooth(t, 0.05, 0.3) * (1 - smooth(t, falls, 0.8)));
    };
  },
};

export const SPORT_ACTS: readonly CrashAct[] = [
  football,
  basketball,
  pinball,
  trampoline,
  slingshot,
  dominoes,
];
