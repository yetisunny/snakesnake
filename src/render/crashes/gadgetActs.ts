import {
  DIRT,
  flail,
  flatten,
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
import { ENTER, pop, pulse, smooth, speedUp } from './timing';

/** Too hot. It shrank. */
const washer: CrashAct = {
  name: 'washer',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, door, suds } = prop('washer');
    const [shuts, opens] = [0.34, 0.7];
    const back = -1.9;
    const ding = once(opens, () => {
      sparks(back + 1.2, floor + 1.4, 0, { count: 18, speed: 7, color: 0xffffff });
    });
    return (t) => {
      ding(t);
      const base = landing(t, floor);
      const size = shown(t);
      const wash = pulse(t, shuts, opens + 0.02);
      const shake = Math.sin(t * 150) * 0.09 * wash;
      object.position.set(back, floor + Math.abs(shake) * 0.7, shake);
      object.rotation.x = shake * 0.5;
      object.scale.setScalar(size);
      const ajar = 1 - smooth(t, 0.26, shuts) + pop(t, opens, opens + 0.07) * 1.05;
      door.position.x = 1.12;
      door.rotation.y = ajar * 1.9;
      const round = smooth(t, 0.3, opens) * TURN * 5;
      const inside = smooth(t, 0.12, 0.28) * (1 - smooth(t, opens + 0.01, 0.8));
      const wide = 0.42 * wash;
      suds.forEach((bubble, i) => {
        const angle = round + i * 0.9;
        bubble.visible = wash > 0.05;
        bubble.position.set(
          1.16,
          1.3 + Math.cos(angle) * (0.3 + (i % 3) * 0.2),
          Math.sin(angle) * (0.3 + (i % 3) * 0.2),
        );
      });
      // Comes out in a much smaller size.
      const shrunk = 1 - smooth(t, 0.1, 0.28) * 0.42 - smooth(t, 0.5, opens) * 0.1;
      const hop = pulse(t, 0.1, 0.28) * 0.9 + pulse(t, opens + 0.01, 0.8) * 0.7;
      const door0 = floor + 1.3 + Math.cos(round) * wide;
      const low = (t < 0.5 ? base : floor) + MIDDLE * shrunk;
      const dizzy = smooth(t, 0.8, 0.84);
      flail(rig, t, Math.max(wash, pulse(t, opens, 0.82)) * 0.8);
      pose(
        rig,
        (back + 1.2) * inside,
        low + (door0 - low) * inside + hop,
        (Math.sin(round) * wide + shake) * inside + Math.sin(t * 36) * 0.35 * dizzy,
        {
          turn: [round * (t < opens ? 1 : 0), 0, Math.sin(t * 50) * 0.25 * dizzy],
          size: shrunk * (1 - smooth(t, 0.94, 1) * 0.95),
        },
      );
      focus.set(-0.7 * smooth(t, 0, 0.3) * watching(t), base + 1.3, 0);
    };
  },
};

/** From light breeze to way too much. */
const fan: CrashAct = {
  name: 'fan',
  seconds: 2.3,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object, blades } = prop('fan');
    const loose = 0.66;
    const from = -4;
    let untilWind = 0;
    return (t, dt) => {
      const base = landing(t, floor);
      object.position.set(0, ground(0, from), from);
      object.rotation.y = -Math.PI / 2;
      object.scale.setScalar(shown(t));
      const wind = smooth(t, 0.26, 0.6);
      blades.rotation.x = speedUp(t, 0.18, 1) * 110;
      // First leans against it, then holds on to nothing at all.
      const lean = pulse(t, 0.26, 0.48) * 0.5;
      const lifted = smooth(t, 0.46, 0.58);
      const flap = Math.sin(t * 95) * 0.18 * lifted;
      const flown = speedUp(t, loose, 1);
      const step = Math.sin(t * 70) * wind * (1 - lifted);
      rig.legs[0].joint.rotation.x = step * 0.7 + flap * 2;
      rig.legs[1].joint.rotation.x = -step * 0.7 - flap * 2;
      rig.arms[0].joint.rotation.set(1.6 * wind + lifted * 1.2, 0, -0.2);
      rig.arms[1].joint.rotation.set(1.6 * wind + lifted * 1.2, 0, 0.2);
      if (flown > 0) flail(rig, t);
      pose(
        rig,
        -flown * 3,
        base + MIDDLE + lifted * 0.7 + flap + flown * 8,
        lifted * 0.5 + flown * 21,
        {
          turn: [-lean - lifted * 1.45 - flown * 15, 0, flap],
          size: 1 - smooth(t, 0.92, 1) * 0.95,
        },
      );
      focus.set(
        0,
        base + 1.4 + flown * 2 * watching(t),
        (-1.3 * smooth(t, 0.05, 0.3) + flown * 4) * watching(t),
      );
      untilWind -= dt;
      if (wind < 0.2 || t > 0.9 || untilWind > 0) return;
      untilWind = 0.05;
      sparks(0, floor + 1.7, from + 1.4, { count: 3, speed: 11, color: 0xdfe6ff });
    };
  },
};

/** Application denied. */
const stamp: CrashAct = {
  name: 'stamp',
  seconds: 2.3,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { stamp: tool, print } = prop('stamp');
    const hits = [ENTER, 0.44, 0.58];
    const thuds = hits.map((at, i) =>
      once(at, () => {
        sparks(0, floor + 0.2, 0, { count: 16, speed: 8, color: i === 2 ? 0xff3b4e : DIRT });
      }),
    );
    return (t) => {
      for (const thud of thuds) thud(t);
      const base = landing(t, floor);
      const first = (1 - speedUp(t, 0, hits[0])) * 13;
      const lifts =
        pulse(t, hits[0] + 0.02, hits[1]) * 2.2 + pulse(t, hits[1] + 0.02, hits[2]) * 2.8;
      const away = speedUp(t, 0.66, 0.92) * 15;
      const press = Math.max(...hits.map((at) => pulse(t, at - 0.01, at + 0.06))) * 0.16;
      tool.position.set(0, floor + 0.14 + first + lifts + away, 0);
      tool.rotation.set(lifts * 0.05, 0, away * 0.02);
      tool.scale.set(1 + press * 0.5, 1 - press, 1 + press * 0.5);
      print.position.y = floor + 0.12;
      print.visible = t > hits[0];
      print.scale.setScalar(1 - smooth(t, 0.9, 1) * 0.99);
      const flat = smooth(t, hits[0] - 0.012, hits[0] + 0.012);
      rig.head.rotation.x = 0.6 * pulse(t, 0.02, hits[0]);
      flail(rig, t * 0.4, flat);
      if (flat > 0) flatten(rig, 0, floor, 0, flat - lifts * 0.03);
      else pose(rig, 0, base + MIDDLE, 0);
      focus.set(0, base + 1.3, 0);
    };
  },
};

/** But there was free cheese! */
const mousetrap: CrashAct = {
  name: 'mousetrap',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, cheese, bar } = prop('mousetrap');
    const snaps = 0.54;
    const snap = once(snaps, () => {
      sparks(0, floor + 0.5, -0.9, { count: 26, speed: 11, color: 0xffd84d });
    });
    return (t) => {
      snap(t);
      const base = landing(t, floor);
      const size = shown(t);
      const jump = pulse(t, snaps, 0.68) * 1.3 + pulse(t, 0.68, 0.76) * 0.35;
      const [y, z] = [floor + jump, 0.6];
      object.position.set(0, y, z);
      object.rotation.x = pulse(t, snaps, 0.68) * 0.25;
      object.scale.setScalar(size);
      const smell = Math.sin(t * 40) * 0.1 * pulse(t, 0.24, snaps);
      cheese.position.set(0, 0.0, -2.0);
      cheese.rotation.y = 0.5 + smell;
      cheese.scale.setScalar(1 + Math.abs(smell));
      // From one side to the other, over the top.
      bar.rotation.x = -speedUp(t, snaps - 0.07, snaps) * (Math.PI - 0.12);
      const walk = smooth(t, 0.28, 0.44);
      const step = Math.sin(t * 90) * pulse(t, 0.28, 0.46);
      const reach = smooth(t, 0.4, 0.5);
      const flat = smooth(t, snaps - 0.012, snaps + 0.012);
      rig.legs[0].joint.rotation.x = step * 0.7;
      rig.legs[1].joint.rotation.x = -step * 0.7;
      rig.arms[0].joint.rotation.x = 1.5 * reach;
      rig.arms[1].joint.rotation.x = 1.5 * reach;
      if (flat > 0) flail(rig, t, 1 - smooth(t, 0.7, 0.86) * 0.7);
      const place = -0.75 * walk;
      if (flat > 0) flatten(rig, 0, y + 0.28 * size, place, flat * 0.93);
      else
        pose(rig, 0, base + MIDDLE + 0.27 * smooth(t, 0.06, 0.18), place, {
          turn: [-0.3 * reach, 0, 0],
        });
      rig.body.scale.multiplyScalar(1 - smooth(t, 0.92, 1) * 0.95);
      focus.set(0, base + 1.1, -0.2 * watching(t));
    };
  },
};

/** Practically perfect in every way. */
const umbrella: CrashAct = {
  name: 'umbrella',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, canopy } = prop('umbrella');
    const opens = 0.3;
    const flop = once(opens, () => {
      sparks(0, floor + 3.2, 0, { count: 12, speed: 6, color: 0xffffff });
    });
    return (t) => {
      flop(t);
      const base = landing(t, floor);
      const open = pop(t, opens, 0.4);
      const up = smooth(t, 0.38, 1);
      const away = speedUp(t, 0.5, 1);
      const sway = Math.sin(t * 15) * smooth(t, 0.36, 0.5);
      const size = 1 - smooth(t, 0.92, 1) * 0.97;
      const x = -away * 9;
      const y = base + MIDDLE + up * 6.5 + Math.sin(t * 30) * 0.12 * up;
      const z = sway * 1.3;
      const tilt = -sway * 0.28;
      // One hand up, and the feet nicely together.
      const hold = smooth(t, 0.06, 0.2);
      rig.arms[1].joint.rotation.z = 2.9 * hold;
      rig.arms[0].joint.rotation.z = -0.5 * hold;
      for (const { joint } of rig.legs) joint.rotation.x = -sway * 0.3;
      pose(rig, x, y, z, { turn: [tilt, (-smooth(t, 0.3, 0.5) * Math.PI) / 2, 0], size });
      object.position.set(x, y + 0.55 * size + (1 - smooth(t, 0, 0.2)) * 9, z);
      object.rotation.x = tilt;
      canopy.scale.set(0.2 + open * 0.95, 1.7 - open * 0.75, 0.2 + open * 0.95);
      canopy.rotation.y = t * 3;
      object.scale.setScalar(size);
      const look = watching(t);
      focus.set(x * 0.4 * look, base + 1.7 + up * 4 * look, 0);
    };
  },
};

/** Going down. */
const elevator: CrashAct = {
  name: 'elevator',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object, doors } = prop('elevator');
    const back = -2.3;
    const lands = 0.24;
    const thud = once(lands, () => {
      sparks(back, floor, 0, { count: 18, speed: 7, color: DIRT });
    });
    const ding = once(0.3, () => {
      sparks(back + 1.2, floor + 3.4, 0, { count: 10, speed: 5, color: 0xffe14d });
    });
    return (t) => {
      thud(t);
      ding(t);
      const base = landing(t, floor);
      const down = speedUp(t, 0.74, 0.97);
      const shake = Math.sin(t * 120) * 0.04 * pulse(t, 0.7, 0.97);
      const drop = (1 - speedUp(t, 0, lands)) * 14;
      const low = ground(back, 0);
      object.position.set(back, low + drop - down * 5.4, shake);
      const size = leaving(t);
      object.scale.set(size, size * (1 - 0.12 * pulse(t, lands, 0.31)), size);
      const open = smooth(t, 0.3, 0.38) - smooth(t, 0.62, 0.7);
      doors.forEach((panel, i) => {
        panel.position.z = (i === 0 ? -1 : 1) * (0.65 + open * 0.62);
        panel.scale.z = 1 - open * 0.75;
      });
      const enters = smooth(t, 0.38, 0.52);
      const step = Math.sin(t * 100) * pulse(t, 0.37, 0.54);
      // Walks in, turns around, and waves.
      const turn = Math.PI / 2 - Math.PI * smooth(t, 0.5, 0.6);
      const facing = smooth(t, 0.28, 0.37);
      const wave = smooth(t, 0.56, 0.6);
      rig.legs[0].joint.rotation.x = step * 0.8;
      rig.legs[1].joint.rotation.x = -step * 0.8;
      rig.arms[1].joint.rotation.z = (2.4 + Math.sin(t * 90) * 0.4) * wave;
      pose(
        rig,
        back * enters,
        base + MIDDLE + (low - floor + 0.16) * enters - down * 5.4 + Math.abs(step) * 0.08,
        shake * enters,
        {
          turn: [0, turn * facing, 0],
          size,
        },
      );
      focus.set(-0.8 * smooth(t, 0.02, 0.3) * watching(t), base + 1.6 - 0.4 * down, 0);
    };
  },
};

export const GADGET_ACTS: readonly CrashAct[] = [washer, fan, stamp, mousetrap, umbrella, elevator];
