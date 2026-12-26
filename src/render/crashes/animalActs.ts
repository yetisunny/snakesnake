import {
  DIRT,
  flail,
  flatten,
  landing,
  MIDDLE,
  once,
  pose,
  watching,
  TURN,
  type CrashAct,
} from './scenery';
import { ENTER, pop, pulse, smooth, speedUp } from './timing';

/** Mistakes a rider for corn, and lays an egg about it. */
const chicken: CrashAct = {
  name: 'chicken',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object, body, head, legs, egg } = prop('chicken');
    const pecks = [0.36, 0.46, 0.57];
    const eats = pecks[2];
    const hits = pecks.map((at) =>
      once(at, () => {
        sparks(0, floor + 1.2, 0, { count: 10, speed: 6 });
      }),
    );
    const lay = once(0.76, () => {
      sparks(-3.6, floor + 0.6, 1.6, { count: 14, speed: 6, color: 0xfff0c4 });
    });
    return (t) => {
      for (const hit of hits) hit(t);
      lay(t);
      const base = landing(t, floor);
      const walk = 1 - smooth(t, 0, 0.3);
      const x = -2.5 - walk * 7;
      const steps = Math.sin(t * 70) * pulse(t, 0, 0.32);
      const peck = Math.max(...pecks.map((at) => pulse(t, at - 0.05, at + 0.05)));
      const proud = pulse(t, 0.66, 0.78);
      object.position.set(x, ground(x, 0) + Math.abs(steps) * 0.2 - proud * 0.35, 0);
      object.scale.setScalar(1 - smooth(t, 0.93, 1) * 0.99);
      legs[0].rotation.z = steps * 0.7;
      legs[1].rotation.z = -steps * 0.7;
      // Its head goes down for a peck, and back to swallow.
      head.rotation.z = -1.25 * peck + 0.45 * pulse(t, 0.6, 0.72) + steps * 0.12;
      const full = 0.18 * smooth(t, 0.6, 0.68) * (1 - smooth(t, 0.74, 0.78));
      body.scale.set(1 + full, 1 + full + proud * 0.1, 1 + full);
      egg.position.set(-1.1, 0, 1.6);
      egg.scale.setScalar(Math.max(0.01, 1.3 * pop(t, 0.75, 0.86)));
      egg.rotation.z = Math.sin(t * 40) * 0.15 * smooth(t, 0.82, 0.88);
      const hurt = Math.max(pulse(t, pecks[0], 0.44), pulse(t, pecks[1], 0.54)) * 0.45;
      flail(rig, t, smooth(t, 0.34, 0.42) * 0.7);
      pose(rig, 0, base + MIDDLE * (1 - hurt), 0, { size: [1 + hurt, 1 - hurt, 1 + hurt] });
      rig.body.visible = t < eats;
      focus.set(-1.1 * smooth(t, 0, 0.3), base + 1.5, 0);
    };
  },
};

/** Tastes like chicken. */
const frog: CrashAct = {
  name: 'frog',
  seconds: 2.3,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object, body, tongue, tip } = prop('frog');
    const [shoots, sticks, eaten] = [0.42, 0.47, 0.6];
    const slap = once(sticks, () => {
      sparks(0, floor + 0.9, 0, { count: 12, speed: 6, color: 0xff8fc0 });
    });
    const swallow = once(eaten, () => {
      rig.body.visible = false;
    });
    return (t) => {
      slap(t);
      swallow(t);
      const base = landing(t, floor);
      // Hops in, and out again.
      const hop = 1 - smooth(t, 0.04, 0.26);
      const leave = smooth(t, 0.8, 1);
      const x = -4.6 - hop * 6 - leave * 8;
      const high = (pulse(t, 0.04, 0.26) + pulse(t, 0.8, 1) * 1.6) * 2.4;
      object.position.set(x, ground(x, 0) + high, 0);
      object.scale.setScalar(1 - smooth(t, 0.94, 1) * 0.99);
      const crouch = 0.25 * (pulse(t, 0.26, 0.34) + pulse(t, 0.36, sticks) + pulse(t, 0.74, 0.82));
      const full = pop(t, eaten, 0.7) * 0.4 * (1 - smooth(t, 0.7, 0.8));
      body.scale.set(
        1 + crouch * 0.6 + full * 0.6,
        1 - crouch + full * 0.5,
        1 + crouch * 0.6 + full,
      );
      const out = smooth(t, shoots, sticks) - smooth(t, 0.5, eaten);
      const mouth = 1.1;
      const length = Math.max(0.01, out * (4.6 - mouth));
      tongue.visible = out > 0.01;
      tip.visible = tongue.visible;
      tongue.position.set(mouth, 1.05, 0);
      tongue.scale.set(length, 1, 1);
      tip.position.set(mouth + length, 1.05, 0);
      const caught = smooth(t, 0.5, eaten);
      const surprise = pulse(t, sticks, 0.54) * 0.25;
      flail(rig, t, smooth(t, sticks, 0.52));
      pose(rig, -caught * 3.5, base + MIDDLE, 0, {
        turn: [0, 0, caught * 1.3],
        size: [1 - surprise, 1 + surprise, 1 - caught * 0.5],
      });
      focus.set(-1.9 * smooth(t, 0, 0.3), base + 1.2, 0);
    };
  },
};

/** Nobody knows where it came from. It likes to jump on things. */
const cow: CrashAct = {
  name: 'cow',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object } = prop('cow');
    const lands = [ENTER, 0.46, 0.62];
    const thuds = lands.map((at) =>
      once(at, () => {
        sparks(0, floor + 0.1, 0, { count: 18, speed: 9, color: DIRT });
      }),
    );
    return (t) => {
      for (const thud of thuds) thud(t);
      const base = landing(t, floor);
      const falls = (1 - speedUp(t, 0, ENTER)) * 16;
      const bounces = (pulse(t, lands[0], lands[1]) + pulse(t, lands[1], lands[2])) * 2.4;
      const off = smooth(t, 0.72, 1);
      const x = -off * 9;
      const jump = pulse(t, 0.72, 0.86) * 2.2 + pulse(t, 0.86, 1) * 1.8;
      const squash = Math.max(...lands.map((at) => pulse(t, at - 0.01, at + 0.07))) * 0.35;
      object.position.set(x - 0.2, ground(x, 0) + falls + bounces + jump + 0.12, 0);
      object.rotation.set(
        (1 - smooth(t, 0, ENTER)) * 3,
        0,
        Math.sin(t * 30) * 0.12 * (bounces / 2.4),
      );
      const size = 1 - smooth(t, 0.93, 1) * 0.99;
      object.scale.set(size * (1 + squash * 0.5), size * (1 - squash), size * (1 + squash * 0.5));
      const flat = smooth(t, ENTER - 0.015, ENTER + 0.015);
      const spring = bounces * 0.05;
      rig.head.rotation.x = 0.6 * pulse(t, 0, ENTER);
      flail(rig, t * 0.4, flat);
      if (flat > 0) flatten(rig, 0, floor, 0, flat - spring);
      else pose(rig, 0, base + MIDDLE, 0);
      focus.set(0, base + 1.5, 0);
    };
  },
};

/** Left, right, and goodbye. */
const fish: CrashAct = {
  name: 'fish',
  seconds: 2.3,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object } = prop('fish');
    const slaps = [0.38, 0.5, 0.66];
    const hits = slaps.map((at, i) =>
      once(at, () => {
        sparks(0, floor + 1.2, 0, { count: i === 2 ? 26 : 12, speed: 8 + i * 2, color: 0x9fe0ff });
      }),
    );
    const appear = once(0.06, () => {
      sparks(0, floor, -2.6, { count: 16, speed: 7, color: 0x5cc8ff });
    });
    return (t) => {
      appear(t);
      for (const hit of hits) hit(t);
      const base = landing(t, floor);
      const up = pop(t, 0.05, ENTER) - smooth(t, 0.86, 1);
      // Leans back, and then over the rider, three times.
      const wind = -0.35 * smooth(t, 0.26, 0.33) * (1 - smooth(t, 0.8, 0.9));
      const slap = Math.max(
        ...slaps.map((at, i) => pulse(t, at - 0.06, at + 0.06) * (1 + i * 0.12)),
      );
      const last = 0.35 * pulse(t, 0.54, 0.63);
      object.position.set(0, floor - (1 - up) * 5, -2.6);
      object.rotation.set(wind - last + slap * 1.35, Math.sin(t * 9) * 0.15, 0);
      object.visible = up > 0.01;
      const flown = speedUp(t, slaps[2] - 0.06, 1) * (t >= slaps[2] ? 1 : 0);
      const dizzy = pulse(t, slaps[0], 0.49) - pulse(t, slaps[1], 0.62);
      const spin = (smooth(t, slaps[0], 0.48) + smooth(t, slaps[1], 0.61)) * TURN;
      flail(rig, t, Math.max(smooth(t, slaps[2], 0.7), Math.abs(dizzy) * 0.6));
      pose(rig, -flown * 24, base + MIDDLE + flown * 14, flown * 12 + Math.abs(dizzy) * 0.5, {
        turn: [flown * 20, spin, dizzy * 0.4],
        size: 1 - smooth(t, 0.93, 1) * 0.95,
      });
      const look = flown * watching(t);
      focus.set(-look * 7, base + 1.6 + look * 4, -0.7 * smooth(t, 0, 0.3));
    };
  },
};

export const ANIMAL_ACTS: readonly CrashAct[] = [chicken, frog, cow, fish];
