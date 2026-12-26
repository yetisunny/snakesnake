import {
  flail,
  landing,
  leaving,
  MIDDLE,
  once,
  pose,
  shown,
  TURN,
  watching,
  type CrashAct,
} from './scenery';
import { ENTER, pop, pulse, smooth, speedUp, steady } from './timing';

/** Nothing up the sleeve. */
const magician: CrashAct = {
  name: 'magician',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { hat, wand, rabbit } = prop('magician');
    const taps = [0.38, 0.46, 0.54];
    const magic = taps.map((at, i) =>
      once(at, () => {
        const color = [0xffe14d, 0xff8fc0, 0x9fe0ff][i];
        sparks(0.6, floor + 2.6, 0.6, { count: 10 + i * 6, speed: 6, color });
      }),
    );
    return (t) => {
      for (const spark of magic) spark(t);
      const base = landing(t, floor);
      const tap = Math.max(...taps.map((at) => pulse(t, at - 0.04, at + 0.03)));
      const away = speedUp(t, 0.6, 0.86);
      hat.position.set(0, floor + (1 - speedUp(t, 0.02, ENTER)) * 12 + away * 13, 0);
      hat.rotation.x = Math.sin(t * 90) * 0.06 * pulse(t, 0.34, 0.6) + away;
      hat.scale.set(1 + tap * 0.06, 1 - tap * 0.1, 1 + tap * 0.06);
      wand.position.set(0.7, floor + 3.6 + (1 - smooth(t, 0.2, 0.34)) * 8 + away * 12, 2.7);
      wand.rotation.x = -1.0 - tap * 0.65;
      rig.head.rotation.x = 0.5 * pulse(t, 0.05, ENTER + 0.06);
      pose(rig, 0, base + MIDDLE, 0, { size: [1, 1 - 0.12 * pulse(t, 0.22, 0.34), 1] });
      rig.body.visible = t < taps[2];
      // Ta-da!
      const size = shown(t, 0.66);
      const bow = pulse(t, 0.76, 0.9);
      rabbit.visible = t >= taps[2];
      rabbit.scale.setScalar(t < 0.9 ? 1 : size);
      rabbit.position.set(0, floor + pulse(t, 0.66, 0.76) * 1.1, 0);
      rabbit.rotation.set(0, Math.sin(t * 30) * 0.12, -bow * 0.5);
      focus.set(0, base + 1.4, 0);
    };
  },
};

/** Three wishes, zero space. */
const lamp: CrashAct = {
  name: 'lamp',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object } = prop('lamp');
    const inside = 0.72;
    const spout = { y: 1.6, z: 0.5 };
    const burp = once(0.82, () => {
      sparks(0, floor + spout.y, spout.z, { count: 16, speed: 6, color: 0xc77dff });
    });
    let untilGlow = 0;
    return (t, dt) => {
      burp(t);
      const base = landing(t, floor);
      const size = shown(t, 0.02);
      const full = pulse(t, 0.6, 0.8) * 0.3;
      const shake = Math.sin(t * 130) * 0.08 * pulse(t, 0.36, 0.84);
      object.position.set(0, floor + Math.abs(shake), 2.4);
      object.rotation.x = shake + 0.3 * pulse(t, 0.78, 0.88);
      object.scale.set(size * (1 + full), size * (1 + full), size * (1 + full * 0.6));
      const thin = smooth(t, 0.26, 0.5);
      const pulled = smooth(t, 0.48, inside);
      const spin = speedUp(t, 0.24, inside) * TURN * 7;
      const y = base + MIDDLE + thin * 1.2;
      const small = 1 - pulled * 0.96;
      flail(rig, t, smooth(t, 0.2, 0.3) * (1 - thin * 0.6));
      pose(
        rig,
        Math.sin(spin) * 0.2 * thin * small,
        y + (floor + spout.y - y) * pulled,
        spout.z * pulled,
        {
          turn: [pulled * -0.9, spin, 0],
          size: [(1 - thin * 0.6) * small, (1 + thin * 0.8) * small, (1 - thin * 0.6) * small],
        },
      );
      rig.body.visible = t < inside;
      focus.set(0, base + 1.5, 0.9 * smooth(t, 0.05, 0.3) * watching(t));
      untilGlow -= dt;
      if (thin === 0 || t > inside || untilGlow > 0) return;
      untilGlow = 0.06;
      sparks(0, y - pulled, spout.z * pulled, { count: 3, speed: 4, color: 0xc77dff });
    };
  },
};

/** In at the bottom, out at the top, and faster every time. */
const portal: CrashAct = {
  name: 'portal',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { below, above } = prop('portals');
    const height = 4.9;
    let falls = 0;
    return (t) => {
      const base = landing(t, floor);
      const size = Math.max(0.01, pop(t, 0.03, 0.2) * (1 - smooth(t, 0.9, 1)));
      below.position.y = floor + 0.08;
      above.position.y = floor + height + 0.5;
      for (const ring of [below, above]) {
        ring.scale.set(size, 1, size);
        ring.rotation.y = t * 7;
      }
      above.visible = t > 0.12;
      // The first fall is from where they stood. The last one never ends.
      const fallen = speedUp(t, 0.24, 0.93) * 6.2;
      const laps = Math.floor(fallen + 0.75);
      const share = laps === 0 ? fallen / 0.25 : fallen + 0.75 - laps;
      const top = laps === 0 ? MIDDLE : height;
      const y = floor + top - share * (top + 0.6);
      // Not visible on its way from one to the other.
      const jumps = laps > falls;
      falls = laps;
      rig.body.visible = !jumps && t < 0.93;
      flail(rig, t, smooth(t, 0.22, 0.3));
      const tall = 1 + Math.min(0.5, fallen * 0.09);
      const edge = laps === 0 ? 1 : smooth(share, 0, 0.12);
      const end = smooth(share, 0.86, 1);
      const small = edge * (1 - end * 0.6) * (1 - smooth(t, 0.86, 0.93) * 0.6);
      pose(rig, 0, laps === 0 && fallen === 0 ? base + MIDDLE : y, 0, {
        turn: [0, fallen * 2, Math.sin(fallen * 3) * 0.3],
        size: [
          Math.max(0.05, small / tall),
          Math.max(0.05, small * tall),
          Math.max(0.05, small / tall),
        ],
      });
      if (jumps) {
        sparks(0, floor + 0.2, 0, { count: 7, speed: 6, color: 0x3fa9ff });
        sparks(0, floor + height + 0.3, 0, { count: 7, speed: 5, color: 0xff9a2e });
      }
      focus.set(0, base + 1.2 + 1.2 * smooth(t, 0.05, 0.3) * watching(t), 0);
    };
  },
};

/** The audience was not amused. */
const stage: CrashAct = {
  name: 'stage',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { light, curtains, bar, tomatoes, hook } = prop('stage');
    const throws = [0.46, 0.53, 0.6];
    const splats = throws.map((at, i) =>
      once(at, () => {
        sparks(0.4, floor + 1 + i * 0.25, 0, { count: 12, speed: 6, color: 0xff3b4e });
      }),
    );
    return (t) => {
      for (const splat of splats) splat(t);
      const base = landing(t, floor);
      const open = smooth(t, 0.16, 0.32);
      const size = shown(t);
      curtains.forEach((curtain, i) => {
        curtain.position.set(-1.7, floor, (i === 0 ? -1 : 1) * open * 0.9);
        curtain.scale.set(size, size, size * (1.15 - open * 0.45));
      });
      bar.position.set(-1.7, floor, 0);
      bar.scale.setScalar(size);
      light.position.y = floor;
      light.visible = t > 0.24 && t < 0.84;
      const facing = (-smooth(t, 0.1, 0.26) * Math.PI) / 2;
      const bow = pulse(t, 0.3, 0.44);
      const hurt = Math.max(...throws.map((at) => pulse(t, at, at + 0.06)));
      tomatoes.forEach((tomato, i) => {
        const flown = steady(t, throws[i] - 0.12, throws[i]);
        const from = [2.5, -2.5, 1][i];
        tomato.visible = flown > 0 && flown < 1;
        tomato.position.set(
          7 * (1 - flown) + 0.4,
          floor + 1 + i * 0.25 + (flown - flown ** 2) * 3,
          from * (1 - flown),
        );
        tomato.rotation.x = t * 40;
      });
      const caught = 0.72;
      const yank = speedUp(t, 0.76, 1) * 17;
      hook.position.set(0, floor + 1.0, -(1 - smooth(t, 0.6, caught)) * 9 - yank);
      hook.scale.setScalar(1 - smooth(t, 0.95, 1) * 0.99);
      hook.visible = t > 0.58;
      const proud = smooth(t, 0.24, 0.3) * (1 - smooth(t, 0.44, 0.48));
      rig.arms[0].joint.rotation.z = -1.8 * proud;
      rig.arms[1].joint.rotation.z = 1.8 * proud;
      if (t > 0.45) flail(rig, t, Math.max(hurt * 0.6, smooth(t, caught, 0.78)));
      pose(rig, -hurt * 0.25, base + MIDDLE - bow * 0.1, -yank, {
        turn: [-0.5 * smooth(t, 0.74, 0.8), facing, -bow * 0.9 + hurt * 0.3],
        size: 1 - smooth(t, 0.94, 1) * 0.95,
      });
      focus.set(0, base + 1.5, -yank * 0.12 * watching(t));
    };
  },
};

/** So that is what is at the end of it. */
const rainbow: CrashAct = {
  name: 'rainbow',
  seconds: 2.4,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { bow, pot } = prop('rainbow');
    const [middle, radius, end] = [-3.9, 3.9, -7.8];
    const lands = 0.78;
    const coins = once(lands, () => {
      sparks(0, ground(0, end) + 1.6, end, { count: 34, speed: 11, color: 0xffd84d });
    });
    let untilStar = 0;
    return (t, dt) => {
      coins(t);
      const base = landing(t, floor);
      const low = ground(0, end);
      const grown = pop(t, 0.03, 0.26) * (1 - smooth(t, 0.86, 1));
      bow.position.set(0, floor - 0.1, middle);
      bow.rotation.x = Math.atan2(low + 1.1 - floor, -end);
      bow.scale.set(Math.max(0.01, grown), Math.max(0.01, grown), 1);
      bow.visible = grown > 0.02;
      pot.position.set(0, low, end);
      const jolt = pulse(t, lands, lands + 0.1) * 0.25;
      const size = shown(t, 0.1);
      pot.scale.set(size * (1 + jolt), size * (1 - jolt), size * (1 + jolt));
      const along = smooth(t, 0.28, lands);
      const angle = along * Math.PI;
      const over = smooth(t, 0.2, 0.34);
      const tilt = bow.rotation.x;
      const [bz, by] = [Math.cos(angle) * radius, Math.sin(angle) * (radius + 0.35)];
      const z = middle + bz * Math.cos(tilt);
      const y = base + MIDDLE * (1 - over * 0.45) + by + (low + 1.2 - floor) * along;
      rig.arms[0].joint.rotation.z = -2.6 * over;
      rig.arms[1].joint.rotation.z = 2.6 * over;
      for (const { joint } of rig.legs) joint.rotation.x = 1.3 * over;
      pose(rig, 0, y - smooth(t, lands, 0.84) * 0.8, z, {
        turn: [(Math.PI / 2 - angle) * 0.7 * over, 0, 0],
        size: 1 - smooth(t, lands, 0.86) * 0.95,
      });
      rig.body.visible = t < 0.87;
      const look = smooth(t, 0.1, 0.45) * watching(t);
      focus.set(0, base + 1.2 + look * 0.9, middle * look);
      untilStar -= dt;
      if (along === 0 || along === 1 || untilStar > 0) return;
      untilStar = 0.06;
      sparks(0, y - 0.4, z, { count: 3, speed: 4, color: 0xffffff });
    };
  },
};

/** Do you want to be one? */
const snowman: CrashAct = {
  name: 'snowman',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { bottom, middle, top, hat, puddle } = prop('snowman');
    const lands = [0.26, 0.38, 0.49, 0.58];
    const puffs = lands.map((at, i) =>
      once(at, () => {
        sparks(0, floor + 0.8 + i * 0.9, 0, { count: 14, speed: 6, color: 0xffffff });
      }),
    );
    return (t) => {
      for (const puff of puffs) puff(t);
      const base = landing(t, floor);
      const melted = smooth(t, 0.74, 0.96);
      const left = Math.max(0.01, 1 - melted);
      const wide = (1 + melted * 0.35) * leaving(t);
      // Rolls in, and gets bigger on its way.
      const come = smooth(t, 0, lands[0]);
      const z = -10 * (1 - come);
      const grown = 0.35 + 0.65 * come;
      bottom.position.set(0, ground(0, z) + 1.15 * grown * left, z);
      bottom.rotation.x = (1 - come) * -8;
      bottom.scale.set(grown * wide, grown * left, grown * wide);
      const parts = [
        { part: middle, y: 2.85 },
        { part: top, y: 4.15 },
        { part: hat, y: 4.65 },
      ];
      const jolly = Math.sin(t * 40) * 0.1 * pulse(t, 0.58, 0.76);
      parts.forEach(({ part, y }, i) => {
        const at = lands[i + 1];
        const drop = (1 - speedUp(t, at - 0.14, at)) * 13;
        part.position.set(0, floor + y * left + drop, jolly * (i + 1) * 0.6);
        part.rotation.x = jolly;
        part.scale.set(
          wide * (1 - melted * 0.4),
          i === 2 ? 1 - melted * 0.4 : left,
          wide * (1 - melted * 0.4),
        );
      });
      hat.scale.multiplyScalar(1 - smooth(t, 0.94, 1) * 0.99);
      puddle.position.y = floor;
      const wet = Math.max(0.01, melted * (1 - smooth(t, 0.95, 1)) * 1.3);
      puddle.scale.set(wet, 1, wet);
      puddle.visible = melted > 0;
      flail(rig, t, smooth(t, 0.12, 0.24));
      pose(rig, 0, base + MIDDLE, 0);
      rig.body.visible = t < lands[0] + 0.01;
      focus.set(0, base + 1.1 + 1.1 * smooth(t, 0.2, 0.5) * (1 - melted), 0);
    };
  },
};

/** Should have used sunscreen. */
const sun: CrashAct = {
  name: 'sun',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { sun: face, rays, puddle } = prop('sun');
    const { head, hatStand, arms } = rig;
    let untilSteam = 0;
    return (t, dt) => {
      const base = landing(t, floor);
      const near = smooth(t, 0, ENTER) - smooth(t, 0.8, 1);
      const [x, y, z] = [-2.8, floor + 5.0 + (1 - near) * 8, -2.2];
      const glow = 1 + Math.sin(t * 30) * 0.05;
      face.position.set(x, y, z);
      face.scale.setScalar(glow);
      face.rotation.z = -0.35;
      rays.position.copy(face.position);
      rays.rotation.x = t * 4;
      rays.scale.setScalar(glow * (1 + 0.12 * Math.sin(t * 45)));
      const melted = smooth(t, 0.3, 0.84);
      const tall = Math.max(0.03, 1 - melted);
      const drip = Math.sin(t * 24) * 0.06 * pulse(t, 0.25, 0.85);
      // The head goes last.
      head.scale.set(1 / (1 + melted * 0.7), 1 + melted * 0.6, 1 / (1 + melted * 0.7));
      head.rotation.z = drip * 3;
      hatStand.rotation.z = melted * 0.3;
      arms[0].joint.rotation.set(0, 0, -2.4 * pulse(t, 0.12, 0.4) - 0.3 * melted);
      arms[1].joint.rotation.set(0, 0, 2.4 * pulse(t, 0.12, 0.4) + 0.3 * melted);
      pose(rig, 0, base + MIDDLE * tall + 0.03, drip, {
        turn: [0, (-smooth(t, 0.1, 0.24) * Math.PI) / 2, drip],
        size: [1 + melted * 0.7, tall, 1 + melted * 0.7],
      });
      const wet = Math.max(0.01, melted * (1 - smooth(t, 0.9, 1)));
      puddle.position.y = floor;
      puddle.scale.set(wet, 1, wet);
      puddle.visible = melted > 0;
      rig.body.visible = melted < 1;
      focus.set(0, base + 1.8 - 0.6 * smooth(t, 0.7, 1), 0);
      untilSteam -= dt;
      if (melted === 0 || melted === 1 || untilSteam > 0) return;
      untilSteam = 0.08;
      sparks(0, floor + 0.3 + tall, 0, { count: 3, speed: 3, color: 0xdfe6ff });
    };
  },
};

export const MAGIC_ACTS: readonly CrashAct[] = [
  magician,
  lamp,
  portal,
  stage,
  rainbow,
  snowman,
  sun,
];
