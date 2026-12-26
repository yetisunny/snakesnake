import { ENTER, EXIT, pop, pulse, smooth, speedUp } from './timing';
import { DIRT, flail, MIDDLE, once, pose, TURN, type CrashAct } from './scenery';

/** Someone up there collects crashed riders. */
const ufo: CrashAct = {
  name: 'ufo',
  seconds: 2.2,
  play: ({ rig, focus, prop, sparks }) => {
    const { object, beam } = prop('ufo');
    const inside = 0.68;
    const taken = once(inside, () => {
      rig.body.visible = false;
      sparks(0, 4.6, 0, { count: 12, speed: 6, color: 0x8dffb0 });
    });
    return (t) => {
      const coming = 1 - smooth(t, 0, ENTER);
      const away = speedUp(t, EXIT, 1);
      const lying = smooth(t, 0, 0.2);
      const lifted = smooth(t, 0.36, inside);
      flail(rig, t, smooth(t, 0.34, 0.46));
      pose(rig, 0, MIDDLE - lying * 0.55 + lifted * 3.6, 0, {
        turn: [(lying * Math.PI) / 2, 0, lifted * 2],
        size: 1 - 0.8 * smooth(t, inside - 0.12, inside),
      });
      taken(t);
      object.position.set(
        coming * 9 - away * 30,
        4.6 + coming * 12 + away * 22 + Math.sin(t * 16) * 0.12,
        away * 14 - coming * 9,
      );
      object.rotation.set(0, t * 6, away > 0 ? smooth(t, EXIT, 0.85) * 0.5 : -coming * 0.6);
      object.scale.setScalar(1 - away * 0.7);
      const light = smooth(t, 0.26, 0.36) * (1 - smooth(t, inside, EXIT));
      beam.visible = light > 0;
      beam.scale.set(1, Math.max(0.01, light), 1);
      focus.set(0, 0.6 + 3.1 * smooth(t, 0.05, 0.36), 0).lerp(object.position, away * 0.7);
    };
  },
};

/** The classic. */
const anvil: CrashAct = {
  name: 'anvil',
  seconds: 2,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object } = prop('anvil');
    const hit = ENTER;
    const slam = once(hit, () => {
      sparks(0, floor, 0, { count: 24, speed: 10, color: DIRT });
    });
    const puff = once(0.93, () => {
      rig.body.visible = false;
      sparks(0, floor + 0.5, 0, { count: 16, speed: 6 });
    });
    return (t) => {
      slam(t);
      const base = floor * speedUp(t, 0, 0.2);
      const flat = smooth(t, hit - 0.02, hit + 0.02);
      const off = smooth(t, 0.48, 0.7);
      const spring = pop(t, 0.6, 0.8);
      // Like an accordion.
      const tall = 1 - flat * 0.92 + spring * (0.6 + Math.sin(t * 55) * 0.18);
      const wide = 1 + flat * 0.9 - spring * 0.6;
      rig.head.rotation.x = -0.6 * pulse(t, 0, hit);
      flail(rig, 0, flat);
      pose(rig, 0, base + MIDDLE * tall, 0, {
        turn: [0, 0, Math.sin(t * 28) * 0.16 * spring],
        size: [wide, tall, wide],
      });
      puff(t);
      object.position.set(
        -off * 3.6,
        ground(-off * 3.6, off) +
          (1 - speedUp(t, 0, hit)) * 16 +
          0.12 * (1 - off) +
          pulse(t, 0.48, 0.7) * 2.2,
        off,
      );
      object.rotation.z = off * TURN + Math.sin(t * 60) * 0.06 * pulse(t, 0.36, 0.5);
      object.scale.setScalar(1 - smooth(t, 0.9, 1) * 0.99);
      focus.set(0, base + 1.1, 0);
    };
  },
};

/** Stepped on, and then stuck to the sole. */
const boot: CrashAct = {
  name: 'boot',
  seconds: 2,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object } = prop('boot');
    const stomp = once(ENTER, () => {
      sparks(0, floor, 0, { count: 26, speed: 10, color: DIRT });
    });
    return (t) => {
      stomp(t);
      const base = floor * speedUp(t, 0, 0.2);
      const flat = smooth(t, ENTER - 0.02, ENTER + 0.02);
      const grind = Math.sin(t * 34) * 0.3 * pulse(t, 0.34, 0.6);
      const up = speedUp(t, 0.62, 1);
      const height = (1 - speedUp(t, 0, ENTER)) * 15 + 0.16 + up * 15;
      const tip = smooth(t, 0.6, 0.72) * 0.5;
      object.position.set(0, floor + height, 0);
      object.rotation.set(tip, grind, 0);
      const low = 1 - flat * 0.92;
      flail(rig, up > 0 ? t : 0, flat);
      pose(rig, 0, base + MIDDLE * low + up * 15, 0, {
        turn: [tip, grind, 0],
        size: [1 + flat * 0.7, low, 1 + flat * 0.7],
      });
      rig.head.rotation.x = -0.6 * pulse(t, 0, ENTER);
      focus.set(0, base + 1.2 + up * 4, 0);
    };
  },
};

/** Those things never hold on to anything. */
const claw: CrashAct = {
  name: 'claw',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, prongs } = prop('claw');
    const [slips, lands] = [0.7, 0.86];
    const flop = once(lands, () => {
      sparks(0, floor, 0, { count: 16, speed: 7 });
    });
    return (t) => {
      flop(t);
      const base = floor * speedUp(t, 0, 0.2);
      const down = smooth(t, 0, 0.3);
      const grip = smooth(t, 0.3, 0.4) - smooth(t, slips - 0.02, slips + 0.05);
      const up = smooth(t, 0.42, slips);
      const sway = Math.sin(t * 17) * 0.3 * up;
      const top = floor + 2.3 + up * 4.4;
      object.position.set(sway, top + (1 - down) * 12 + speedUp(t, 0.78, 1) * 12, 0);
      prongs.forEach((prong) => {
        prong.rotation.x = -0.75 + grip * 0.75;
      });
      const fallen = speedUp(t, slips, lands);
      const bounce = pulse(t, lands, 0.96) * 0.5;
      const held = base + MIDDLE + up * 4.4;
      const y = held + (floor + 0.3 - held) * fallen + bounce;
      const flat = smooth(t, slips, lands);
      flail(rig, t, smooth(t, 0.38, 0.5) * (1 - smooth(t, lands, 0.9)));
      pose(rig, sway * (1 - fallen), y, 0, {
        turn: [(flat * Math.PI) / 2, t * 2 * up, 0],
        size: 1 - smooth(t, 0.93, 1) * 0.95,
      });
      focus.set(0, base + 1.4 + (y - base - MIDDLE) * 0.6, 0);
    };
  },
};

/** A very small cloud with a very bad mood. */
const storm: CrashAct = {
  name: 'storm',
  seconds: 2.2,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { cloud, bolt, ash } = prop('storm');
    const strikes = [0.36, 0.47, 0.58];
    const burnt = 0.66;
    const zaps = strikes.map((at) =>
      once(at, () => {
        sparks(0, floor + 1.4, 0, { count: 12, speed: 9, color: 0xffe14d });
      }),
    );
    const turnToAsh = once(burnt, () => {
      rig.body.visible = false;
      sparks(0, floor + 0.7, 0, { count: 18, speed: 5, color: 0x6b7494 });
    });
    return (t) => {
      for (const zap of zaps) zap(t);
      turnToAsh(t);
      const base = floor * speedUp(t, 0, 0.2);
      const leaves = speedUp(t, 0.78, 1);
      const shock = Math.max(...strikes.map((at) => pulse(t, at, at + 0.07)));
      cloud.scale.setScalar(Math.max(0.01, pop(t, 0, ENTER) * (1 - leaves * 0.6)));
      cloud.position.set(-leaves * 12, floor + 4.4 + Math.sin(t * 14) * 0.12 + leaves * 5, 0);
      bolt.position.set(0, floor + 4.1, 0);
      bolt.visible = shock > 0;
      bolt.scale.x = Math.sin(t * 90) > 0 ? 1 : -1;
      flail(rig, 0, shock);
      pose(rig, Math.sin(t * 200) * 0.08 * shock, base + MIDDLE + shock * 0.3, 0, {
        size: [1 - shock * 0.15, 1 + shock * 0.2, 1 - shock * 0.15],
      });
      ash.position.y = floor;
      ash.visible = t >= burnt;
      ash.scale.setScalar(Math.max(0.01, pop(t, burnt, 0.78) * (1 - smooth(t, 0.93, 1))));
      focus.set(0, base + 1.9 - 0.6 * smooth(t, burnt, 0.8), 0);
    };
  },
};

/** Now you see them. */
const present: CrashAct = {
  name: 'present',
  seconds: 2.2,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { crate, lid } = prop('present');
    const opens = 0.68;
    const land = once(ENTER, () => {
      rig.body.visible = false;
      sparks(0, floor, 0, { count: 14, speed: 7, color: DIRT });
    });
    const surprise = once(opens, () => {
      const colors = [0xff3b6b, 0x3bd4ff, 0xffe14d, 0x7dff5a];
      for (const color of colors) sparks(0, floor + 2.2, 0, { count: 9, speed: 11, color });
    });
    return (t) => {
      surprise(t);
      const base = floor * speedUp(t, 0, 0.2);
      pose(rig, 0, base + MIDDLE, 0);
      land(t);
      const high = (1 - speedUp(t, 0, ENTER)) * 13;
      // Three jumps, each a bit wilder.
      const jumps = [0.36, 0.46, 0.56].map((at, i) => pulse(t, at, at + 0.09) * (0.6 + i * 0.3));
      const jump = Math.max(...jumps);
      const tilt = (jumps[0] - jumps[1] + jumps[2]) * 0.22;
      const open = smooth(t, opens, 0.9);
      const size = Math.max(0.01, 1 - speedUp(t, 0.84, 1));
      const squash = pulse(t, ENTER, ENTER + 0.08) * 0.2;
      crate.position.set(0, floor + high + jump * 0.6, 0);
      crate.rotation.z = tilt;
      crate.scale.set(size * (1 + squash), size * (1 - squash), size * (1 + squash));
      lid.position.set(
        -open * 4,
        floor + high + jump * 0.75 + 2.1 * (1 - squash) + pulse(t, opens, 1) * 4 - open * 2,
        open * 1.5,
      );
      lid.rotation.z = tilt + open * TURN * 1.5;
      lid.scale.setScalar(size);
      focus.set(0, base + 1.3 + 0.5 * pulse(t, opens, 1), 0);
    };
  },
};

/** Round and round it goes. */
const tornado: CrashAct = {
  name: 'tornado',
  seconds: 2.2,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object, rings } = prop('tornado');
    let untilDust = 0;
    return (t, dt) => {
      const size = Math.max(0.01, smooth(t, 0, 0.26) * (1 - smooth(t, 0.88, 1)));
      const gone = speedUp(t, 0.55, 1);
      const [x, z] = [-gone * 13, gone * 4];
      const y = gone > 0 ? ground(x, z) : floor;
      object.position.set(x, y, z);
      object.scale.setScalar(size);
      rings.forEach((ring, i) => {
        ring.position.x = Math.sin(t * 20 - i * 0.6) * 0.09 * i;
        ring.position.z = Math.cos(t * 20 - i * 0.6) * 0.09 * i;
        ring.rotation.y = t * (34 - i * 2);
      });
      const caught = smooth(t, 0.1, 0.4);
      const angle = smooth(t, 0.1, 1) * TURN * 5;
      const wide = caught * (0.7 + 1.5 * smooth(t, 0.2, 0.7));
      const height = MIDDLE + caught * 3.4 * smooth(t, 0.15, 0.75);
      flail(rig, t, caught);
      const [bx, bz] = [x + Math.sin(angle) * wide, z + Math.cos(angle) * wide - caught * 0.7];
      const by = height + (y - (1 - caught) * floor) * 1;
      pose(rig, bx, by, bz, {
        turn: [caught * 1.2, angle, 0],
        size: 1 - smooth(t, 0.9, 1) * 0.95,
      });
      focus.set(x * 0.6, floor * caught + 1.6 + (y - floor) * 0.6, z * 0.6);
      untilDust -= dt;
      if (untilDust > 0 || size < 0.5) return;
      untilDust = 0.08;
      sparks(x, y, z, { count: 4, speed: 6, color: DIRT });
    };
  },
};

export const SKY_ACTS: readonly CrashAct[] = [ufo, anvil, boot, claw, storm, present, tornado];
