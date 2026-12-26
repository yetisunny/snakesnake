import { SQUARE } from './officeProps';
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
  vanishing,
  watching,
  type CrashAct,
} from './scenery';
import { ENTER, pop, pulse, smooth, speedUp } from './timing';

/** Turned this far, a rider looks into the camera. */
const TO_CAMERA = -Math.PI / 2;

/** Are you sure you want to delete this rider? */
const cursor: CrashAct = {
  name: 'cursor',
  seconds: 2.4,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { arrow, bin, lid } = prop('cursor');
    const far = -3.6;
    const [clicks, drops] = [0.3, 0.6];
    const click = once(clicks, () => {
      sparks(0.4, floor + 1.4, 0, { count: 12, speed: 6, color: 0xffffff });
    });
    const shut = once(0.8, () => {
      sparks(0, ground(0, far) + 2.2, far, { count: 14, speed: 6, color: 0xdfe6ff });
    });
    return (t) => {
      click(t);
      shut(t);
      const base = landing(t, floor);
      const low = ground(0, far);
      const size = shown(t, 0.1);
      bin.position.set(0, low, far);
      bin.scale.setScalar(size);
      const open = smooth(t, 0.36, 0.46) - speedUp(t, 0.72, 0.8);
      lid.position.set(0, low + 2.12 * size, far - 1.1 * size);
      lid.rotation.x = -open * 1.9;
      lid.scale.setScalar(size);
      // Lifts the rider over the edge, and lets go.
      const drag = smooth(t, 0.34, 0.56);
      const fall = speedUp(t, drops, 0.72);
      const x = 0;
      const z = far * drag;
      const y = base + MIDDLE + pulse(t, 0.32, 0.8) * 0.4 + drag * (low - floor + 3.0) - fall * 3.0;
      const press = pulse(t, clicks - 0.03, clicks + 0.05);
      const leave = smooth(t, drops, 0.8);
      const come = 1 - smooth(t, 0.02, clicks - 0.04);
      arrow.position.set(
        x + 0.8,
        y + 0.2 - press * 0.25 + come * 1.5 + leave * 2,
        z - 0.2 - come * 7 - leave * 7,
      );
      arrow.scale.setScalar((1 - press * 0.15) * leaving(t));
      flail(rig, t, smooth(t, 0.32, 0.4) * (1 - fall * 0.5));
      pose(rig, x, y, z, {
        turn: [Math.sin(t * 30) * 0.3 * pulse(t, 0.34, drops), 0, 0],
        size: Math.max(0.05, 1 - fall * 0.35 - smooth(t, 0.76, 0.84) * 0.6),
      });
      focus.set(0, base + 1.4, far * 0.55 * drag * watching(t));
    };
  },
};

/** Keeps everything nicely together. */
const stapler: CrashAct = {
  name: 'stapler',
  seconds: 2.3,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { base: bottom, arm, staple } = prop('stapler');
    const bites = [0.42, 0.58];
    const clunks = bites.map((at) =>
      once(at, () => {
        sparks(0, floor + 0.6, 0, { count: 16, speed: 8, color: 0xffffff });
      }),
    );
    return (t) => {
      for (const clunk of clunks) clunk(t);
      const base = landing(t, floor);
      const slide = (1 - smooth(t, 0, ENTER)) * 11 + speedUp(t, 0.7, 0.94) * 13;
      const size = 1 - smooth(t, 0.88, 0.96) * 0.98;
      bottom.position.set(0, floor, slide);
      bottom.scale.setScalar(size);
      const press = Math.max(
        speedUp(t, 0.36, bites[0]) - smooth(t, 0.44, 0.52),
        speedUp(t, 0.53, bites[1]) - smooth(t, 0.6, 0.7),
      );
      arm.position.set(0, floor + 0.85 * size, slide + 4.1 * size);
      arm.scale.setScalar(size);
      arm.rotation.x = 0.62 * (1 - press) - 0.02;
      staple.visible = t > bites[0];
      staple.position.y = floor + 0.02;
      staple.scale.setScalar(vanishing(t));
      const flat = smooth(t, bites[0] - 0.012, bites[0] + 0.012);
      const up = 0.28 * smooth(t, 0.1, ENTER) * (1 - smooth(t, 0.7, 0.78));
      flail(rig, t * 0.5, flat > 0 ? 1 - smooth(t, 0.8, 0.9) * 0.6 : smooth(t, 0.26, 0.34) * 0.6);
      if (flat > 0) flatten(rig, 0, floor + up, 0, flat);
      else pose(rig, 0, base + MIDDLE + up, 0);
      rig.body.scale.multiplyScalar(vanishing(t));
      focus.set(0, base + 1.2, 0.8 * smooth(t, 0.05, 0.3) * watching(t));
    };
  },
};

/** This rider was confidential. */
const shredder: CrashAct = {
  name: 'shredder',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, machine, strips } = prop('shredder');
    const top = 2.9;
    let untilBits = 0;
    return (t, dt) => {
      const base = landing(t, floor);
      const size = shown(t, 0.02);
      object.position.set(-0.2, floor, 0);
      object.scale.setScalar(size);
      const eats = smooth(t, 0.38, 0.74);
      const busy = pulse(t, 0.36, 0.78);
      machine.position.set(0, Math.sin(t * 130) * 0.05 * busy, Math.sin(t * 110) * 0.05 * busy);
      strips.forEach((strip, i) => {
        const out = smooth(t, 0.42 + (i % 4) * 0.03, 0.76);
        const loose = speedUp(t, 0.78, 0.92);
        strip.visible = out > 0;
        strip.position.y = 1.62 - loose * 0.4;
        strip.position.z = (i - 5) * 0.2 * (1 + loose * 0.5);
        strip.rotation.x = Math.sin(t * 26 + i * 1.7) * 0.16 * out;
        strip.scale.y = Math.max(0.01, out);
      });
      // Jumps up first, and then goes in with its feet first.
      const up = smooth(t, 0.08, 0.32);
      const part = Math.max(0.02, 1 - eats);
      const wave = 1 - smooth(t, 0.66, 0.74);
      rig.arms[0].joint.rotation.z = (-2.5 + Math.sin(t * 70) * 0.4) * up * wave;
      rig.arms[1].joint.rotation.z = (2.5 - Math.sin(t * 70) * 0.4) * up * wave;
      const stand = up < 1 ? base : floor;
      pose(
        rig,
        -0.2 * up,
        stand + top * up + MIDDLE * part + pulse(t, 0.08, 0.32) * 1.2,
        Math.sin(t * 110) * 0.05 * busy,
        { turn: [0, TO_CAMERA * up, 0], size: [1 - eats * 0.2, part, 1 - eats * 0.2] },
      );
      rig.body.visible = eats < 1;
      focus.set(0, base + 1.7, 0);
      untilBits -= dt;
      if (busy < 0.2 || untilBits > 0) return;
      untilBits = 0.06;
      sparks(0, floor + 1.4, (Math.random() - 0.5) * 2, { count: 3, speed: 5, color: 0xffffff });
    };
  },
};

/** Opposites attract. */
const magnet: CrashAct = {
  name: 'magnet',
  seconds: 2.3,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object } = prop('magnet');
    const sticks = 0.5;
    const clang = once(sticks, () => {
      sparks(0, floor + 4.0, 0, { count: 22, speed: 9, color: 0xffe14d });
    });
    return (t) => {
      clang(t);
      const base = landing(t, floor);
      const away = speedUp(t, 0.7, 1) * 14;
      const swing = Math.sin(t * 13) * 0.9 * smooth(t, 0.1, 0.3);
      const hang = floor + 4.1 + (1 - smooth(t, 0, ENTER)) * 11 + away;
      object.position.set(0, hang, swing);
      object.rotation.x = -swing * 0.12;
      object.scale.setScalar(vanishing(t));
      // Holds on to the ground for a while, and gets longer and longer.
      const pull = smooth(t, 0.26, 0.44);
      const fly = speedUp(t, 0.42, sticks);
      const stretch = pull * 0.5 * (1 - smooth(t, 0.46, 0.54));
      const shake = Math.sin(t * 140) * 0.06 * pull * (1 - fly);
      const stand = base + MIDDLE * (1 + stretch);
      const stuck = hang - 0.45;
      rig.arms[0].joint.rotation.z = -2.8 * pull;
      rig.arms[1].joint.rotation.z = 2.8 * pull;
      const kick = Math.sin(t * 60) * fly;
      rig.legs[0].joint.rotation.x = kick * 0.7;
      rig.legs[1].joint.rotation.x = -kick * 0.7;
      pose(rig, 0, stand + (stuck - stand) * fly, swing * fly + shake, {
        turn: [-swing * 0.12 * fly, TO_CAMERA * smooth(t, 0.1, 0.3), fly * 1.45],
        size: [1 - stretch * 0.4, 1 + stretch, 1 - stretch * 0.4],
      });
      rig.body.scale.multiplyScalar(vanishing(t));
      focus.set(0, base + 1.8 + smooth(t, 0.2, 0.5) * watching(t) * 1.1, 0);
    };
  },
};

/** No legroom, no snacks. */
const paperplane: CrashAct = {
  name: 'paperplane',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, wings, sheet } = prop('paperplane');
    const folds = 0.36;
    const flap = once(folds, () => {
      sparks(0, floor + 1, 0, { count: 14, speed: 6, color: 0xffffff });
    });
    return (t) => {
      flap(t);
      const base = landing(t, floor);
      const folded = smooth(t, folds - 0.05, folds + 0.03);
      sheet.visible = folded < 1;
      wings.visible = folded > 0;
      sheet.scale.set(1 - folded * 0.8, 1, 1);
      wings.scale.setScalar(Math.max(0.01, pop(t, folds - 0.02, folds + 0.08)));
      // One loop, and off it goes.
      const loop = smooth(t, 0.46, 0.76);
      const angle = loop * TURN;
      const away = speedUp(t, 0.7, 1);
      const lift = smooth(t, 0.38, 0.5) * 0.9;
      // Slides in under the feet.
      const y = floor + 0.15;
      const slide = (1 - smooth(t, 0, 0.2)) * 9;
      const fly: [number, number, number] = [
        -away * 5,
        y + lift + (1 - Math.cos(angle)) * 1.7 + away * 5,
        -Math.sin(angle) * 1.9 - away * 15,
      ];
      const seatZ = fly[2];
      fly[2] += slide;
      const size = vanishing(t);
      object.position.set(...fly);
      object.rotation.set(angle + away * 0.3, away * 0.4, 0);
      object.scale.setScalar(size);
      const sits = smooth(t, 0.22, 0.34);
      for (const { joint } of rig.legs) joint.rotation.x = 1.5 * sits;
      for (const { joint } of rig.arms) joint.rotation.x = 2.7 * sits * smooth(t, 0.4, 0.5);
      // Sits on top of it, also upside down.
      const seat = 0.75;
      const stand = base + MIDDLE;
      const [sy, sz] = [
        fly[1] + Math.cos(object.rotation.x) * seat * size,
        seatZ + Math.sin(object.rotation.x) * seat * size,
      ];
      const on = sits;
      pose(rig, fly[0], stand + (sy - stand) * on, sz * on, {
        turn: [object.rotation.x * on, away * 0.4, 0],
        size,
      });
      const look = watching(t);
      focus.set(fly[0] * 0.3 * look, base + 1.5 + loop * 0.8 * look, seatZ * 0.3 * look);
    };
  },
};

/** At last, a bright idea. */
const lightbulb: CrashAct = {
  name: 'lightbulb',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, light, glass, screw } = prop('lightbulb');
    const bursts = 0.72;
    const bang = once(bursts, () => {
      sparks(0, floor + 1.9, 0, { count: 26, speed: 11, color: 0xffe14d });
      sparks(0, floor + 1.9, 0, { count: 14, speed: 8, color: 0xffffff });
    });
    return (t) => {
      bang(t);
      const base = landing(t, floor);
      const down = smooth(t, 0, ENTER);
      const turns = smooth(t, 0.26, 0.42);
      object.position.y = floor + (1 - down) * 11 + (1 - turns) * 0.35 * down;
      object.rotation.y = turns * TURN * 1.5;
      object.scale.setScalar(leaving(t));
      // Doubts it twice, and then it knows for sure.
      const on = (pulse(t, 0.43, 0.47) > 0.4 ? 0.6 : 0) + (pulse(t, 0.49, 0.53) > 0.3 ? 0.8 : 0);
      const lit = t > 0.56 ? 1 : on;
      glass.visible = t < bursts;
      light.visible = lit > 0 && t < bursts;
      // Behind whoever is inside.
      light.scale.set(0.05, 0.97, 0.97);
      light.position.x = 0;
      light.rotation.y = -object.rotation.y;
      screw.visible = true;
      const swell = 1 + speedUp(t, 0.56, bursts) * 0.22 + Math.sin(t * 150) * 0.015 * lit;
      glass.scale.setScalar(swell);
      const inside = down > 0.99 ? 1 : 0;
      const shock = t > 0.56 && t < bursts ? 1 : 0;
      flail(rig, t, Math.max(shock, on * 0.6) * 0.9);
      if (shock === 0 && inside && t < 0.56) rig.arms[1].joint.rotation.z = 2.8 * (on > 0 ? 1 : 0);
      const thrown = speedUp(t, bursts, 1);
      const lift = 0.75 * smooth(t, 0.24, 0.4);
      pose(rig, 0.25 * lift - thrown * 8, base + MIDDLE + lift + thrown * 15, thrown * 3, {
        turn: [thrown * 13, TO_CAMERA * smooth(t, 0.05, 0.25), thrown * 5],
        size: vanishing(t),
      });
      focus.set(-thrown * 2 * watching(t), base + 1.7 + thrown * 3 * watching(t), 0);
    };
  },
};

/** A long one would have been better. */
const blocks: CrashAct = {
  name: 'blocks',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, pieces, flash } = prop('blocks');
    const lands = [0.22, 0.34, 0.46, 0.6];
    const clears = 0.72;
    const thuds = lands.map((at, i) =>
      once(at, () => {
        sparks(0, floor + 0.3 + i * 0.5, [1.8, -1.8, -1.8, 0][i], {
          count: 9,
          speed: 6,
          color: DIRT,
        });
      }),
    );
    const cheer = once(clears + 0.06, () => {
      for (const color of [0xffc928, 0x3f8cff, 0x58d63c]) {
        sparks(0, floor + 1.4, 0, { count: 12, speed: 10, color });
      }
    });
    return (t) => {
      for (const thud of thuds) thud(t);
      cheer(t);
      const base = landing(t, floor);
      object.position.set(0, floor, 0);
      const gone = t > clears + 0.05;
      pieces.forEach((piece, i) => {
        // In steps, like it should be.
        const height = (1 - speedUp(t, lands[i] - 0.2, lands[i])) * 9;
        piece.visible = t > lands[i] - 0.2 && !gone;
        piece.position.y = Math.ceil(height / SQUARE) * SQUARE;
      });
      const lit = smooth(t, clears - 0.03, clears + 0.03);
      const narrow = 1 - smooth(t, clears + 0.04, 0.84);
      flash.visible = lit > 0 && narrow > 0;
      flash.scale.set(1, 1, Math.max(0.01, narrow));
      // The last one lands on top, and there isn't quite enough room.
      const squeeze = smooth(t, lands[3] - 0.01, lands[3] + 0.02) * 0.12;
      const [left, right] = [smooth(t, 0.2, 0.24), smooth(t, 0.32, 0.36)];
      rig.arms[0].joint.rotation.z = -2.6 * right * (1 - squeeze * 6);
      rig.arms[1].joint.rotation.z = 2.6 * left * (1 - squeeze * 6);
      rig.head.rotation.x = 0.6 * pulse(t, 0.48, lands[3]);
      const tall = 1 - squeeze;
      pose(rig, 0, base + MIDDLE * tall, 0, {
        turn: [0, TO_CAMERA * smooth(t, 0.08, 0.24), 0],
        size: [1, tall, 1],
      });
      rig.body.visible = t < clears + 0.03;
      focus.set(0, base + 1.4, 0);
    };
  },
};

/** Not enough stamps. */
const mail: CrashAct = {
  name: 'mail',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, back, front, flap, wings } = prop('mail');
    const closes = 0.5;
    const seal = once(closes, () => {
      sparks(0.6, floor + 2, 0, { count: 14, speed: 6, color: 0xe8344e });
    });
    return (t) => {
      seal(t);
      const base = landing(t, floor);
      const up = pop(t, 0.12, 0.34);
      const takesOff = smooth(t, 0.6, 0.72);
      const away = speedUp(t, 0.68, 1);
      const beat = Math.sin(t * 90);
      const size = vanishing(t);
      const [x, y, z] = [-away * 9, takesOff * 0.8 + beat * 0.12 * takesOff + away * 7, away * -9];
      object.position.set(x, floor + y, z);
      object.rotation.set(beat * 0.05 * takesOff, 0, 0);
      object.scale.setScalar(size);
      back.scale.y = Math.max(0.01, up);
      front.scale.y = Math.max(0.01, up);
      flap.visible = up > 0.5;
      flap.position.set(-0.55, 2.4 * up, 0);
      flap.rotation.z = 1.5 * (1 - speedUp(t, 0.4, closes));
      wings.forEach((wing, i) => {
        const side = i === 0 ? -1 : 1;
        const out = pop(t, 0.54, 0.64);
        wing.position.set(0, 1.5, side * 1.75);
        wing.scale.setScalar(Math.max(0.01, out));
        wing.rotation.x = side * (beat * 0.6 - 0.3);
      });
      // Looks around once more, and is pushed down by the flap.
      const down = smooth(t, 0.4, closes);
      const tall = 1 - down * 0.35;
      rig.head.rotation.y = Math.sin(t * 34) * 0.7 * pulse(t, 0.2, 0.44);
      pose(rig, x, base + MIDDLE * tall + (t > 0.2 ? y : 0), z, {
        turn: [0, TO_CAMERA * smooth(t, 0.04, 0.2), 0],
        size: [0.8, tall, 0.9],
      });
      rig.body.visible = t < closes + 0.03;
      const look = watching(t);
      focus.set(x * 0.3 * look, base + 1.4 + y * 0.3 * look, z * 0.3 * look);
    };
  },
};

/** Everyone say cheese! */
const camera: CrashAct = {
  name: 'camera',
  seconds: 2.3,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { camera: box, flash, photo } = prop('camera');
    const far = -4.2;
    const snaps = 0.46;
    const click = once(snaps, () => {
      sparks(0, ground(0, far) + 3.4, far, { count: 20, speed: 10, color: 0xffffff });
    });
    return (t) => {
      click(t);
      const base = landing(t, floor);
      const low = ground(0, far);
      box.position.set(0, low, far);
      box.rotation.y = TO_CAMERA;
      box.scale.setScalar(Math.max(0.01, pop(t, 0, 0.18) * (1 - smooth(t, 0.64, 0.76))));
      const bright = pulse(t, snaps - 0.01, snaps + 0.1);
      flash.visible = bright > 0;
      flash.position.set(0, low + 3.4, far + 0.6);
      flash.scale.setScalar(Math.max(0.01, bright * 1.7));
      // From now on, only a picture.
      const taken = smooth(t, snaps, snaps + 0.07);
      const fall = speedUp(t, 0.72, 0.86);
      photo.visible = taken > 0;
      photo.position.set(-0.1, floor + 0.05, 0);
      photo.rotation.set(0, 0, fall * 1.52);
      photo.scale.setScalar(Math.max(0.01, pop(t, snaps, snaps + 0.12) * leaving(t)));
      const cheese = smooth(t, 0.2, 0.34);
      rig.arms[0].joint.rotation.z = -2.4 * cheese;
      rig.arms[1].joint.rotation.z = 2.4 * cheese;
      rig.legs[0].joint.rotation.x = -0.5 * cheese;
      if (taken === 0) {
        pose(rig, 0, base + MIDDLE, 0);
        rig.body.rotation.y = Math.sin(t * 40) * 0.15 * (1 - cheese);
      } else {
        // As thin as paper, in front of the picture, and falling over with it.
        const tilt = fall * 1.52;
        const up = 0.4 * taken;
        rig.body.scale.set(1, 1, 1 - taken * 0.94);
        rig.body.rotation.set(0, TO_CAMERA, 0);
        rig.body.rotateX(tilt);
        rig.body.position.set(-Math.sin(tilt) * up, floor + 0.05 + Math.cos(tilt) * up, 0);
      }
      rig.body.scale.multiplyScalar(leaving(t));
      focus.set(0, base + 1.4, far * 0.35 * smooth(t, 0.04, 0.3) * (1 - smooth(t, 0.5, 0.7)));
    };
  },
};

/** You are fired. Please leave the building at once. */
const chair: CrashAct = {
  name: 'chair',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object, feet, seat } = prop('chair');
    let untilSmoke = 0;
    return (t, dt) => {
      const base = landing(t, floor);
      const near = smooth(t, 0, 0.24);
      const spin = smooth(t, 0.34, 0.74) * TURN * 5;
      const rolls = smooth(t, 0.36, 0.7);
      const away = speedUp(t, 0.68, 1);
      const x = -Math.sin(rolls * TURN) * 1.3 - away * 6;
      const z = 7 * (1 - near) + (1 - Math.cos(rolls * TURN)) * 0.9 - away * 5;
      const y = ground(x, z) + away * 13;
      const size = vanishing(t);
      object.position.set(x, y, z);
      object.scale.setScalar(size);
      feet.rotation.y = spin * 0.3;
      seat.rotation.y = spin;
      // Scooped up from behind.
      const sits = smooth(t, 0.18, 0.28);
      for (const { joint, middle } of rig.legs) {
        joint.rotation.x = 1.5 * sits;
        middle.rotation.x = -1.4 * sits * (1 - smooth(t, 0.4, 0.55));
      }
      const wild = smooth(t, 0.4, 0.55);
      rig.arms[0].joint.rotation.z = (-1.7 + Math.sin(t * 50) * 0.5) * wild;
      rig.arms[1].joint.rotation.z = (1.7 - Math.sin(t * 50) * 0.5) * wild;
      const stand = base + MIDDLE;
      const seated = y + 1.95 * size;
      pose(rig, x * sits, stand + (seated - stand) * sits, z * sits, {
        turn: [0, spin, 0],
        size,
      });
      const look = watching(t);
      focus.set(x * 0.35 * look, base + 1.5 + away * 3 * look, z * 0.3 * sits * look);
      untilSmoke -= dt;
      if (away <= 0 || t > 0.92 || untilSmoke > 0) return;
      untilSmoke = 0.04;
      sparks(x, y, z, { count: 5, speed: 6, color: 0xffa040 });
    };
  },
};

export const OFFICE_ACTS: readonly CrashAct[] = [
  cursor,
  stapler,
  shredder,
  magnet,
  paperplane,
  lightbulb,
  blocks,
  mail,
  camera,
  chair,
];
