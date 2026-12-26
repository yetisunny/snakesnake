import { Quaternion, Vector3 } from 'three';
import { easing } from '../../sim/math';
import { ENTER, EXIT, pop, pulse, smooth, speedUp, steady } from './timing';
import { flail, MIDDLE, once, pose, TURN, type CrashAct } from './scenery';

const Y_AXIS = new Vector3(0, 1, 0);
const between = (min: number, max: number) => min + Math.random() * (max - min);

/** Every part bounces over the planet by itself, and the hat rolls off. */
const pieces: CrashAct = {
  name: 'pieces',
  seconds: 1.8,
  play: ({ rig, focus, ground }) => {
    const { body, head, hatStand } = rig;
    body.attach(hatStand);
    const flying = body.children.map((object) => ({
      object,
      size: object.scale.clone(),
      // Back from what they hit.
      speed: new Vector3(between(-4, 4), between(5, 10), between(-1.5, 5.5)),
      spin: new Vector3(between(-9, 9), between(-9, 9), between(-9, 9)),
    }));
    return (t, dt) => {
      const size = 1 - smooth(t, 0.86, 1);
      for (const { object, size: full, speed, spin } of flying) {
        const { position, rotation, scale } = object;
        speed.y -= 20 * dt;
        position.addScaledVector(speed, dt);
        const floor = ground(position.x, position.z) + 0.16;
        if (position.y < floor) {
          position.y = floor;
          speed.set(speed.x * 0.75, Math.abs(speed.y) * 0.52, speed.z * 0.75);
          spin.multiplyScalar(0.7);
        }
        rotation.x += spin.x * dt;
        rotation.y += spin.y * dt;
        rotation.z += spin.z * dt;
        scale.copy(full).multiplyScalar(size);
      }
      focus.copy(head.position).multiplyScalar(0.6);
    };
  },
};

/** The jetpack goes wild, and pops. */
const runaway: CrashAct = {
  name: 'runaway',
  seconds: 2.1,
  play: ({ rig, focus, sparks }) => {
    const { body, flames } = rig;
    const end = 0.86;
    const before = new Vector3(0, 0, 0);
    const heading = new Vector3();
    const goal = new Quaternion();
    let untilSmoke = 0;
    const burst = once(end, () => {
      const { x, y, z } = body.position;
      body.visible = false;
      sparks(x, y, z, { count: 24, speed: 12 });
      sparks(x, y, z, { count: 14, speed: 8, color: 0xffffff });
      sparks(x, y, z, { count: 14, speed: 15, color: 0xffd84d });
    });
    return (t, dt) => {
      burst(t);
      if (t >= end) return;
      flail(rig, t, smooth(t, 0, 0.15));
      rig.setFuel(100 * (1 - steady(t, 0, end)));
      for (const flame of flames) {
        flame.visible = true;
        flame.scale.set(1.5, between(1.4, 2.6), 1.5);
      }
      const width = 3.4 * smooth(t, 0, 0.6);
      before.copy(body.position);
      body.position.set(
        Math.sin(t * TURN * 2.2) * width,
        4.6 * smooth(t, 0, end) + 0.8 * Math.sin(t * TURN * 3) * smooth(t, 0, 0.3),
        Math.sin(t * TURN * 1.5) * width,
      );
      heading.subVectors(body.position, before);
      if (heading.lengthSq() > 1e-8) {
        // Head first.
        goal.setFromUnitVectors(Y_AXIS, heading.normalize());
        body.quaternion.slerp(goal, easing(14, dt));
      }
      focus.copy(body.position).multiplyScalar(0.75);
      focus.y += 0.6;
      untilSmoke -= dt;
      if (untilSmoke > 0) return;
      untilSmoke = 0.05;
      const { x, y, z } = body.position;
      sparks(x, y, z, { count: 2, speed: 2, color: 0xffb703 });
    };
  },
};

/** Up, up and away, until there is only a twinkle left. */
const space: CrashAct = {
  name: 'space',
  seconds: 1.8,
  play: ({ rig, focus, prop, sparks }) => {
    const { object: twinkle } = prop('twinkle');
    const [start, gone] = [0.16, 0.76];
    const launch = once(start, () => {
      sparks(0, 0, 0, { count: 20, speed: 10, color: 0xffffff });
    });
    return (t) => {
      launch(t);
      const crouch = pulse(t, 0, start * 1.3);
      const flown = speedUp(t, start, gone);
      const [x, y, z] = [flown * -5, MIDDLE + flown * 62, flown * 4];
      rig.body.visible = t < gone;
      flail(rig, t, smooth(t, start, 0.3));
      pose(rig, x, y - crouch * 0.4, z, {
        turn: [flown * 16, 0, flown * 6],
        size: [1 + crouch * 0.35, 1 - crouch * 0.5, 1 + crouch * 0.35],
      });
      if (t < gone) focus.set(x, y, z);
      const flash = pulse(t, gone, 1);
      twinkle.visible = flash > 0;
      twinkle.position.set(x, y, z);
      twinkle.scale.setScalar(Math.max(0.01, flash * 4.5));
      twinkle.rotation.z = t * 5;
    };
  },
};

/** Flat as a sheet of paper, sliding down, and then the wind takes it. */
const pancake: CrashAct = {
  name: 'pancake',
  seconds: 2.1,
  play: ({ rig, focus, floor }) => {
    return (t) => {
      const flat = pop(t, 0, 0.16);
      const slid = smooth(t, 0.2, 0.46);
      const fallen = smooth(t, 0.44, 0.62);
      const blown = speedUp(t, 0.66, 1);
      const sway = Math.sin(t * 26) * smooth(t, 0.62, 0.75);
      const low = floor + 0.12;
      const y = MIDDLE * (1 - slid * 0.35) * (1 - fallen) + low * fallen + blown * 9;
      pose(rig, -blown * 14 + sway * 0.6, y, -0.45 + fallen * 0.9 + blown * 5, {
        turn: [
          (fallen * Math.PI) / 2 - smooth(t, 0.66, 0.8) * 1.1 + sway * 0.5,
          0,
          slid * 0.25 + sway * 0.5,
        ],
        size: [1 + flat * 0.5, 1 + flat * 0.25 - slid * 0.15, 1 - flat * 0.93],
      });
      rig.arms[0].joint.rotation.z = -1.7 * flat;
      rig.arms[1].joint.rotation.z = 1.7 * flat;
      focus.set(-blown * 7, y * 0.8, 0);
    };
  },
};

/** Blows up like a balloon, and then somebody lets go of it. */
const balloon: CrashAct = {
  name: 'balloon',
  seconds: 2.2,
  play: ({ rig, focus, sparks }) => {
    const loose = 0.6;
    let untilPuff = 0;
    return (t, dt) => {
      const air = pop(t, 0, 0.36) * (1 - smooth(t, loose, 0.96));
      const wobble = Math.sin(t * 40) * 0.05 * air;
      const gone = smooth(t, loose, 1);
      const x = Math.sin(gone * TURN * 1.6) * 3.4 * smooth(t, loose, 0.75) - gone * 5;
      const y = MIDDLE + air * 0.5 + 2.4 * smooth(t, 0.2, loose) + gone * 5;
      const z = Math.sin(gone * TURN * 2.3) * 2.4 * smooth(t, loose, 0.75);
      flail(rig, t * 0.4, smooth(t, 0, 0.2));
      pose(rig, x, y, z, {
        turn: [gone * 14, 0, Math.sin(t * 12) * 0.2 + gone * 19],
        size: [
          (1 + air * 1.5 + wobble) * (1 - gone * 0.75),
          (1 + air * 0.6 - wobble) * (1 - gone * 0.75),
          (1 + air * 1.5 + wobble) * (1 - gone * 0.75),
        ],
      });
      focus.set(x * 0.6, y, z * 0.6);
      untilPuff -= dt;
      if (t < loose || untilPuff > 0) return;
      untilPuff = 0.05;
      sparks(x, y, z, { count: 2, speed: 3, color: 0xffffff });
    };
  },
};

/** Spins like a top, right into the ground. */
const drill: CrashAct = {
  name: 'drill',
  seconds: 1.7,
  play: ({ rig, focus, floor, sparks }) => {
    let untilDirt = 0;
    return (t, dt) => {
      const landed = speedUp(t, 0, 0.22);
      const spin = TURN * 13 * speedUp(t, 0, 1);
      const deep = smooth(t, 0.38, 0.9);
      const y = MIDDLE + floor * landed - deep * 2.4;
      const lean = 0.35 * pulse(t, 0.05, 0.6);
      flail(rig, 0, smooth(t, 0.05, 0.3) * (1 - smooth(t, 0.35, 0.5)));
      pose(rig, Math.sin(t * 14) * lean, y, Math.cos(t * 14) * lean, {
        turn: [lean * 0.7, spin, 0],
      });
      rig.body.visible = deep < 1;
      focus.set(0, floor * landed + 0.8, 0);
      untilDirt -= dt;
      if (deep === 0 || deep === 1 || untilDirt > 0) return;
      untilDirt = 0.06;
      sparks(0, floor, 0, { count: 5, speed: 7, color: 0x8a93c4 });
    };
  },
};

/** Frozen, and off it slides. */
const ice: CrashAct = {
  name: 'ice',
  seconds: 1.8,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object: cube } = prop('ice');
    const freeze = once(0.06, () => {
      sparks(0, 1, 0, { count: 14, speed: 6, color: 0xbfefff });
    });
    return (t) => {
      freeze(t);
      const cold = Math.max(0.01, pop(t, 0.02, 0.24));
      const landed = speedUp(t, 0.2, 0.36);
      const gone = speedUp(t, 0.4, 1);
      const shiver = Math.sin(t * 160) * 0.04 * pulse(t, 0.05, 0.4);
      const [x, z] = [-gone * 17, gone * 4];
      const drop = floor * landed;
      const y = (gone > 0 ? ground(x, z) : drop) + 1.05;
      const turn = [0, gone * 9, gone * 0.6] as const;
      cube.position.set(x + shiver, y, z);
      cube.rotation.set(...turn);
      cube.scale.setScalar(cold);
      pose(rig, x + shiver, y - 0.1, z, { turn });
      focus.set(x * 0.6, y - 0.3, z * 0.6);
    };
  },
};

/** Floats off in a soap bubble. It doesn't last. */
const bubble: CrashAct = {
  name: 'bubble',
  seconds: 2.3,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object: soap } = prop('bubble');
    const burst = once(EXIT, () => {
      soap.visible = false;
      sparks(soap.position.x, soap.position.y, soap.position.z, {
        count: 22,
        speed: 6,
        color: 0xbfe9ff,
      });
    });
    const splash = once(0.96, () => {
      rig.body.visible = false;
      sparks(-1, floor, 0, { count: 16, speed: 7 });
    });
    return (t) => {
      burst(t);
      const size = pop(t, 0, ENTER);
      const up = smooth(t, 0.18, EXIT);
      const fallen = speedUp(t, EXIT + 0.07, 0.96);
      const wobble = Math.sin(t * 22) * 0.06;
      const [x, z] = [-up + Math.sin(t * 9) * 0.35 * up, Math.sin(t * 7) * 0.3 * up];
      const top = MIDDLE + up * 5;
      const y = top + (floor + 0.3 - top) * fallen;
      soap.position.set(x, top, z);
      soap.scale.set(size * (1 + wobble), size * (1 - wobble), size * (1 + wobble));
      flail(rig, t * (t < EXIT ? 0.3 : 1), smooth(t, 0.1, 0.3));
      pose(rig, x, y, z, { turn: [up * 1.2 + fallen * 2, 0, Math.sin(t * 8) * 0.4] });
      focus.set(x, y * 0.85, z);
      splash(t);
    };
  },
};

/** With wings and a halo, on the way to a better place. */
const angel: CrashAct = {
  name: 'angel',
  seconds: 2.2,
  play: ({ rig, focus, floor, prop }) => {
    const { object, halo, wings, light } = prop('angel');
    return (t) => {
      const grown = Math.max(0.01, pop(t, 0.06, ENTER));
      const up = speedUp(t, 0.22, 1);
      const size = 1 - smooth(t, 0.8, 1);
      const y = up * 13 + Math.sin(t * 16) * 0.12 * smooth(t, 0.2, 0.4);
      const turn = smooth(t, 0.2, 1) * TURN * 0.6;
      rig.arms[0].joint.rotation.set(0, 0, -1.1 * grown);
      rig.arms[1].joint.rotation.set(0, 0, 1.1 * grown);
      pose(rig, 0, y + MIDDLE * size, 0, { turn: [0, turn, 0], size });
      object.rotation.y = turn;
      halo.position.set(0, y + (1.95 + (1 - grown) * 2) * size, 0);
      halo.scale.setScalar(grown * size + 0.01);
      wings.forEach((wing, i) => {
        wing.position.y = y + 1.05 * size;
        wing.scale.setScalar(grown * size + 0.01);
        wing.rotation.y = (i === 0 ? 1 : -1) * (0.3 + Math.sin(t * 34) * 0.5);
      });
      light.position.y = floor;
      light.scale.set(1, Math.max(0.01, smooth(t, 0, 0.3)), 1);
      light.visible = size > 0.05;
      focus.set(0, 0.8 + y * 0.8, 0);
    };
  },
};

/** Skips over the ground, like a stone over water. */
const skip: CrashAct = {
  name: 'skip',
  seconds: 1.8,
  play: ({ rig, focus, ground, sparks }) => {
    const hops = 3;
    let landed = 0;
    return (t) => {
      const gone = 0.4 * steady(t, 0.08, 1) + 0.6 * smooth(t, 0.08, 1);
      const hop = gone * hops;
      const [x, z] = [-gone * 10, gone * 3];
      const high = Math.abs(Math.sin(hop * Math.PI)) * 2.4 * (1 - gone * 0.7);
      const lying = smooth(t, 0, 0.16);
      const start = MIDDLE * (1 - smooth(t, 0.05, 0.25));
      const y = start + (ground(x, z) + 0.3 + high) * smooth(t, 0.05, 0.25);
      flail(rig, 0, lying);
      pose(rig, x, y, z, {
        turn: [(lying * Math.PI) / 2, 0, gone * TURN * 5],
        size: 1 - smooth(t, 0.93, 1) * 0.9,
      });
      focus.set(x * 0.65, y * 0.6, z * 0.65);
      if (Math.floor(hop) <= landed) return;
      landed = Math.floor(hop);
      sparks(x, y, z, { count: 12, speed: 6 });
    };
  },
};

/** One last dance, until the lights come down. */
const disco: CrashAct = {
  name: 'disco',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { mirror, lights } = prop('disco');
    const { arms, legs } = rig;
    const [falls, lands] = [EXIT + 0.02, 0.84];
    const crash = once(lands, () => {
      lights.visible = false;
      sparks(0, floor + 0.5, 0, { count: 20, speed: 9, color: 0xffffff });
      sparks(0, floor + 0.5, 0, { count: 14, speed: 6, color: 0xff3b6b });
    });
    lights.visible = true;
    return (t) => {
      crash(t);
      const base = floor * speedUp(t, 0, 0.2);
      const beat = t * TURN * 5;
      const mood = smooth(t, 0.2, 0.32) * (1 - smooth(t, 0.7, 0.76));
      const flat = smooth(t, lands - 0.02, lands + 0.03);
      const jump = Math.abs(Math.sin(beat)) * 0.35 * mood;
      pose(rig, Math.sin(beat / 2) * 0.35 * mood, base + jump + MIDDLE * (1 - flat * 0.9), 0, {
        turn: [0, smooth(t, 0.42, 0.62) * TURN * 2, Math.sin(beat) * 0.2 * mood],
        size: [1 + flat * 0.8, 1 - flat * 0.9, 1 + flat * 0.8],
      });
      arms[0].joint.rotation.set(0, 0, -(1.4 + Math.sin(beat) * 1.2) * mood);
      arms[1].joint.rotation.set(0, 0, (1.4 - Math.sin(beat) * 1.2) * mood);
      legs[0].joint.rotation.z = -0.3 * Math.abs(Math.sin(beat)) * mood;
      legs[1].joint.rotation.z = 0.3 * Math.abs(Math.sin(beat)) * mood;
      const height = 3.9 + (1 - pop(t, 0.02, ENTER)) * 9 - 3.05 * speedUp(t, falls, lands);
      mirror.position.y = floor + height;
      mirror.rotation.y = t * 9;
      lights.position.y = floor + height;
      lights.rotation.y = -t * 7;
      lights.scale.setScalar(Math.max(0.01, smooth(t, 0.2, 0.3)));
      focus.set(0, base + 1.6 - flat * 0.7, 0);
    };
  },
};

export const BODY_ACTS: readonly CrashAct[] = [
  pieces,
  runaway,
  space,
  pancake,
  balloon,
  drill,
  ice,
  bubble,
  angel,
  skip,
  disco,
];
