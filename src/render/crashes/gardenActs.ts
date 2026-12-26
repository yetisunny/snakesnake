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
import { ENTER, pop, pulse, smooth, speedUp, steady } from './timing';

/** Turned this far, a rider looks into the camera. */
const TO_CAMERA = -Math.PI / 2;

/** Not a vegetarian. */
const flytrap: CrashAct = {
  name: 'flytrap',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, stem, jaws } = prop('flytrap');
    const shuts = 0.42;
    const snap = once(shuts, () => {
      sparks(0, floor + 2.2, 0, { count: 18, speed: 8, color: 0x58d63c });
    });
    const burp = once(0.78, () => {
      sparks(0, floor + 3, 0, { count: 12, speed: 6, color: 0xff8fc0 });
    });
    return (t) => {
      snap(t);
      burp(t);
      const base = landing(t, floor);
      const up = smooth(t, 0.06, 0.26);
      const chew = Math.sin(t * 60) * pulse(t, 0.46, 0.74);
      const lean = Math.sin(t * 14) * 0.12 * up;
      const rise = up * 1.1 + smooth(t, shuts, 0.54) * 0.7;
      const size = shown(t, 0.02);
      object.position.set(0, floor, 0);
      object.rotation.x = lean;
      object.scale.setScalar(size);
      stem.scale.y = Math.max(0.05, rise);
      // Flat like a plate, then shut, and a small burp.
      const shut = speedUp(t, 0.35, shuts) * (1 - pulse(t, 0.76, 0.86) * 0.35);
      jaws.forEach((jaw, i) => {
        const side = i === 0 ? -1 : 1;
        jaw.position.y = rise + 0.1;
        jaw.rotation.x = -side * (0.1 + shut * 1.42 + chew * 0.08);
      });
      const inside = smooth(t, 0.36, shuts + 0.02);
      const look = pulse(t, 0.24, 0.38);
      rig.head.rotation.x = -0.5 * look;
      flail(rig, t, inside);
      const small = 1 - inside * 0.3;
      pose(rig, 0, base + MIDDLE * small + (rise + 0.35) * Math.max(up, inside), 0, {
        turn: [lean + chew * 0.4 * inside, TO_CAMERA * smooth(t, 0.06, 0.24), 0],
        size: small,
      });
      rig.body.visible = t < 0.6;
      focus.set(0, base + 1.6, 0);
    };
  },
};

/** Needs a lot of water, and love. */
const flower: CrashAct = {
  name: 'flower',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, pot, stalk, leaves, petals, can } = prop('flower');
    const blooms = 0.68;
    const bloom = once(blooms, () => {
      sparks(0, floor + 3.6, 0, { count: 24, speed: 8, color: 0xff8fc0 });
    });
    let untilDrops = 0;
    return (t, dt) => {
      bloom(t);
      const base = landing(t, floor);
      object.position.set(0, floor, 0);
      object.scale.setScalar(leaving(t));
      pot.scale.setScalar(Math.max(0.01, pop(t, 0.04, 0.22)));
      // Planted up to the neck.
      const planted = smooth(t, 0.2, 0.34);
      const grows = smooth(t, 0.46, blooms);
      const sway = Math.sin(t * 22) * 0.12 * grows;
      const high = 1.2 + grows * 1.9;
      stalk.visible = grows > 0;
      stalk.position.y = 1.2;
      stalk.rotation.x = sway * 0.6;
      stalk.scale.y = Math.max(0.01, grows * 1.9);
      leaves.visible = grows > 0.3;
      leaves.position.set(0, 1.2 + grows * 0.8, sway * 0.4);
      leaves.scale.setScalar(Math.max(0.01, smooth(t, 0.54, 0.66)));
      const open = pop(t, blooms - 0.04, blooms + 0.08);
      petals.visible = open > 0.02;
      petals.position.set(0, high + 0.55, sway * 1.4);
      petals.rotation.x = sway + t * 1.5;
      petals.scale.setScalar(Math.max(0.01, open));
      const pours = pulse(t, 0.3, 0.62);
      can.position.set(
        0,
        3.4 + pours * 0.8 + (1 - smooth(t, 0.08, 0.3)) * 5,
        -2.8 - speedUp(t, 0.6, 0.8) * 8,
      );
      can.rotation.x = Math.min(1, pours * 1.5) * 0.6;
      can.visible = t < 0.82;
      const small = 1 - planted * 0.45;
      const wave = smooth(t, blooms, blooms + 0.08);
      rig.arms[0].joint.rotation.z = (-2 + Math.sin(t * 60) * 0.5) * wave;
      rig.arms[1].joint.rotation.z = (2 - Math.sin(t * 60) * 0.5) * wave;
      const stand = base + MIDDLE + pulse(t, 0.08, 0.32) * 2.2;
      const buried = floor + high + 0.02 + 0.55 * grows;
      const size = leaving(t);
      pose(rig, 0, stand + ((buried - floor) * size + floor - stand) * planted, sway * 1.4 * size, {
        turn: [sway, TO_CAMERA * smooth(t, 0.04, 0.2), 0],
        size: small * size,
      });
      focus.set(0, base + 1.7 + grows * 0.5 * watching(t), 0);
      untilDrops -= dt;
      if (pours < 0.6 || untilDrops > 0) return;
      untilDrops = 0.05;
      sparks(0, floor + 2.8, -0.5, { count: 3, speed: 3, color: 0x5cc8ff });
    };
  },
};

/** Such a fun guy. */
const mushroom: CrashAct = {
  name: 'mushroom',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, stem, hat, face } = prop('mushroom');
    const lands = [0.4, 0.56, 0.74];
    const puffs = lands.map((at) =>
      once(at, () => {
        sparks(0, floor + 2.8, 0, { count: 14, speed: 7, color: 0xffb0c0 });
      }),
    );
    return (t) => {
      for (const puff of puffs) puff(t);
      const base = landing(t, floor);
      const up = pop(t, 0.08, 0.28);
      const squash =
        Math.max(...lands.map((at) => pulse(t, at - 0.025, at + 0.05))) * 0.3 -
        Math.max(...lands.map((at) => pulse(t, at + 0.05, at + 0.11))) * 0.08;
      object.position.set(0, floor, 0);
      object.scale.setScalar(leaving(t));
      const high = Math.max(0.05, up * 1.9 * (1 - squash));
      stem.scale.set(1 + squash * 0.5, high, 1 + squash * 0.5);
      hat.position.y = high + 0.2;
      hat.scale.set(1 + squash * 0.5, 1 - squash * 0.7, 1 + squash * 0.5);
      hat.scale.multiplyScalar(Math.max(0.01, smooth(t, 0.04, 0.2)));
      face.position.set(0, high * 0.6, 0);
      face.scale.setScalar(Math.max(0.01, up));
      const top = up * 1.9 * (1 - squash) + 1.05 * smooth(t, 0.04, 0.2) * (1 - squash);
      const hops =
        pulse(t, 0.24, lands[0]) * 1.1 +
        pulse(t, lands[0], lands[1]) * 2.2 +
        pulse(t, lands[1], lands[2]) * 3.4;
      const away = speedUp(t, lands[2], 1);
      const wild = smooth(t, 0.26, 0.36);
      flail(rig, t * 0.8, wild);
      const flip = smooth(t, lands[1], lands[2]) * TURN;
      pose(rig, -away * 9, base + MIDDLE + top + hops + away * 14, 0, {
        turn: [away * -6, TO_CAMERA * smooth(t, 0.08, 0.28), 0],
        size: vanishing(t),
      });
      // A somersault, seen from the side.
      rig.body.rotation.x += flip;
      const [y, z] = [Math.cos(flip) - 1, Math.sin(flip)];
      rig.body.position.y -= y * MIDDLE * rig.body.scale.y;
      rig.body.position.z -= z * MIDDLE * rig.body.scale.y;
      const look = watching(t);
      focus.set(-away * 2 * look, base + 1.6 + (up * 1.2 + hops * 0.3 + away * 4) * look, 0);
    };
  },
};

/** Run! Or just walk. There really is no hurry. */
const snail: CrashAct = {
  name: 'snail',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object, body, shell } = prop('snail');
    const hit = 0.46;
    const squish = once(hit, () => {
      sparks(0, floor + 0.3, 0, { count: 16, speed: 5, color: 0xc8f06a });
    });
    return (t) => {
      squish(t);
      const base = landing(t, floor);
      const z = t * 12 - 7.6;
      const crawl = Math.sin(t * 50);
      object.position.set(0, ground(0, z) + pulse(z, -1.6, 1.6) * 0.12, z);
      object.rotation.y = -Math.PI / 2;
      object.scale.setScalar(Math.max(0.01, pop(t, 0, 0.12) * leaving(t)));
      body.scale.set(1 + crawl * 0.07, 1 - crawl * 0.05, 1);
      shell.rotation.z = crawl * 0.06;
      const panic = smooth(t, 0.12, 0.2);
      const flat = smooth(t, hit - 0.03, hit + 0.03);
      flail(rig, t, flat > 0 ? 0.4 + 0.3 * smooth(t, 0.86, 0.9) : panic);
      if (flat > 0) {
        flatten(rig, 0, floor, 0, flat);
        rig.body.scale.multiplyScalar(vanishing(t));
      } else {
        pose(rig, 0, base + MIDDLE + Math.abs(Math.sin(t * 90)) * 0.15 * panic, 0);
      }
      focus.set(0, base + 1.2, -1.6 * pulse(t, 0, 0.7));
    };
  },
};

/** This is how they found out about gravity. */
const apple: CrashAct = {
  name: 'apple',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, fruit, worm } = prop('apple');
    const [bonks, lands] = [0.3, 0.46];
    const bonk = once(bonks, () => {
      sparks(0, floor + 1.9, 0, { count: 16, speed: 8, color: 0xffe14d });
    });
    const thud = once(lands, () => {
      sparks(0, floor, 0, { count: 18, speed: 8, color: DIRT });
    });
    return (t) => {
      bonk(t);
      thud(t);
      const base = landing(t, floor);
      const fall = (1 - speedUp(t, 0, bonks)) * 12;
      const head = 1.75;
      const after = pulse(t, bonks, lands) * 1.5 + head * (1 - smooth(t, bonks, lands));
      const wobble = Math.sin((t - lands) * 60) * 0.14 * pulse(t, lands, 0.64);
      object.position.y = floor + (t < bonks ? fall + head : after);
      object.scale.setScalar(leaving(t));
      const squash = pulse(t, lands - 0.01, lands + 0.06) * 0.14;
      fruit.rotation.x = wobble;
      fruit.scale.set(1 + squash, 1 - squash, 1 + squash);
      // Who is making all this noise?
      const out = pop(t, 0.58, 0.68) * (1 - smooth(t, 0.84, 0.9));
      const looks = Math.sin(t * 36) * pulse(t, 0.64, 0.84);
      worm.position.set(0.7 + out * 1.25, 1.6 + out * 0.1, looks * 0.2);
      worm.rotation.set(0, looks * 0.5, 0.15 * out);
      const dizzy = pulse(t, bonks, lands);
      const flat = smooth(t, lands - 0.04, lands);
      rig.head.rotation.x = -0.6 * pulse(t, 0.06, bonks);
      if (flat > 0) {
        flail(rig, t * 0.6, 1);
        flatten(rig, 0, floor, 0, flat);
        rig.body.scale.x *= 1.25;
        rig.body.scale.z *= 1.25;
        rig.body.scale.multiplyScalar(leaving(t));
      } else {
        const short = smooth(t, bonks - 0.01, bonks + 0.03) * 0.35;
        pose(rig, 0, base + MIDDLE * (1 - short), Math.sin(t * 60) * 0.12 * dizzy, {
          turn: [0, 0, Math.sin(t * 60) * 0.2 * dizzy],
          size: [1 + short * 0.6, 1 - short, 1 + short * 0.6],
        });
      }
      focus.set(0, base + 1.5, 0);
    };
  },
};

/** Cowabunga! */
const surf: CrashAct = {
  name: 'surf',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { wave, board } = prop('surf');
    const catches = 0.36;
    let untilSpray = 0;
    return (t, dt) => {
      const base = landing(t, floor);
      const away = speedUp(t, 0.66, 1);
      const roll = Math.sin(t * 13) * 1.0 * pulse(t, catches, 0.84);
      const z = 10 * (1 - smooth(t, 0, 0.42)) - away * 15;
      const size = Math.max(0.01, smooth(t, 0, 0.14) * leaving(t));
      const low = ground(0, Math.max(-7, Math.min(8, z)));
      wave.position.set(0, low - 0.2, z + 0.9);
      wave.rotation.x = Math.sin(t * 40) * 0.05;
      wave.scale.set(size, size * (1 + Math.sin(t * 30) * 0.08), size);
      // Picked up by the wave, onto the board that came with it.
      const on = smooth(t, 0.26, catches + 0.04);
      const top = low + 2.6 * size + Math.sin(t * 26) * 0.2;
      const tilt = -0.2 + Math.sin(t * 26) * 0.12;
      board.position.set(roll, top, z - 0.5);
      board.rotation.set(tilt, roll * -0.35, roll * -0.25);
      board.scale.setScalar(size);
      const bend = 0.55 * on;
      for (const [i, { joint, middle }] of rig.legs.entries()) {
        joint.rotation.set(bend, 0, (i === 0 ? -0.45 : 0.45) * on);
        middle.rotation.x = -bend * 1.6;
      }
      rig.arms[0].joint.rotation.z = (-1.6 + roll * 0.5) * on;
      rig.arms[1].joint.rotation.z = (1.6 + roll * 0.5) * on;
      const stand = base + MIDDLE;
      pose(rig, roll * on, stand + (top + 0.85 - stand) * on, (z - 0.5) * on, {
        turn: [tilt * on * 0.5, (Math.PI / 2 + roll * -0.35) * on * -1, roll * -0.2 * on],
        size: leaving(t),
      });
      const look = watching(t);
      focus.set(0, base + 1.2 + on * 1.4 * look, z * 0.25 * on * look);
      untilSpray -= dt;
      if (t < 0.2 || t > 0.86 || untilSpray > 0) return;
      untilSpray = 0.07;
      sparks((Math.random() - 0.5) * 4, low + 2.3, z, { count: 4, speed: 6, color: 0xdff4ff });
    };
  },
};

/** Free hugs. */
const cactus: CrashAct = {
  name: 'cactus',
  seconds: 2.3,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object } = prop('cactus');
    const pricks = [0.24, 0.52];
    const ouches = pricks.map((at) =>
      once(at, () => {
        sparks(0, floor + 2.9, 0, { count: 16, speed: 8, color: 0xfff0c4 });
      }),
    );
    return (t) => {
      for (const ouch of ouches) ouch(t);
      const base = landing(t, floor);
      const up = pop(t, 0.12, pricks[0] + 0.04);
      const smug = Math.sin(t * 40) * 0.05 * smooth(t, 0.3, 0.4);
      const squash = pulse(t, pricks[1] - 0.02, pricks[1] + 0.05) * 0.16;
      const size = shown(t, 0.1);
      object.position.y = floor;
      object.rotation.x = smug;
      object.scale.set(size * (1 + squash * 0.6), size * (1 - squash), size * (1 + squash * 0.6));
      const top = 2.75;
      const lifted = smooth(t, 0.12, pricks[0]);
      const jump = pulse(t, pricks[0], pricks[1]) * 3.6;
      const away = speedUp(t, pricks[1] + 0.02, 1);
      const rigid = smooth(t, pricks[0] - 0.02, pricks[0] + 0.03);
      flail(rig, t * 1.2, rigid);
      // Stars and stripes, holding what hurts.
      const spin = smooth(t, pricks[0], pricks[1]) * TURN;
      pose(rig, -away * 8, base + MIDDLE + top * lifted * Math.min(1, up) + jump + away * 15, 0, {
        turn: [away * -9, TO_CAMERA * rigid + spin, 0.3 * pulse(t, pricks[1] - 0.02, 0.66)],
        size: vanishing(t),
      });
      const look = watching(t);
      focus.set(-away * 2 * look, base + 1.5 + (lifted * 1.3 + jump * 0.25 + away * 4) * look, 0);
    };
  },
};

/** Timber! */
const timber: CrashAct = {
  name: 'timber',
  seconds: 2.4,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { tree, stump, axe } = prop('timber');
    const from = -5.2;
    const chops = [0.2, 0.32];
    const falls = 0.56;
    const chips = chops.map((at) =>
      once(at, () => {
        sparks(0, ground(0, from) + 0.8, from - 0.4, { count: 12, speed: 7, color: 0xa8652f });
      }),
    );
    const crash = once(falls, () => {
      sparks(0, floor + 0.4, 0, { count: 26, speed: 9, color: 0x58d63c });
      sparks(0, floor, 0, { count: 12, speed: 7, color: DIRT });
    });
    return (t) => {
      for (const chip of chips) chip(t);
      crash(t);
      const base = landing(t, floor);
      const low = ground(0, from);
      const size = Math.max(0.01, pop(t, 0, 0.14) * leaving(t));
      const shake =
        Math.sin(t * 120) * 0.02 * Math.max(...chops.map((at) => pulse(t, at, at + 0.07)));
      const bounce = pulse(t, falls, 0.66) * 0.14 + pulse(t, 0.66, 0.72) * 0.05;
      const down = speedUp(t, 0.36, falls);
      stump.position.set(0, low, from);
      stump.scale.setScalar(size);
      tree.position.set(0, low + 0.5 * size, from);
      // The ground is round, so it goes a little past flat.
      tree.rotation.x = shake + down * 1.68 - bounce;
      tree.scale.setScalar(size);
      const swing = Math.max(...chops.map((at) => pulse(t, at - 0.09, at + 0.06)));
      axe.visible = t < 0.44;
      axe.position.set(0.2, low, from - 2.6);
      axe.rotation.set(0, Math.PI, 0);
      axe.rotateX(0.5 - swing * 1.2);
      axe.scale.setScalar(Math.max(0.01, pop(t, 0.02, 0.12) * (1 - smooth(t, 0.36, 0.44))));
      // Looks up. Oh.
      const oh = pulse(t, 0.36, falls + 0.02);
      const flat = smooth(t, falls - 0.012, falls + 0.012);
      if (flat > 0) {
        flail(rig, t * 0.7, 1 - smooth(t, 0.76, 0.84) * 0.6);
        flatten(rig, 0, floor, 0, flat);
        rig.body.scale.multiplyScalar(vanishing(t));
      } else {
        rig.head.rotation.x = 0.5 * oh;
        for (const { joint } of rig.arms) joint.rotation.x = 2.8 * oh;
        pose(rig, 0, base + MIDDLE, 0, { size: [1, 1 - oh * 0.1, 1] });
      }
      focus.set(0, base + 1.6, -2.0 * pulse(t, 0, 0.8));
    };
  },
};

/** Squeak! */
const duck: CrashAct = {
  name: 'duck',
  seconds: 2.4,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object } = prop('duck');
    const lands = [0.28, 0.46, 0.62];
    const thuds = lands.map((at) =>
      once(at, () => {
        sparks(0, floor + 0.2, 0, { count: 14, speed: 8, color: 0xffd84d });
      }),
    );
    return (t) => {
      for (const thud of thuds) thud(t);
      const base = landing(t, floor);
      const hops = pulse(t, lands[0], lands[1]) * 1.6 + pulse(t, lands[1], lands[2]) * 1.6;
      const away = steady(t, lands[2] + 0.04, 1);
      const steps = Math.abs(Math.sin(away * Math.PI * 3)) * 1.1;
      const squash = Math.max(...lands.map((at) => pulse(t, at - 0.015, at + 0.07))) * 0.34;
      const z = -away * 11;
      const size = 1 - smooth(t, 0.88, 0.99) * 0.99;
      object.position.set(0, ground(0, z) + (1 - speedUp(t, 0, lands[0])) * 13 + hops + steps, z);
      object.rotation.y = smooth(t, lands[2], 0.72) * (Math.PI / 2);
      object.scale.set(size * (1 + squash * 0.5), size * (1 - squash), size * (1 + squash * 0.5));
      const flat = smooth(t, lands[0] - 0.012, lands[0] + 0.012);
      rig.head.rotation.x = -0.6 * pulse(t, 0.02, lands[0]);
      if (flat > 0) {
        // Stuck to its belly, and back to the ground.
        const peel = smooth(t, 0.8, 0.88);
        flail(rig, t * (0.4 + peel), 1);
        flatten(rig, 0, floor + Math.min(hops, 0.35), 0, flat);
        rig.body.scale.y += pulse(t, 0.78, 0.92) * 0.25;
        rig.body.scale.multiplyScalar(vanishing(t));
      } else pose(rig, 0, base + MIDDLE, 0);
      focus.set(0, base + 1.6, 0);
    };
  },
};

/** Just a little off the top. */
const mower: CrashAct = {
  name: 'mower',
  seconds: 2.3,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { machine, grass } = prop('mower');
    const hit = 0.4;
    const cut = once(hit, () => {
      sparks(0, floor + 0.8, 0, { count: 20, speed: 10, color: 0x58d63c });
      sparks(0, floor + 0.8, 0, { count: 14, speed: 9, color: 0xffffff });
    });
    let untilBits = 0;
    return (t, dt) => {
      cut(t);
      const base = landing(t, floor);
      const z = (1 - smooth(t, 0, ENTER)) * 8 + 4.4 - steady(t, 0.26, 0.86) * 20;
      const size = Math.max(0.01, (1 - smooth(Math.abs(z), 8, 11)) * leaving(t));
      const over = pulse(z, -1.8, 1.8) * 0.35;
      const low = ground(0, Math.max(-9, Math.min(9, z)));
      machine.position.set(0, low + over + Math.abs(Math.sin(t * 110)) * 0.07, z);
      machine.rotation.x = Math.sin(t * 90) * 0.03;
      machine.scale.setScalar(size);
      grass.position.set(0, floor - 0.05, 0);
      const high = shown(t, 0.06) * (t > hit ? 0.3 : 1);
      grass.scale.set(shown(t, 0.06), Math.max(0.01, high), shown(t, 0.06));
      const panic = smooth(t, 0.12, 0.22) * (1 - smooth(t, hit, 0.5));
      // Comes out a lot shorter, and has to get used to that.
      const short = smooth(t, hit - 0.02, hit + 0.04) * 0.55;
      const spin = smooth(t, hit, 0.66) * TURN * 3;
      const shrug = pulse(t, 0.7, 0.86);
      flail(rig, t, Math.max(panic, pulse(t, hit, 0.7)));
      if (shrug > 0) {
        rig.arms[0].joint.rotation.z = -1.3 * shrug;
        rig.arms[1].joint.rotation.z = 1.3 * shrug;
        rig.head.rotation.x = 0.5 * shrug;
      }
      const tall = 1 - short;
      pose(rig, 0, base + MIDDLE * tall + pulse(t, hit, 0.62) * 0.9, 0, {
        turn: [0, spin + TO_CAMERA * smooth(t, hit, 0.66), 0],
        size: [1 + short * 0.25, tall, 1 + short * 0.25],
      });
      rig.body.scale.multiplyScalar(vanishing(t));
      focus.set(0, base + 1.2, 0);
      untilBits -= dt;
      if (size < 0.4 || untilBits > 0) return;
      untilBits = 0.08;
      sparks(1, low + 0.5, z, { count: 3, speed: 7, color: 0x58d63c });
    };
  },
};

export const GARDEN_ACTS: readonly CrashAct[] = [
  flytrap,
  flower,
  mushroom,
  snail,
  apple,
  surf,
  cactus,
  timber,
  duck,
  mower,
];
