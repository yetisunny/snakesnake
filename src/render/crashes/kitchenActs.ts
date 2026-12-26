import {
  DIRT,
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

/** With their head still sticking out. */
const sushi: CrashAct = {
  name: 'sushi',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, rice, band, sticks } = prop('sushi');
    const grab = 0.6;
    const pinched = once(grab, () => {
      sparks(0, floor + 1, 0, { count: 14, speed: 6, color: 0xffffff });
    });
    return (t) => {
      pinched(t);
      const base = landing(t, floor);
      const lying = smooth(t, 0.04, 0.2);
      const up = speedUp(t, 0.76, 1) * 15;
      // The first try to lift it goes wrong.
      const slip = pulse(t, 0.63, 0.73) * 0.9;
      const y = floor + 0.9 + up + slip * 0.6;
      const squeeze = pop(t, grab - 0.03, grab + 0.05) * 0.1;
      object.position.set(0, y, 0);
      object.rotation.x = slip * 0.35;
      rice.scale.set(1, 1 + squeeze, 1 - squeeze).multiplyScalar(Math.max(0.01, pop(t, 0.2, 0.32)));
      band.scale.copy(rice.scale).multiplyScalar(Math.max(0.01, pop(t, 0.32, 0.42)));
      const reach = 1 - smooth(t, 0.36, 0.52);
      const open = 1 - smooth(t, 0.53, grab);
      sticks.forEach((stick, i) => {
        const side = i === 0 ? -1 : 1;
        stick.position.set(0, reach * 13, side * (0.85 + open * 0.9));
        stick.rotation.x = side * (0.1 + open * 0.16);
      });
      flail(rig, t * 0.7, smooth(t, 0.3, 0.4));
      const height = base + MIDDLE;
      pose(rig, 0.1 * lying, height + (y - height) * lying, 0, {
        turn: [slip * 0.35, 0, (-lying * Math.PI) / 2],
      });
      focus.set(0, base + 1.1 + up * 0.3 * watching(t), 0);
    };
  },
};

/** A healthy start of the day. */
const blender: CrashAct = {
  name: 'blender',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, blades, juice, straw } = prop('blender');
    const [starts, done] = [0.36, 0.64];
    let untilSplash = 0;
    return (t, dt) => {
      const base = landing(t, floor);
      const spinning = pulse(t, starts, 0.72);
      const shake = Math.sin(t * 200) * 0.07 * spinning;
      const mixed = smooth(t, 0.44, done);
      const drunk = smooth(t, 0.76, 0.9);
      const size = shown(t);
      object.position.set(shake, floor, shake * 0.6);
      object.scale.setScalar(size);
      blades.rotation.y = steady(t, starts, 1) * 90;
      juice.position.y = 0.95;
      juice.scale.y = Math.max(0.01, mixed * 2 * (1 - drunk));
      juice.visible = mixed > 0 && drunk < 1;
      straw.position.set(
        0.3,
        1.2 + (1 - smooth(t, 0.66, 0.75)) * 12 + speedUp(t, 0.91, 1) * 12,
        0.3,
      );
      straw.rotation.x = 0.12;
      const hop = smooth(t, 0, 0.17) * 4 - speedUp(t, 0.16, 0.28) * 2.6;
      const round = speedUp(t, starts, done) * TURN * 7;
      const wide = 0.35 * spinning;
      flail(rig, t, smooth(t, starts, 0.44));
      pose(
        rig,
        Math.sin(round) * wide + shake,
        base + MIDDLE + hop + mixed * 0.3,
        Math.cos(round) * wide,
        {
          turn: [0, round, Math.sin(round) * 0.4 * spinning],
          size: 1 - mixed * 0.97,
        },
      );
      rig.body.visible = mixed < 1;
      focus.set(0, base + 1.9, 0);
      untilSplash -= dt;
      if (spinning < 0.4 || untilSplash > 0) return;
      untilSplash = 0.08;
      sparks(0, floor + 3.6, 0, { count: 4, speed: 5, color: 0xff9a2e });
    };
  },
};

/** One with extra rider, please. */
const pizza: CrashAct = {
  name: 'pizza',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, dough, toppings } = prop('pizza');
    const catches = 0.72;
    const flour = once(0.2, () => {
      sparks(0, floor + 0.3, 0, { count: 20, speed: 7, color: 0xffffff });
    });
    return (t) => {
      flour(t);
      const base = landing(t, floor);
      const lying = smooth(t, 0.04, 0.2);
      const tossed = steady(t, 0.5, catches);
      const high = (tossed - tossed ** 2) * 13 + pulse(t, catches, 0.8) * 0.3;
      const spin = smooth(t, 0.46, 0.8) * TURN * 2.5;
      const away = speedUp(t, 0.82, 1);
      const y = floor + 0.2 + high + away * 5;
      const x = -away * 20;
      object.position.set(x, y, 0);
      object.rotation.y = -spin - away * 12;
      object.scale.setScalar(leaving(t));
      dough.scale.setScalar(Math.max(0.01, pop(t, 0.06, 0.24)));
      toppings.forEach((topping, i) => {
        const angle = i * 2.4;
        const radius = 0.75 + (i % 3) * 0.32;
        const at = 0.3 + i * 0.017;
        topping.position.set(
          Math.sin(angle) * radius,
          0.18 + (1 - speedUp(t, at - 0.12, at)) * 12,
          Math.cos(angle) * radius,
        );
      });
      flail(rig, t * 0.5, lying);
      const stand = base + MIDDLE;
      pose(rig, x, stand + (y + 0.42 - stand) * lying, 0, {
        turn: [(lying * Math.PI) / 2, 0, spin + away * 12],
        size: leaving(t),
      });
      focus.set(x * 0.3 * watching(t), base + 1 + high * 0.6, 0);
    };
  },
};

/** Golden brown on both sides, and then over the shoulder. */
const pan: CrashAct = {
  name: 'pan',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object } = prop('pan');
    const flips = [
      [0.34, 0.5],
      [0.54, 0.72],
    ] as const;
    let untilHiss = 0;
    return (t, dt) => {
      const base = landing(t, floor);
      const lying = smooth(t, 0.06, 0.22);
      const lifted = smooth(t, 0.16, 0.3) * 0.7;
      const toss = speedUp(t, 0.78, 1);
      const flick = Math.max(
        ...flips.map(([from]) => pulse(t, from - 0.05, from + 0.05)),
        pulse(t, 0.73, 0.84),
      );
      const arcs = flips.map(([from, to]) => steady(t, from, to));
      const high = arcs.reduce((sum, a) => sum + (a - a * a) * 13, 0);
      const turned = arcs.reduce((sum, a) => sum + smooth(a) * Math.PI, 0);
      const y = floor + 0.15 + lifted + flick * 0.45;
      object.position.set(0, y - speedUp(t, 0.88, 1) * 2, (1 - smooth(t, 0, 0.2)) * -9);
      object.rotation.set(-flick * 0.25, Math.PI, 0);
      object.scale.setScalar(1 - smooth(t, 0.92, 1) * 0.99);
      const stand = base + MIDDLE;
      flail(rig, t, smooth(t, 0.2, 0.3) * 0.6 + toss * 0.4);
      pose(rig, -toss * 16, stand + (y + 0.4 - stand) * lying + high + toss * 13, 0, {
        turn: [(lying * Math.PI) / 2 + turned + toss * 9, 0, 0],
        size: 1 - smooth(t, 0.93, 1) * 0.95,
      });
      const look = toss * watching(t);
      focus.set(-look * 6, base + 1.2 + high * 0.45 + look * 4, 0);
      untilHiss -= dt;
      if (t < 0.3 || t > 0.78 || high > 0.2 || untilHiss > 0) return;
      untilHiss = 0.06;
      sparks(0, y + 0.2, 0, { count: 4, speed: 5, color: 0xffd84d });
    };
  },
};

/** Never shake it before you open it. */
const soda: CrashAct = {
  name: 'soda',
  seconds: 2.3,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object } = prop('soda');
    const opens = 0.6;
    let untilFoam = 0;
    return (t, dt) => {
      const base = landing(t, floor);
      const shake = pulse(t, 0.26, opens + 0.06);
      const lean = Math.sin(t * 95) * 0.17 * shake;
      const up = smooth(t, 0.02, 0.2);
      const blown = speedUp(t, opens, 1);
      const swell = 1 + 0.16 * smooth(t, 0.3, opens) - 0.3 * smooth(t, opens, 0.7);
      object.position.set(lean, floor + Math.abs(lean) * 0.8, 0);
      object.rotation.z = -lean;
      object.scale.set(shown(t) * swell, shown(t), shown(t) * swell);
      flail(rig, t, Math.max(shake * 0.6, smooth(t, opens, 0.66)));
      const drift = Math.sin(t * 24) * 0.9 * steady(t, opens, 0.8);
      const y = base + MIDDLE + up * 2.3 + blown * 19;
      pose(rig, lean * 2.2 + drift - blown * 3, y, drift * 0.6, {
        turn: [0, blown * 12, -lean],
        size: 1 - smooth(t, 0.92, 1) * 0.95,
      });
      focus.set(0, base + 1.8 + blown * 5 * watching(t), 0);
      untilFoam -= dt;
      if (t < opens || t > 0.9 || untilFoam > 0) return;
      untilFoam = 0.03;
      sparks(0, floor + 2.4, 0, { count: 8, speed: 13, color: 0xffffff });
      sparks(drift, y - 1, 0, { count: 3, speed: 4, color: 0xa8653a });
    };
  },
};

/** Rolls away with them. */
const donut: CrashAct = {
  name: 'donut',
  seconds: 2.3,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object } = prop('donut');
    const lands = ENTER;
    const thud = once(lands, () => {
      sparks(0, floor, 0, { count: 16, speed: 7, color: DIRT });
      sparks(0, floor + 1.5, 0, { count: 10, speed: 7, color: 0xff8fc0 });
    });
    return (t) => {
      thud(t);
      const base = landing(t, floor);
      const curled = smooth(t, 0.06, 0.24);
      const squash = pulse(t, lands, lands + 0.1) * 0.22;
      // To one side, to the other, and off.
      const away = speedUp(t, 0.62, 1);
      const z = 1.6 * (pulse(t, 0.36, 0.5) - 0.9 * pulse(t, 0.5, 0.66)) - away * 13;
      const y = ground(0, z) + 1.8;
      const roll = z / 1.8;
      object.position.set(0, y + (1 - speedUp(t, 0, lands)) * 13 - squash, z);
      object.rotation.x = roll;
      const size = 1 - smooth(t, 0.94, 1) * 0.95;
      object.scale.set(size, size * (1 - squash), size * (1 + squash));
      for (const { joint, middle } of rig.legs) {
        joint.rotation.x = 1.5 * curled;
        middle.rotation.x = -1.6 * curled;
      }
      const stand = base + MIDDLE;
      rig.arms[0].joint.rotation.z = -2.2 * curled;
      rig.arms[1].joint.rotation.z = 2.2 * curled;
      pose(rig, 0, stand + (y - stand) * curled, z, {
        turn: [roll, 0, 0],
        size: size * (1 - curled * 0.15),
      });
      focus.set(0, base + 1.5, z * 0.25 * watching(t));
    };
  },
};

/** Three times is enough, or it gets bitter. */
const tea: CrashAct = {
  name: 'tea',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, cup, string, label } = prop('tea');
    const dips = [0.34, 0.48, 0.62];
    const splashes = dips.map((at) =>
      once(at + 0.02, () => {
        sparks(0, floor + 1.6, 0, { count: 14, speed: 7, color: 0xa8653a });
      }),
    );
    return (t) => {
      for (const splash of splashes) splash(t);
      const base = landing(t, floor);
      const held = smooth(t, 0.04, 0.22);
      const dip = Math.max(...dips.map((at) => pulse(t, at - 0.04, at + 0.1)));
      const away = speedUp(t, 0.78, 1) * 15;
      const drip = Math.sin(t * 34) * 0.12 * smooth(t, 0.2, 0.3);
      const y = base + MIDDLE + held * 2.7 - dip * 2.1 + away;
      object.position.y = floor;
      cup.scale.setScalar(shown(t, 0.04));
      cup.rotation.y = 0.15 * Math.sin(t * 30) * dip;
      string.position.set(0, y - floor + 0.6 + (1 - smooth(t, 0, 0.12)) * 8, drip);
      label.position.set(0, string.position.y + 2.4, drip);
      label.rotation.y = t * 9;
      flail(rig, t, held * (1 - dip * 0.5));
      pose(rig, 0, y, drip, { turn: [drip, t * 2 * held, 0] });
      focus.set(0, base + 1.9 + away * 0.3 * watching(t), 0);
    };
  },
};

/** It wobbles, and so do they. */
const jelly: CrashAct = {
  name: 'jelly',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, plate, pudding, cherry, spoon } = prop('jelly');
    const [plops, scoops] = [ENTER, 0.7];
    const plop = once(plops, () => {
      sparks(0, floor + 0.4, 0, { count: 18, speed: 7, color: 0x7dff6a });
    });
    const scoop = once(scoops, () => {
      sparks(0, floor + 1.2, 0, { count: 14, speed: 6, color: 0x7dff6a });
    });
    return (t) => {
      plop(t);
      scoop(t);
      const base = landing(t, floor);
      const calm = 1 - steady(t, plops, 0.66) * 0.8;
      const wobble = Math.sin((t - plops) * 62) * 0.24 * calm * (t < plops ? 0 : 1);
      const drop = (1 - speedUp(t, 0.04, plops)) * 12;
      object.position.y = floor;
      plate.scale.setScalar(shown(t));
      const taken = speedUp(t, scoops + 0.03, 1);
      const left = shown(t) * (1 - 0.5 * smooth(t, scoops, scoops + 0.06));
      pudding.position.y = 0.12 + drop;
      pudding.scale.set(
        shown(t) * (1 - wobble * 0.5),
        left * (1 + wobble),
        shown(t) * (1 - wobble * 0.5),
      );
      pudding.rotation.x = wobble * 0.5;
      cherry.position.set(
        0,
        2.2 * left * (1 + wobble) + (1 - speedUp(t, 0.32, 0.42)) * 12 + taken * 15,
        wobble,
      );
      const near = smooth(t, 0.5, scoops);
      spoon.position.set(0, 0.75 + (1 - near) * 5 + taken * 15, -(1 - near) * 7);
      flail(rig, t * 0.35, smooth(t, plops, 0.36));
      pose(rig, 0, base + MIDDLE + 0.25 * smooth(t, 0.1, plops) + taken * 15, wobble * 0.7, {
        turn: [wobble * 0.7, t * 3 * smooth(t, plops, 0.5), 0],
        size: [1 - wobble * 0.4, 1 + wobble * 0.6, 1 - wobble * 0.4],
      });
      focus.set(0, base + 1.3 + taken * 4 * watching(t), 0);
    };
  },
};

export const KITCHEN_ACTS: readonly CrashAct[] = [
  sushi,
  blender,
  pizza,
  pan,
  soda,
  donut,
  tea,
  jelly,
];
