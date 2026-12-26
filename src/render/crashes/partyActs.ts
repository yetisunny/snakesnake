import {
  DIRT,
  flail,
  flatten,
  landing,
  leaving,
  link,
  MIDDLE,
  once,
  pose,
  shown,
  stride,
  TURN,
  vanishing,
  watching,
  type CrashAct,
} from './scenery';
import { pop, pulse, smooth, speedUp, steady } from './timing';
import type { Triple } from './workshop';

/** Turned this far, a rider looks into the camera. */
const TO_CAMERA = -Math.PI / 2;

/** A classic. */
const pie: CrashAct = {
  name: 'pie',
  seconds: 2.3,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { dish, cream } = prop('pie');
    const hit = 0.32;
    const falls = 0.76;
    const splat = once(hit, () => {
      sparks(0, floor + 1.5, -0.6, { count: 30, speed: 9, color: 0xffffff });
    });
    const thud = once(falls, () => {
      sparks(0, floor, 1, { count: 14, speed: 7, color: DIRT });
    });
    return (t) => {
      splat(t);
      thud(t);
      const base = landing(t, floor);
      // The face is at this height.
      const face = base + 1.35;
      const flies = 1 - steady(t, 0.04, hit);
      const drops = speedUp(t, 0.42, 0.58);
      const z = -0.55 - flies * 14;
      const down = ground(0, -0.9) + 0.15;
      dish.position.set(
        0,
        face + pulse(t, 0.04, hit) * 1.6 + (down - face) * drops,
        z - drops * 0.4,
      );
      dish.rotation.set(-drops * 1.5, 0, flies * 9);
      dish.scale.setScalar(Math.max(0.01, (1 - smooth(flies, 0.8, 1)) * leaving(t)));
      const rock = smooth(t, hit, hit + 0.04) - smooth(t, 0.4, 0.5);
      const wobble = Math.sin(t * 34) * 0.16 * pulse(t, 0.44, 0.72);
      const back = speedUp(t, 0.64, falls);
      const turn = rock * 0.4 + wobble + back * 1.5;
      const middle = MIDDLE * Math.cos(turn) + 0.32 * back;
      const place = MIDDLE * Math.sin(turn);
      flail(rig, t * 0.5, smooth(t, hit, 0.4) * (1 - drops * 0.6) + back * 0.4);
      const size = vanishing(t);
      pose(rig, 0, base + middle * size + pulse(t, falls, 0.84) * 0.25, place * size, {
        turn: [turn, 0, wobble],
        size,
      });
      // Stays on the face, wherever that goes.
      const up = 0.5;
      const front = -0.45;
      cream.visible = t > 0.1;
      if (t < hit) {
        cream.position.set(0, dish.position.y, z + 0.25);
        cream.rotation.set(0, 0, flies * 9);
        cream.scale.copy(dish.scale);
      } else {
        cream.position.set(
          0,
          rig.body.position.y + (Math.cos(turn) * (MIDDLE + up) - Math.sin(turn) * front) * size,
          rig.body.position.z + (Math.sin(turn) * (MIDDLE + up) + Math.cos(turn) * front) * size,
        );
        cream.rotation.set(turn, Math.PI, 0);
        cream.scale.setScalar(0.62 * size);
      }
      focus.set(0, base + 1.3, 0);
    };
  },
};

/** Ba dum tss. */
const drum: CrashAct = {
  name: 'drum',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, skin, sticks, cymbal } = prop('drum');
    const hits = [0.36, 0.48, 0.58];
    const last = 0.72;
    const beats = hits.map((at) =>
      once(at, () => {
        sparks(0, floor + 1.5, 0, { count: 10, speed: 7, color: 0xfff0c4 });
      }),
    );
    const tss = once(last, () => {
      sparks(-0.6, floor + 3.2, -2.6, { count: 24, speed: 10, color: 0xffd84d });
    });
    return (t) => {
      for (const beat of beats) beat(t);
      tss(t);
      const base = landing(t, floor);
      const size = shown(t, 0.02);
      object.position.set(0, floor, 0);
      object.scale.setScalar(size);
      const dent = Math.max(...hits.map((at) => pulse(t, at - 0.01, at + 0.05)));
      skin.position.y = -dent * 0.06;
      sticks.forEach((stick, i) => {
        const side = i === 0 ? -1 : 1;
        const mine = hits.filter((_, n) => n % 2 === i || n === 2);
        const down = Math.max(...mine.map((at) => pulse(t, at - 0.06, at + 0.06)));
        const ready = smooth(t, 0.14, 0.3) * (1 - smooth(t, 0.8, 0.9));
        stick.position.set(0.9, 2.4, side * 4.2);
        stick.rotation.x = side * (0.75 - down * 1.15);
        stick.scale.setScalar(Math.max(0.01, ready));
      });
      const ring = pulse(t, last - 0.005, 0.9);
      cymbal.position.set(-0.6, 0, -2.7);
      cymbal.rotation.x = Math.sin(t * 90) * 0.12 * ring;
      const on = smooth(t, 0.06, 0.24);
      const high =
        pulse(t, 0.06, 0.26) * 0.9 +
        pulse(t, hits[0], hits[1]) * 1.4 +
        pulse(t, hits[1], hits[2]) * 1.6;
      // Head first into the cymbal, and off.
      const toCymbal = steady(t, hits[2], last);
      const away = speedUp(t, last, 1);
      const arc = (toCymbal - toCymbal ** 2) * 6;
      flail(rig, t, smooth(t, hits[0] - 0.02, 0.42));
      pose(
        rig,
        -0.6 * toCymbal - away * 9,
        base + MIDDLE + 1.35 * on * size + high - dent * 0.2 + toCymbal * 1.0 + arc + away * 12,
        -2.0 * toCymbal + away * 9,
        {
          turn: [-toCymbal * 1.6 + away * 12, TO_CAMERA * on * (1 - toCymbal), 0],
          size: vanishing(t),
        },
      );
      const look = watching(t);
      focus.set(
        -away * 2 * look,
        base + 1.7 + (toCymbal * 0.6 + away * 3) * look,
        -0.6 * look * on,
      );
    };
  },
};

/** Delivered from the fifth floor. */
const piano: CrashAct = {
  name: 'piano',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, body, lid, notes } = prop('piano');
    const lands = 0.32;
    const crash = once(lands, () => {
      sparks(0, floor + 0.4, 0, { count: 28, speed: 10, color: DIRT });
      sparks(0.6, floor + 1.5, 0, { count: 14, speed: 9, color: 0xffffff });
    });
    return (t) => {
      crash(t);
      const base = landing(t, floor);
      const drop = (1 - speedUp(t, 0, lands)) * 14;
      const bounce = pulse(t, lands, 0.42) * 0.3;
      const squash = pulse(t, lands - 0.01, lands + 0.05) * 0.12;
      const size = leaving(t);
      object.position.set(0, floor + drop + bounce, 0);
      object.rotation.x = 0.12 * (1 - smooth(t, 0, lands)) + Math.sin(t * 40) * 0.05 * bounce;
      object.scale.set(size, size * (1 - squash), size);
      body.rotation.x = Math.sin(t * 34) * 0.03 * smooth(t, 0.5, 0.6);
      // Out through the top, in the middle of a song.
      const out = pop(t, 0.46, 0.56);
      lid.rotation.z = out * 1.9 + pulse(t, lands, 0.44) * 0.5;
      const sings = smooth(t, 0.54, 0.6);
      notes.forEach((note, i) => {
        const age = steady(t, 0.52 + i * 0.09, 0.8 + i * 0.05);
        note.visible = age > 0 && age < 1;
        note.position.set(0.4, 2.7 + age * 2.6, [-1.5, 1.5, -0.8][i] + Math.sin(age * 9) * 0.3);
        note.scale.setScalar(Math.max(0.01, pulse(age, -0.1, 1) * 1.2));
      });
      const flat = smooth(t, lands - 0.012, lands + 0.012);
      rig.head.rotation.x = 0.6 * pulse(t, 0.02, lands);
      if (flat > 0 && t < 0.46) {
        flail(rig, t * 0.4, 1);
        flatten(rig, 0, floor, 0, flat);
      } else if (t < 0.46) pose(rig, 0, base + MIDDLE, 0);
      else {
        rig.arms[0].joint.rotation.z = (-2 + Math.sin(t * 34) * 0.4) * sings;
        rig.arms[1].joint.rotation.z = (2 + Math.sin(t * 34) * 0.4) * sings;
        rig.head.rotation.x = -0.35 * sings;
        pose(rig, -0.3, floor + (0.9 + out * 1.75) * size, Math.sin(t * 34) * 0.12 * sings, {
          turn: [Math.sin(t * 34) * 0.1 * sings, TO_CAMERA, 0],
          size: 0.95 * size,
        });
      }
      // Hidden inside, on the way from the bottom to the top.
      rig.body.visible = t < 0.42 || t > 0.46;
      focus.set(0, base + 1.8, 0);
    };
  },
};

/** Do not disturb. */
const bed: CrashAct = {
  name: 'bed',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, frame, blanket, snores } = prop('bed');
    const flops = 0.34;
    const poof = once(flops, () => {
      sparks(0, floor + 1.3, 0.8, { count: 16, speed: 5, color: 0xffffff });
    });
    return (t) => {
      poof(t);
      const base = landing(t, floor);
      const size = leaving(t);
      const up = pop(t, 0.02, 0.2);
      const drifts = smooth(t, 0.56, 1);
      const breath = Math.sin(t * 22);
      const lift = drifts * 3.6 + Math.sin(t * 18) * 0.15 * drifts;
      const rock = Math.sin(t * 15) * 0.09 * drifts;
      object.position.set(-drifts * 2.5, floor + lift, 0);
      object.rotation.x = rock;
      object.scale.setScalar(size);
      frame.scale.set(1, Math.max(0.01, up), 1);
      const tucked = smooth(t, 0.36, 0.5);
      blanket.visible = up > 0.4;
      blanket.position.set(0, 1.1, -1.3 + tucked * 0.75);
      blanket.scale.set(1, 1 + breath * 0.1 * tucked, 0.35 + tucked * 0.65);
      snores.forEach((snore, i) => {
        const age = steady(t, 0.5 + i * 0.1, 0.78 + i * 0.09);
        snore.visible = age > 0 && age < 1;
        snore.position.set(0.3, 1.9 + age * 2.4, 1.2 - age * 1.4 + Math.sin(age * 8) * 0.25);
        snore.scale.setScalar(Math.max(0.01, pulse(age, -0.15, 1) * (0.5 + age * 0.8)));
      });
      // Falls over backwards, with the head on the pillow.
      const lies = smooth(t, 0.14, flops);
      const turn = lies * (Math.PI / 2);
      const stand = base + MIDDLE;
      const inBed = floor + (lift + 1.4 + breath * 0.02) * size;
      const place = 0.55;
      const flop = pulse(t, 0.12, flops) * 0.9;
      rig.arms[0].joint.rotation.z = -0.4 * lies;
      rig.arms[1].joint.rotation.z = 0.4 * lies;
      pose(
        rig,
        -drifts * 2.5,
        stand + (inBed - stand) * lies + flop - Math.sin(rock) * place,
        place * lies * size,
        { turn: [turn + rock, 0, 0], size },
      );
      const look = watching(t);
      focus.set(-drifts * look, base + 1.4 + lift * 0.7 * look, 0);
    };
  },
};

/** Don't forget to wash behind the ears. */
const bath: CrashAct = {
  name: 'bath',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, foam, bubbles } = prop('bath');
    const plunge = 0.32;
    const splash = once(plunge, () => {
      sparks(0, floor + 1.6, 0, { count: 26, speed: 9, color: 0xbfe9ff });
    });
    return (t) => {
      splash(t);
      const base = landing(t, floor);
      const scrubs = pulse(t, 0.38, 0.68);
      const rises = smooth(t, 0.64, 1);
      const away = speedUp(t, 0.68, 1);
      const sway = Math.sin(t * 20) * 0.12 * Math.max(scrubs, rises);
      const size = shown(t);
      const y = away * 9 + rises * 0.6;
      object.position.set(-away * 5, floor + y, 0);
      object.rotation.x = sway;
      object.scale.setScalar(size);
      const deep = pop(t, plunge - 0.02, 0.46);
      foam.position.y = -0.35 + deep * 0.35;
      foam.scale.set(1, 1 + scrubs * 0.12 * Math.sin(t * 50), 1);
      bubbles.forEach((bubble, i) => {
        // First out of the tub, and later below it, to carry it.
        const around = i * 2.4 + t * 5;
        const free = steady(t, 0.36 + i * 0.03, 0.62 + i * 0.02);
        const carry = smooth(t, 0.62, 0.7);
        bubble.visible = free > 0;
        const side = Math.sin(around) * 1.3;
        bubble.position.set(
          Math.cos(around) * 0.8,
          (1.6 + free * 2.4) * (1 - carry) + (-0.15 - (i % 3) * 0.3) * carry,
          side,
        );
        bubble.scale.setScalar(Math.max(0.01, smooth(free, 0, 0.3) * (1 + carry * 0.9)));
      });
      const inside = smooth(t, 0.12, plunge);
      const jump = pulse(t, 0.1, plunge) * 2.2;
      const wash = Math.sin(t * 75) * 0.4 * scrubs;
      rig.arms[0].joint.rotation.z = -2.7 * scrubs + wash;
      rig.arms[1].joint.rotation.z = 2.7 * scrubs + wash;
      const waves = smooth(t, 0.72, 0.78);
      if (waves > 0) rig.arms[1].joint.rotation.z = (2.4 + Math.sin(t * 70) * 0.4) * waves;
      const stand = base + MIDDLE;
      const sits = floor + y + 1.45 * size;
      pose(rig, -away * 5, stand + (sits - stand) * inside + jump, 0.4 * inside * size, {
        turn: [sway, TO_CAMERA * smooth(t, 0.06, 0.26), 0],
        // Not yet, while the tub is still growing.
        size: t < 0.5 ? 1 : size,
      });
      const look = watching(t);
      focus.set(-away * 2 * look, base + 1.5 + y * 0.4 * look, 0);
    };
  },
};

/** Somebody has been playing with this one. */
const puppet: CrashAct = {
  name: 'puppet',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { cross, strings, scissors } = prop('puppet');
    const cuts = 0.7;
    const snip = once(cuts, () => {
      sparks(0, floor + 3.2, 0, { count: 14, speed: 6, color: 0xffffff });
    });
    return (t) => {
      snip(t);
      const base = landing(t, floor);
      const down = smooth(t, 0, 0.24);
      const dances = pulse(t, 0.28, 0.72);
      const beat = Math.sin(t * 40);
      const falls = speedUp(t, cuts, 0.82);
      const leave = speedUp(t, 0.78, 0.96) * 14;
      const sway = Math.sin(t * 20) * 0.8 * dances;
      const top = floor + 5 + (1 - down) * 10 + leave + beat * 0.15 * dances;
      cross.position.set(0, top, sway);
      cross.rotation.x = beat * 0.3 * dances;
      const lifted = smooth(t, 0.22, 0.3) * 0.5;
      const hop = Math.abs(beat) * 0.5 * dances;
      const y = base + MIDDLE + (lifted + hop) * (1 - falls);
      const [left, right] = [2.0 + beat * 0.9, 2.0 - beat * 0.9];
      const held = smooth(t, 0.22, 0.3) * (1 - falls);
      // The camera looks at the front, so everything goes to the sides.
      rig.arms[0].joint.rotation.z = -left * held;
      rig.arms[1].joint.rotation.z = right * held;
      rig.legs[0].joint.rotation.x = Math.max(0, beat) * 1.4 * held;
      rig.legs[1].joint.rotation.x = Math.max(0, -beat) * 1.4 * held;
      rig.head.rotation.z = beat * 0.25 * held + falls * 0.6;
      const flat = falls * 0.85;
      const tall = 1 - flat * 0.8;
      pose(rig, 0, base + MIDDLE * tall + (y - base - MIDDLE), sway, {
        turn: [beat * 0.12 * dances, TO_CAMERA * smooth(t, 0.06, 0.24), 0],
        size: [1 + flat * 0.4, tall, 1 + flat * 0.4],
      });
      rig.body.scale.multiplyScalar(vanishing(t));
      const ends: readonly Triple[] = [
        [0, y + 0.85, sway],
        [0, y + 0.3 + Math.max(0, left - 1.4) * 0.45, sway + 0.75],
        [0, y + 0.3 + Math.max(0, right - 1.4) * 0.45, sway - 0.75],
      ];
      strings.forEach((string, i) => {
        const from: Triple = [0, top, sway + [0, 1.2, -1.2][i]];
        // Once they are cut, they hang from the wood.
        const [x, ey, ez] = ends[i];
        const cut = smooth(t, cuts, cuts + 0.05);
        const end: Triple = [x, ey + (top - 1.8 - ey) * cut, ez + (from[2] - ez) * cut];
        string.visible = down > 0.9;
        link(string, from, end);
      });
      const comes = smooth(t, 0.52, 0.66) * (1 - smooth(t, 0.76, 0.86));
      const shut = pulse(t, cuts - 0.05, cuts + 0.03);
      scissors.visible = comes > 0;
      scissors.position.set(0.1, floor + 3.4, 1.2 + (1 - comes) * 7);
      scissors.rotation.x = 0.1;
      scissors.scale.set(1, 1.5 - shut * 1.1, 1);
      focus.set(0, base + 1.8, 0);
    };
  },
};

/** Going nowhere, very fast. */
const hamster: CrashAct = {
  name: 'hamster',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, wheel } = prop('hamster');
    const trips = 0.6;
    const flies = 0.76;
    const oops = once(flies, () => {
      sparks(0, floor + 2, 0, { count: 20, speed: 9, color: 0xffd84d });
    });
    return (t) => {
      oops(t);
      const base = landing(t, floor);
      const size = shown(t, 0.02);
      const axle = 1.95;
      object.position.set(0, floor, 0);
      object.scale.setScalar(size);
      const fast = smooth(t, 0.24, trips);
      const turned = speedUp(t, 0.22, 1) * 42;
      wheel.position.set(0, axle + Math.sin(t * 150) * 0.03 * fast, 0);
      // The bottom goes back, towards +Z.
      wheel.rotation.x = -turned;
      const running = pulse(t, 0.2, trips + 0.04);
      const step = Math.sin(t * (60 + fast * 60)) * Math.min(1, running * 1.6);
      stride(rig, step);
      // Doesn't let go in time, and goes round with it.
      const round = speedUp(t, trips, flies) * TURN * 2;
      const away = speedUp(t, flies, 1) * (t > flies ? 1 : 0);
      if (t > trips) flail(rig, t, smooth(t, trips, trips + 0.04));
      const radius = 1.62 - MIDDLE;
      const inside = smooth(t, 0.08, 0.22);
      const y = floor + axle * size - Math.cos(round) * radius * size;
      const z = Math.sin(round) * radius * size;
      const stand = base + MIDDLE;
      const slip = pulse(t, 0.5, trips) * 0.35;
      pose(
        rig,
        -away * 6,
        stand + (y - stand) * inside + Math.abs(step) * 0.06 + away * 11,
        z * inside + slip - away * 17,
        {
          turn: [-round - away * 13 - 0.2 * running, 0, 0],
          size: (1 - inside * 0.12) * vanishing(t),
        },
      );
      const look = watching(t);
      focus.set(0, base + 1.8 + away * 3 * look, -away * 4 * look);
    };
  },
};

/** Collect all six! */
const boxed: CrashAct = {
  name: 'boxed',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, front } = prop('boxed');
    const shuts = 0.5;
    const shine = once(shuts, () => {
      sparks(0.8, floor + 2, 0, { count: 22, speed: 7, color: 0xffe14d });
    });
    return (t) => {
      shine(t);
      const base = landing(t, floor);
      const up = pop(t, 0.04, 0.24);
      const size = leaving(t);
      const shake = Math.sin(t * 110) * 0.12 * pulse(t, 0.56, 0.7);
      const away = speedUp(t, 0.72, 1);
      const hop = pulse(t, 0.7, 0.8) * 0.5;
      const [x, y] = [-away * 13, hop + away * 1.5];
      object.position.set(x, floor + y, shake);
      object.rotation.set(shake * 0.4, 0, away * 0.5);
      object.scale.set(size, size * Math.max(0.01, up), size);
      front.position.set(0, (1 - smooth(t, 0.34, shuts)) * 7, 0);
      front.visible = t > 0.34;
      // As stiff as plastic. Only the eyes still move.
      const stiff = smooth(t, 0.26, 0.4);
      rig.arms[0].joint.rotation.x = 1.35 * stiff;
      rig.arms[1].joint.rotation.x = -0.35 * stiff;
      rig.legs[0].joint.rotation.x = 0.35 * stiff;
      rig.legs[1].joint.rotation.x = -0.35 * stiff;
      rig.head.rotation.y = Math.sin(t * 50) * 0.5 * pulse(t, 0.52, 0.72);
      const inside = smooth(t, 0.06, 0.22);
      const small = 1 - 0.05 * inside;
      const middle = (MIDDLE + 0.15 * inside) * small;
      pose(rig, x * size - 0.05 * inside, base + middle * size + y, shake, {
        turn: [shake * 0.4, TO_CAMERA * smooth(t, 0.06, 0.26), 0],
        size: small * size,
      });
      const look = watching(t);
      focus.set(x * 0.25 * look, base + 1.6, 0);
    };
  },
};

/** It took the money, and it doesn't let go. */
const vending: CrashAct = {
  name: 'vending',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, glass } = prop('vending');
    const back = -2.2;
    const [stuck, kicks, drops] = [0.46, 0.6, 0.72];
    const kick = once(kicks, () => {
      sparks(back + 1.2, floor + 1.2, 0, { count: 16, speed: 8, color: 0xffffff });
    });
    const out = once(drops, () => {
      sparks(back + 1.3, floor + 0.6, 0.3, { count: 14, speed: 6, color: 0xffe14d });
    });
    return (t) => {
      kick(t);
      out(t);
      const base = landing(t, floor);
      const size = shown(t);
      const lean = pulse(t, kicks - 0.05, 0.7) * 0.2;
      const shake = Math.sin(t * 120) * 0.05 * pulse(t, kicks, drops);
      object.position.set(back, floor, shake);
      object.rotation.x = lean * Math.sin(t * 60) * 0.5;
      object.scale.setScalar(size);
      glass.visible = true;
      // In through the top, down between the snacks, and out at the bottom.
      const enters = smooth(t, 0.08, 0.28);
      const inside = 0.6;
      const slides = smooth(t, 0.36, stuck) * 0.55 + speedUp(t, kicks + 0.04, drops) * 0.45;
      const rolls = steady(t, drops, 0.92);
      const small = 1 - enters * 0.35;
      const high = floor + 3.0 - slides * 2.2;
      const stand = base + MIDDLE;
      const swing = Math.sin(t * 40) * 0.12 * pulse(t, stuck, kicks);
      const angry = pulse(t, stuck, 0.7);
      flail(rig, t, Math.max(angry * 0.35, pulse(t, 0.1, 0.34)));
      const ground0 = floor + MIDDLE * small * 0.55;
      const x = (back + 0.4) * enters + rolls * 1.9;
      const y = stand + (high - stand) * enters + pulse(t, 0.06, 0.32) * 2.2;
      pose(
        rig,
        x,
        y + (ground0 - y) * smooth(t, drops - 0.02, drops + 0.06),
        0.1 * inside + rolls * 0.4,
        {
          turn: [swing, TO_CAMERA * enters, 0],
          size: small * vanishing(t),
        },
      );
      // Rolls out head over heels, towards the camera.
      if (rolls > 0) {
        const roll = rolls * TURN;
        const cy = ground0;
        const s = small * vanishing(t);
        rig.body.rotation.set(0, TO_CAMERA, 0);
        rig.body.rotateX(-roll);
        rig.body.position.set(
          x - Math.sin(roll) * MIDDLE * s,
          cy - Math.cos(roll) * MIDDLE * s,
          0.1 * inside + rolls * 0.4,
        );
      }
      focus.set(back * 0.55 * smooth(t, 0.02, 0.3) * watching(t), base + 1.6, 0);
    };
  },
};

/** And another one, and another one. */
const nesting: CrashAct = {
  name: 'nesting',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { dolls } = prop('nesting');
    const shuts = 0.32;
    // When each of them opens.
    const opens = [0.44, 0.58, 0.72];
    const sizes = [1.75, 1.25, 0.8];
    const pops = opens.map((at, i) =>
      once(at, () => {
        sparks(0, floor + sizes[i] * 1.2, 0, { count: 12, speed: 7, color: 0xffd84d });
      }),
    );
    return (t) => {
      for (const open of pops) open(t);
      const base = landing(t, floor);
      dolls.forEach(({ bottom, top }, i) => {
        const size = sizes[i];
        const first = i === 0;
        const seen = first ? t > 0.02 : t > opens[i - 1] - 0.02;
        const gone = smooth(t, opens[i] + 0.03, opens[i] + 0.11);
        const wobble = Math.sin(t * 70) * 0.12 * pulse(t, opens[i] - 0.1, opens[i]);
        const off = speedUp(t, opens[i], opens[i] + 0.12);
        bottom.visible = seen && gone < 1;
        top.visible = seen && gone < 1;
        const come = first ? pop(t, 0.02, 0.2) : 1;
        const scale = size * Math.max(0.01, come * (1 - gone));
        bottom.position.set(0, floor, 0);
        bottom.rotation.x = wobble;
        bottom.scale.setScalar(scale);
        const drop = first ? (1 - speedUp(t, 0.1, shuts)) * 8 : 0;
        const side = i % 2 ? 1 : -1;
        top.position.set(
          0,
          floor + 1.1 * size + drop + off * 3,
          wobble * -1.1 * size + side * off * 2.5,
        );
        top.rotation.x = wobble + side * off * 3;
        top.scale.setScalar(size * Math.max(0.01, 1 - gone));
      });
      const tiny = smooth(t, shuts, shuts + 0.02) * 0.65;
      const last = opens[2];
      const hidden = t > shuts && t < last;
      // Very small, very angry, and gone.
      const hops = Math.abs(Math.sin((t - last) * 46)) * 0.5 * smooth(t, last, last + 0.03);
      const walk = smooth(t, 0.84, 1);
      const size = (1 - tiny) * vanishing(t);
      if (t > last) flail(rig, t, 0.7);
      else rig.head.rotation.y = Math.sin(t * 40) * 0.6 * pulse(t, 0.1, shuts);
      const lift = pulse(t, 0.04, 0.2) * 1.2 + 0.15 * smooth(t, 0.1, 0.2) * (t < shuts ? 1 : 0);
      pose(rig, -walk * 1.2, base + MIDDLE * size + lift + hops, 0, {
        turn: [0, TO_CAMERA * smooth(t, 0.04, 0.2), 0],
        size,
      });
      rig.body.visible = !hidden;
      focus.set(0, base + 1.5 - 0.4 * smooth(t, 0.5, 0.74) * watching(t), 0);
    };
  },
};

export const PARTY_ACTS: readonly CrashAct[] = [
  pie,
  drum,
  piano,
  bed,
  bath,
  puppet,
  hamster,
  boxed,
  vending,
  nesting,
];
