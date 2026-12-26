import { DIRT, flail, landing, MIDDLE, once, pose, watching, TURN, type CrashAct } from './scenery';
import { ENTER, EXIT, pop, pulse, smooth, speedUp, steady } from './timing';

/** Golden brown on both sides. */
const toaster: CrashAct = {
  name: 'toaster',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, body, lever, toasts } = prop('toaster');
    const ready = 0.6;
    const ding = once(ready, () => {
      sparks(0, floor + 2, 0, { count: 22, speed: 8, color: 0xffb703 });
    });
    return (t) => {
      ding(t);
      const base = landing(t, floor);
      const size = Math.max(0.01, pop(t, 0, 0.2) * (1 - smooth(t, 0.92, 1)));
      const heat = Math.sin(t * 170) * 0.05 * pulse(t, 0.36, ready);
      const flown = steady(t, ready, 0.98);
      const arc = flown * 7.5 - flown ** 2 * 7.5;
      object.position.set(heat, floor, 0);
      object.scale.setScalar(size);
      body.scale.y = 1 - 0.12 * pulse(t, ready - 0.04, ready + 0.06);
      lever.position.y =
        1.4 - 0.8 * (smooth(t, 0.28, 0.36) - smooth(t, ready - 0.01, ready + 0.03));
      toasts.forEach((toast, i) => {
        const side = i === 0 ? -1 : 1;
        toast.position.set(-flown * 2, 1.35 + arc * 4.4, side * (0.55 + flown * 2.4));
        toast.rotation.set(side * flown * 9, 0, flown * 4);
      });
      // Up, and into the slot.
      const hop = 2.3 * smooth(t, 0, 0.16);
      const into = speedUp(t, 0.18, 0.32) * 2.1;
      flail(rig, t, smooth(t, ready, 0.66));
      pose(rig, heat - flown * 3, base + MIDDLE + hop - into + arc * 6, 0, {
        turn: [0, Math.PI / 2, -flown * 11],
        size: 1 - smooth(t, 0.92, 1) * 0.95,
      });
      focus.set(0, base + 1.4 + arc * 1.6, 0);
    };
  },
};

/** With cheese. */
const burger: CrashAct = {
  name: 'burger',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, ...layers } = prop('burger');
    const { bottom, lettuce, patty, cheese, top } = layers;
    const falling = [
      { layer: lettuce, at: 0.3, y: 0.95 },
      { layer: patty, at: 0.37, y: 1.18 },
      { layer: cheese, at: 0.44, y: 1.41 },
      { layer: top, at: 0.52, y: 1.5 },
    ];
    const bites = [0.68, 0.78, 0.88];
    const crumbs = bites.map((at, i) =>
      once(at, () => {
        sparks(0, floor + 0.9, 0, { count: 14, speed: 7, color: i % 2 ? 0x58d63c : 0xe0a050 });
      }),
    );
    return (t) => {
      for (const crumb of crumbs) crumb(t);
      const base = landing(t, floor);
      const eaten = bites.reduce((sum, at) => sum + smooth(t, at - 0.01, at + 0.03), 0) / 3;
      const munch = Math.max(...bites.map((at) => pulse(t, at - 0.03, at + 0.05)));
      const size = Math.max(0.01, 1 - eaten);
      const squash = 1 - munch * 0.25 - 0.12 * pulse(t, 0.52, 0.6);
      object.position.set(0, floor, 0);
      object.scale.set(size, size * squash, size);
      bottom.position.y = 0.2;
      bottom.scale.setScalar(Math.max(0.01, pop(t, 0.02, 0.18)));
      for (const { layer, at, y } of falling) {
        layer.position.y = y + (1 - speedUp(t, at - 0.2, at)) * 12;
        layer.rotation.y = (1 - smooth(t, at - 0.2, at)) * 3;
      }
      const lying = smooth(t, 0.06, 0.22);
      flail(rig, t * 0.5, lying);
      const y = base + MIDDLE + (0.68 - MIDDLE) * lying;
      pose(rig, 0, y * 1 - (1 - size * squash) * 0.68 * lying, 0, {
        turn: [(lying * Math.PI) / 2, 0, 0],
        size: size * 0.98,
      });
      focus.set(0, base + 1.1, 0);
    };
  },
};

/** It gets hot, and then: pop! */
const popcorn: CrashAct = {
  name: 'popcorn',
  seconds: 2,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object } = prop('popcorn');
    const pops = 0.4;
    const burst = once(pops, () => {
      rig.body.visible = false;
      sparks(0, floor + 1, 0, { count: 22, speed: 10, color: 0xffffff });
      sparks(0, floor + 1, 0, { count: 12, speed: 7, color: 0xffc928 });
    });
    return (t) => {
      const base = landing(t, floor);
      const heat = speedUp(t, 0, pops);
      const shake = Math.sin(t * 190) * 0.14 * heat;
      const small = Math.abs(Math.sin(t * 46)) * 0.5 * heat;
      flail(rig, 0, heat);
      pose(rig, shake, base + MIDDLE + small, 0, {
        turn: [0, t * 9 * heat, shake],
        size: [1 + heat * 0.35, 1 - heat * 0.2, 1 + heat * 0.35],
      });
      burst(t);
      const gone = steady(t, pops, 1);
      const x = -gone * 8;
      const hop = Math.abs(Math.sin(gone * Math.PI * 3)) * 2.6 * (1 - gone * 0.6);
      object.visible = gone > 0;
      object.position.set(x, ground(x, 0) + 0.8 + hop, 0);
      object.rotation.z = gone * TURN * 1.5;
      object.scale.setScalar(
        Math.max(0.01, 1.35 * pop(t, pops, pops + 0.14) * (1 - smooth(t, 0.93, 1))),
      );
      focus.set(x * 0.5, base + 1 + hop * 0.3, 0);
    };
  },
};

/** Rolled up with the spaghetti. Someone is hungry up there. */
const fork: CrashAct = {
  name: 'fork',
  seconds: 2.3,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, fork: metal, pasta, balls } = prop('fork');
    const stab = once(ENTER, () => {
      sparks(0, floor, 0, { count: 14, speed: 7, color: DIRT });
    });
    return (t) => {
      stab(t);
      const base = landing(t, floor);
      const down = speedUp(t, 0, ENTER);
      const up = speedUp(t, EXIT - 0.04, 1) * 15;
      const spin = smooth(t, 0.32, EXIT) * TURN * 3;
      object.position.set(0, floor + (1 - down) * 14 + up, 0);
      object.rotation.y = spin;
      metal.position.x = -0.45;
      pasta.forEach((loop, i) => {
        loop.scale.setScalar(Math.max(0.01, pop(t, 0.34 + i * 0.045, 0.46 + i * 0.045)));
      });
      balls.scale.setScalar(Math.max(0.01, pop(t, 0.6, 0.7)));
      const shock = pulse(t, ENTER, ENTER + 0.1) * 0.6;
      flail(rig, t, smooth(t, ENTER, 0.4) * (1 - smooth(t, 0.42, 0.56) * 0.6));
      pose(rig, 0, base + MIDDLE + shock + up, 0, { turn: [0, spin, 0] });
      focus.set(0, base + 1.3 + up * 0.3 * watching(t), 0);
    };
  },
};

/** Two scoops, please. */
const icecream: CrashAct = {
  name: 'icecream',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object } = prop('icecream');
    const { legs, arms } = rig;
    const drop = once(ENTER, () => {
      sparks(0, floor + 1.6, 0, { count: 18, speed: 6, color: 0xff8fc0 });
    });
    const splat = once(0.86, () => {
      sparks(-1.2, floor + 0.3, 0.5, { count: 20, speed: 7, color: 0xff8fc0 });
    });
    return (t) => {
      drop(t);
      splat(t);
      const base = landing(t, floor);
      const down = speedUp(t, 0, ENTER);
      // Walks around without seeing a thing.
      const walk = smooth(t, 0.36, 0.72);
      const steps = Math.sin(t * 62) * pulse(t, 0.34, 0.76);
      const angle = walk * TURN;
      const x = -Math.sin(angle) * 1.1 - 0.4 * walk;
      const z = (1 - Math.cos(angle)) * 0.9;
      const fallen = speedUp(t, 0.74, 0.86);
      const squash = pulse(t, ENTER, ENTER + 0.1) * 0.35;
      const reach = smooth(t, 0.34, 0.42);
      legs[0].joint.rotation.x = steps * 0.8;
      legs[1].joint.rotation.x = -steps * 0.8;
      arms[0].joint.rotation.set(1.5 * reach, 0, -0.3 * reach);
      arms[1].joint.rotation.set(1.5 * reach, 0, 0.3 * reach);
      const size = 1 - smooth(t, 0.92, 1) * 0.95;
      const lean = (fallen * Math.PI) / 2 + steps * 0.12;
      const y = base + MIDDLE * (1 - squash) * (1 - fallen) + 0.35 * fallen;
      pose(rig, x, y, z, {
        turn: [0, -angle, lean],
        size: [size * (1 + squash), size * (1 - squash), size * (1 + squash)],
      });
      // Sits on the head, wherever that goes.
      const high = (0.42 - squash) * size;
      object.position.set(x - Math.sin(lean) * high, y + Math.cos(lean) * high, z);
      object.position.y += (1 - down) * 14;
      object.rotation.z = lean;
      object.scale.setScalar(size);
      focus.set(x * 0.5, base + 1.2 - fallen * 0.5, z * 0.5);
    };
  },
};

export const FOOD_ACTS: readonly CrashAct[] = [toaster, burger, popcorn, fork, icecream];
