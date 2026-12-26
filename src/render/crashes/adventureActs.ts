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

/** Arrr! */
const plank: CrashAct = {
  name: 'plank',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { stand, board, pool } = prop('plank');
    const [from, end] = [0.4, -2.6];
    const far = -4.6;
    const dives = 0.8;
    const splash = once(dives, () => {
      sparks(0, ground(0, far), far, { count: 28, speed: 10, color: 0x5cc8ff });
    });
    return (t) => {
      splash(t);
      const base = landing(t, floor);
      const size = shown(t);
      stand.position.set(0, floor, 0);
      stand.scale.setScalar(size);
      const walk = smooth(t, 0.26, 0.52);
      const jumps = 0.6;
      const wobble = Math.sin((t - jumps) * 90) * 0.12 * pulse(t, jumps, 0.8);
      const sag = walk * 0.13 * (1 - smooth(t, jumps - 0.01, jumps + 0.02));
      const bend = sag + pulse(t, 0.52, jumps) * 0.12;
      board.position.set(0, floor + 1.75 * size, 1.8 * size);
      board.rotation.x = -bend + wobble;
      board.scale.setScalar(size);
      pool.position.set(0, ground(0, far), far);
      pool.scale.setScalar(shown(t, 0.08));
      const up = smooth(t, 0.06, 0.22);
      const z = from * up + (end - from) * walk;
      const deck = floor + 1.82 - Math.sin(bend) * (1.8 - z);
      const step = Math.sin(t * 85) * pulse(t, 0.26, 0.54);
      stride(rig, step);
      const flown = steady(t, jumps, dives);
      const stood = base + (deck - base) * up + MIDDLE + pulse(t, 0.06, 0.22) * 0.9;
      const under = ground(0, far) + 0.2;
      const y = stood + (under - stood) * flown + (flown - flown ** 2) * 9;
      const arms = smooth(t, 0.5, jumps);
      if (arms > 0) for (const { joint } of rig.arms) joint.rotation.x = 3.0 * arms;
      pose(rig, 0, y, z + (far - end) * flown, { turn: [-flown * 2.9, 0, 0] });
      rig.body.visible = t < dives;
      focus.set(0, base + 1.5, -2 * smooth(t, 0.2, 0.6) * watching(t));
    };
  },
};

/** Sleep well, for the next four thousand years. */
const sarcophagus: CrashAct = {
  name: 'sarcophagus',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, lid } = prop('sarcophagus');
    const back = -1.6;
    const closes = 0.54;
    const slam = once(closes, () => {
      sparks(back + 0.8, floor + 1.6, 0, { count: 20, speed: 8, color: 0xffd84d });
    });
    return (t) => {
      slam(t);
      const base = landing(t, floor);
      const up = pop(t, 0.02, 0.22);
      const down = speedUp(t, 0.76, 0.98);
      const knocks = Math.sin(t * 130) * 0.06 * (pulse(t, 0.57, 0.63) + pulse(t, 0.66, 0.72));
      const size = leaving(t);
      object.position.set(back, floor - 3.5 * (1 - up) - down * 3.6, knocks);
      object.rotation.x = knocks * 0.5;
      object.scale.setScalar(size);
      const open = smooth(t, 0.2, 0.3) * (1 - speedUp(t, 0.44, closes));
      lid.rotation.y = open * 2.2;
      // Pulled in backwards.
      const pulled = smooth(t, 0.3, 0.42);
      flail(rig, t, pulse(t, 0.24, 0.5));
      const cross = smooth(t, 0.44, 0.52);
      rig.arms[0].joint.rotation.z += 0.6 * cross;
      rig.arms[1].joint.rotation.z -= 0.6 * cross;
      pose(rig, (back + 0.05) * pulled, base + MIDDLE + 0.22 * pulled, 0, {
        turn: [0, (-Math.PI / 2) * smooth(t, 0.08, 0.26), 0.25 * pulse(t, 0.28, 0.44)],
      });
      rig.body.visible = t < closes + 0.01;
      focus.set(back * 0.5 * smooth(t, 0.02, 0.3) * watching(t), base + 1.5, 0);
    };
  },
};

/** Someone took the golden idol. */
const boulder: CrashAct = {
  name: 'boulder',
  seconds: 2.2,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object } = prop('boulder');
    const radius = 2.1;
    const hit = 0.4;
    const speed = 30;
    const crunch = once(hit, () => {
      sparks(0, floor + 0.3, 0, { count: 26, speed: 9, color: DIRT });
    });
    return (t) => {
      crunch(t);
      const base = landing(t, floor);
      const z = (hit - t) * speed;
      const near = 1 - smooth(Math.abs(z), 9, 13);
      const size = Math.max(0.01, near) * leaving(t);
      const y = ground(0, Math.sign(z) * Math.min(Math.abs(z), 9)) + radius * size;
      object.position.set(0, y + Math.abs(Math.sin(t * 40)) * 0.12, z);
      object.rotation.x = z / radius;
      object.scale.setScalar(size);
      // Runs, but not fast enough.
      const panic = smooth(t, 0.08, 0.16);
      const flat = smooth(t, hit - 0.012, hit + 0.012);
      const step = Math.sin(t * 110) * panic;
      if (flat === 0) {
        stride(rig, step);
        rig.arms[0].joint.rotation.z = -2.4 * panic;
        rig.arms[1].joint.rotation.z = 2.4 * panic;
        pose(rig, 0, base + MIDDLE + Math.abs(step) * 0.12, 0, { turn: [-0.15 * panic, 0, 0] });
      } else {
        // Left behind as a mat, that rolls up from one side.
        const curl = smooth(t, 0.72, 0.9);
        flail(rig, t * 0.6, 1 - curl);
        flatten(rig, 0, floor, 0, flat * (1 - curl * 0.1));
        rig.body.scale.y += 0.05 * pulse(t, 0.44, 0.52);
        rig.body.scale.z *= 1 - curl * 0.8;
        rig.body.scale.multiplyScalar(vanishing(t));
      }
      focus.set(0, base + 1.3, 0);
    };
  },
};

/** It looked so full of gold. */
const chest: CrashAct = {
  name: 'chest',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, lid, tongue } = prop('chest');
    const back = -2.5;
    const bites = 0.52;
    const chomp = once(bites, () => {
      sparks(back + 1.2, floor + 1.4, 0, { count: 22, speed: 9, color: 0xffd84d });
    });
    const burp = once(0.8, () => {
      sparks(back + 1.4, floor + 1.6, 0, { count: 10, speed: 6, color: 0x7dff6a });
    });
    return (t) => {
      chomp(t);
      burp(t);
      const base = landing(t, floor);
      const chew = Math.abs(Math.sin(t * 48)) * pulse(t, bites + 0.03, 0.76);
      const hop = chew * 0.25 + pulse(t, 0.78, 0.84) * 0.35;
      const size = shown(t);
      object.position.set(back, floor + hop, 0);
      object.scale.set(
        size * (1 + chew * 0.08),
        size * (1 - chew * 0.12),
        size * (1 + chew * 0.08),
      );
      const open =
        smooth(t, 0.2, 0.3) * 1.25 * (1 - speedUp(t, 0.46, bites)) +
        chew * 0.22 +
        pulse(t, 0.77, 0.86) * 0.5;
      lid.rotation.z = open;
      const lick = smooth(t, 0.36, 0.42) * (1 - speedUp(t, 0.44, bites));
      tongue.visible = lick > 0.01;
      tongue.scale.x = Math.max(0.01, lick * 1.35);
      tongue.rotation.z = 0.12;
      // Comes closer to have a look.
      const looks = smooth(t, 0.24, 0.36);
      const pulled = speedUp(t, 0.43, bites);
      stride(rig, Math.sin(t * 80) * pulse(t, 0.22, 0.36));
      for (const { joint } of rig.arms) joint.rotation.x = 1.4 * smooth(t, 0.34, 0.4);
      const small = 1 - pulled * 0.45;
      pose(
        rig,
        -0.35 * looks + (back + 0.35) * pulled,
        base + MIDDLE + pulse(t, 0.42, 0.54) * 1.1,
        0,
        {
          turn: [0, (Math.PI / 2) * smooth(t, 0.1, 0.24), 0],
          size: small,
        },
      );
      rig.body.visible = t < bites + 0.01;
      focus.set(back * 0.45 * smooth(t, 0.02, 0.3) * watching(t), base + 1.3, 0);
    };
  },
};

/** It had been sleeping for so long. */
const volcano: CrashAct = {
  name: 'volcano',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, mountain, lava } = prop('volcano');
    const erupts = 0.6;
    const bang = once(erupts, () => {
      for (const color of [0xff8a2a, 0xffe14d, 0xe8344e]) {
        sparks(0, floor + 2.8, 0, { count: 14, speed: 13, color });
      }
    });
    let untilLava = 0;
    return (t, dt) => {
      bang(t);
      const base = landing(t, floor);
      const up = smooth(t, 0.12, 0.36);
      const rumble = pulse(t, 0.36, erupts + 0.05);
      const shake = Math.sin(t * 140) * 0.09 * rumble;
      const down = smooth(t, 0.84, 0.98);
      object.position.set(0, floor - 2.75 * (1 - up) - down * 2.8, shake);
      object.scale.setScalar(leaving(t));
      const swell = speedUp(t, 0.4, erupts) * (1 - smooth(t, erupts, erupts + 0.05));
      mountain.scale.set(1 + swell * 0.12, 1 - swell * 0.08, 1 + swell * 0.12);
      const flow = pop(t, erupts - 0.01, erupts + 0.1) * (1 - smooth(t, 0.76, 0.86));
      lava.visible = flow > 0.02;
      lava.position.y = 2.55;
      lava.scale.set(1, Math.max(0.01, flow * 3.2 + Math.sin(t * 90) * 0.15 * flow), 1);
      // Hot feet first.
      const hot = Math.sin(t * 100) * rumble;
      rig.legs[0].joint.rotation.x = Math.max(0, hot) * 1.3;
      rig.legs[1].joint.rotation.x = Math.max(0, -hot) * 1.3;
      const flown = speedUp(t, erupts - 0.01, 1);
      const wild = smooth(t, erupts, erupts + 0.06);
      if (wild > 0) flail(rig, t, wild);
      pose(rig, -flown * 7, base + MIDDLE + up * 2.65 + Math.abs(hot) * 0.35 + flown * 17, shake, {
        turn: [flown * 14, (-Math.PI / 2) * up, flown * 4],
        size: vanishing(t),
      });
      const look = watching(t);
      focus.set(-flown * 2 * look, base + 1.4 + (up * 1.2 + flown * 4) * look, 0);
      untilLava -= dt;
      if (flow < 0.4 || untilLava > 0) return;
      untilLava = 0.06;
      sparks(0, floor + 4.6, 0, { count: 5, speed: 9, color: 0xff8a2a });
    };
  },
};

/** Is it that late already? */
const cuckoo: CrashAct = {
  name: 'cuckoo',
  seconds: 2.4,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { clock, spring, bird } = prop('cuckoo');
    const far = -4.4;
    const calls = [0.38, 0.52, 0.68];
    const pecks = calls.map((at) =>
      once(at, () => {
        sparks(0, floor + 1.6, -0.4, { count: 12, speed: 7, color: 0xffe14d });
      }),
    );
    return (t) => {
      for (const peck of pecks) peck(t);
      const base = landing(t, floor);
      const low = ground(0, far) - 0.2;
      const size = shown(t);
      const tick = Math.sin(t * 60) * 0.03;
      clock.position.set(0, low, far);
      clock.rotation.z = tick;
      clock.scale.setScalar(size);
      const out = Math.max(
        ...calls.map((at) => smooth(t, at - 0.07, at) * (1 - smooth(t, at + 0.01, at + 0.08))),
      );
      const door = low + 2.4 * size;
      // At the height of a head.
      const hits = floor + 1.0;
      const birdZ = far + 0.4 + out * (-far - 1.5);
      const birdY = door - 0.3 + (hits - door + 0.3) * out;
      bird.visible = size > 0.6 && t < 0.9;
      bird.position.set(0, birdY, birdZ);
      bird.rotation.x = pulse(out, 0.7, 1.3) * 0.25;
      bird.scale.setScalar(0.85);
      spring.visible = bird.visible && out > 0.02;
      if (spring.visible) link(spring, [0, door - 0.2, far + 0.3], [0, birdY, birdZ - 0.4]);
      const [one, two] = calls.map((at) => pulse(t, at - 0.005, at + 0.1));
      const flown = speedUp(t, calls[2], 1) * (t > calls[2] ? 1 : 0);
      const dizzy = smooth(t, calls[0], 0.44) * (1 - flown);
      const lean = (one + two) * 0.75;
      flail(rig, t, Math.max(lean, smooth(t, calls[2], 0.74)));
      pose(rig, -flown * 3, base + MIDDLE + flown * 7, lean * 0.35 + flown * 20, {
        turn: [lean + flown * 15, 0, Math.sin(t * 34) * 0.2 * dizzy],
        size: vanishing(t),
      });
      const look = watching(t);
      focus.set(0, base + 1.5, (-1.7 * smooth(t, 0.04, 0.3) + flown * 6) * look);
    };
  },
};

/** Not extinct at all. */
const dinosaur: CrashAct = {
  name: 'dinosaur',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object, body, legs, head, jaw } = prop('dinosaur');
    const [grabs, gulps] = [0.42, 0.68];
    const steps = [0.08, 0.18, 0.28].map((at) =>
      once(at, () => {
        sparks(0, floor, -4, { count: 10, speed: 7, color: DIRT });
      }),
    );
    const snap = once(gulps, () => {
      sparks(0, floor + 4.4, -2.4, { count: 14, speed: 6, color: 0xffffff });
    });
    return (t) => {
      for (const step of steps) step(t);
      snap(t);
      const base = landing(t, floor);
      const near = smooth(t, 0, 0.3);
      const away = speedUp(t, 0.8, 1);
      const z = -4.6 - (1 - near) * 8 - away * 8;
      const walking = Math.max(1 - smooth(t, 0.26, 0.32), smooth(t, 0.8, 0.84));
      const step = Math.sin(t * 62) * walking;
      object.position.set(0, ground(0, Math.max(z, -9)) + Math.abs(step) * 0.2, z);
      object.rotation.y = -Math.PI / 2 + away * 0.4;
      object.scale.setScalar(1 - smooth(t, 0.88, 0.98) * 0.99);
      legs[0].rotation.z = step * 0.5;
      legs[1].rotation.z = -step * 0.5;
      // Down for a bite, and up again to swallow.
      const down = smooth(t, 0.32, grabs) * (1 - smooth(t, grabs + 0.02, 0.54));
      const back = smooth(t, 0.52, 0.6) * (1 - smooth(t, 0.7, 0.78));
      body.rotation.z = -down * 0.4 + back * 0.12;
      const [hx, hy] = [1.1 + down * 1.5, 4.3 - down * 2.7];
      head.position.set(hx, hy, 0);
      head.rotation.z = -down * 0.35 + back * 0.6;
      const open =
        smooth(t, 0.3, 0.36) * (1 - speedUp(t, grabs - 0.03, grabs)) +
        pulse(t, 0.56, gulps + 0.01) * 0.9 +
        pulse(t, 0.84, 0.92) * 0.5;
      jaw.rotation.z = -open * 0.75;
      // Held by the middle, thrown up, and caught.
      const held = smooth(t, grabs - 0.01, grabs + 0.04);
      const toss = pulse(t, 0.55, gulps) * 1.7;
      const inside = smooth(t, 0.6, gulps);
      const mouth = 1.7 - inside * 0.9;
      const tilt = head.rotation.z;
      const my = object.position.y + hy + Math.sin(tilt) * mouth - 0.05 + toss;
      const mz = z + hx + Math.cos(tilt) * mouth;
      flail(rig, t, Math.max(held, pulse(t, 0.1, 0.44) * 0.5));
      const stand = base + MIDDLE;
      pose(rig, 0, stand + (my - stand) * held, mz * held, {
        turn: [toss * 2.4, 0, held * 1.4 * (1 - inside)],
        size: 1 - inside * 0.5,
      });
      rig.body.visible = t < gulps;
      const look = watching(t);
      focus.set(0, base + 1.6 + smooth(t, 0.1, 0.5) * 0.7 * look, -2 * near * look);
    };
  },
};

/** The oldest joke there is. */
const banana: CrashAct = {
  name: 'banana',
  seconds: 2.3,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object } = prop('banana');
    const spot = -1.8;
    const slips = 0.38;
    const [first, second] = [0.62, 0.76];
    const bumps = [first, second].map((at) =>
      once(at, () => {
        sparks(0, floor + 0.1, spot, { count: 16, speed: 7, color: DIRT });
      }),
    );
    return (t) => {
      for (const bump of bumps) bump(t);
      const base = landing(t, floor);
      const shot = speedUp(t, slips, 0.7);
      const low = ground(0, spot);
      object.position.set(-shot * 3, low + pulse(t, slips, 0.7) * 3.4, spot + shot * 5);
      object.rotation.set(shot * 14, shot * 9, 0);
      object.scale.setScalar(Math.max(0.01, pop(t, 0.02, 0.18) * (1 - smooth(t, 0.66, 0.76))));
      // Without a care in the world.
      const walk = smooth(t, 0.16, slips);
      stride(rig, Math.sin(t * 62) * pulse(t, 0.12, slips + 0.03));
      const wild = smooth(t, slips, 0.46);
      if (wild > 0) flail(rig, t, wild * (1 - smooth(t, 0.8, 0.88)));
      const air = steady(t, slips, first);
      const high = (air - air ** 2) * 11 + pulse(t, first, second) * 0.6;
      const lies = smooth(t, slips, slips + 0.05) * 0.6;
      // Once around, and flat on the back.
      const spin = wild * lies + air * (TURN + Math.PI / 2 - 0.6);
      const down = smooth(t, 0.54, first) * (MIDDLE - 0.35);
      const slide = smooth(t, first, 0.9) * 1.6;
      const z = spot * walk - slide;
      const stand = base + (ground(0, z) - floor) * walk;
      pose(rig, 0, stand + MIDDLE + high - down, z, {
        turn: [spin, 0, 0],
        size: vanishing(t),
      });
      focus.set(0, base + 1.2, z * 0.5 * watching(t));
    };
  },
};

/** For everything they have done for this planet. */
const statue: CrashAct = {
  name: 'statue',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, plinth, stones, pigeon, drop } = prop('statue');
    const [turns, lands, plops, breaks] = [0.34, 0.52, 0.66, 0.78];
    const puff = once(turns, () => {
      sparks(0, floor + 2, 0, { count: 24, speed: 7, color: 0xb8c2d8 });
    });
    const crack = once(breaks, () => {
      sparks(0, floor + 1.8, 0, { count: 26, speed: 9, color: DIRT });
    });
    return (t) => {
      puff(t);
      crack(t);
      const base = landing(t, floor);
      const up = pop(t, 0.06, 0.26);
      const size = leaving(t);
      object.position.set(0, floor, 0);
      object.scale.setScalar(size);
      plinth.position.y = -1.1 * (1 - up);
      const apart = steady(t, breaks, 0.96);
      stones.forEach((stone, i) => {
        stone.visible = t >= turns;
        const side = [0, 0.3, -1, 1, -0.3][i];
        const high = [0, 1, 1.6, 0.95, 1.6][i];
        const fall = Math.min(1.05 + high * 0.9, apart * 2.2 + apart ** 2 * 6);
        stone.position.set(
          apart * (0.6 + i * 0.35),
          1.05 - fall * (apart > 0 ? 1 : 0),
          side * apart * 2.6,
        );
        stone.rotation.x = side * apart * 3;
        stone.rotation.z = -apart * (1 + i * 0.4);
      });
      // Comes to sit on the head, leaves something, and is gone.
      const comes = smooth(t, 0.36, lands);
      const goes = speedUp(t, breaks - 0.04, 0.96);
      const flap = Math.sin(t * 130) * (1 - pulse(t, lands - 0.02, breaks) * 0.95);
      pigeon.visible = t > 0.36;
      pigeon.position.set(
        (1 - comes) * -3 - goes * 5,
        3.2 +
          (1 - comes) * 4 +
          goes * 6 +
          flap * 0.12 +
          pulse(t, plops - 0.03, plops + 0.04) * 0.12,
        (1 - comes) * -6 + goes * 7,
      );
      pigeon.rotation.y = goes > 0 ? -1.2 : (1 - comes) * -1;
      pigeon.scale.y = 1 + flap * 0.12;
      const runs = smooth(t, plops, breaks);
      drop.visible = runs > 0 && t < breaks;
      drop.position.set(0.32, 2.95 - runs * 0.6, 0);
      drop.scale.set(1, 1 + runs * 1.6, 1);
      const brave = smooth(t, 0.2, turns);
      rig.arms[0].joint.rotation.z = -2.4 * brave;
      rig.arms[1].joint.rotation.z = 0.6 * brave;
      pose(rig, 0, base + MIDDLE + 1.05 * smooth(t, 0.06, 0.26), 0, {
        turn: [0, (-Math.PI / 2) * smooth(t, 0.04, 0.2), 0],
      });
      rig.body.visible = t < turns;
      focus.set(0, base + 1.7, 0);
    };
  },
};

/** To whoever finds this: send help. */
const bottle: CrashAct = {
  name: 'bottle',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { glass, cork, sea } = prop('bottle');
    const shuts = 0.54;
    const plop = once(shuts, () => {
      sparks(0, floor + 1.7, 0, { count: 12, speed: 6, color: 0xffffff });
    });
    return (t) => {
      plop(t);
      const base = landing(t, floor);
      const down = smooth(t, 0, 0.26);
      const away = speedUp(t, 0.66, 1);
      const afloat = smooth(t, 0.52, 0.62);
      const bob = Math.sin(t * 24) * 0.22 * afloat;
      const x = -away * 11;
      // Begins with its neck down, right above the rider.
      const lies = smooth(t, 0.4, shuts - 0.02);
      const tilt = -(1 - lies) * (Math.PI / 2);
      const size = vanishing(t) * (1 - away * 0.3);
      const y = floor + 1.5 + (1 - down) * 10 + (1 - lies) * 2.4 + bob;
      glass.position.set(x, y, 0);
      glass.rotation.set(tilt + bob * 0.3, 0, bob * 0.5);
      glass.scale.setScalar(size);
      const plug = 1 - speedUp(t, shuts - 0.08, shuts);
      cork.visible = t > shuts - 0.1;
      cork.position.set(x, y + bob * 0.7, (-2.75 - plug * 4) * size);
      cork.scale.setScalar(size);
      sea.position.set(x, ground(Math.max(x, -6), 0), Math.sin(t * 20) * 0.3);
      sea.scale.setScalar(Math.max(0.01, smooth(t, 0.46, 0.58) * vanishing(t)));
      // Sucked up through the neck, and a lot smaller inside.
      const goes = smooth(t, 0.26, 0.4);
      const small = 1 - goes * 0.28;
      const thin = pulse(t, 0.26, 0.4) * 0.55;
      const stand = base + MIDDLE;
      const knock = Math.sin(t * 70) * 0.3 * smooth(t, 0.58, 0.64);
      flail(rig, t, pulse(t, 0.22, 0.44));
      if (t > 0.56) rig.arms[1].joint.rotation.z = 1.6 + knock;
      pose(rig, x, stand + (y - stand) * goes, 0.4 * lies * size, {
        turn: [0, (-Math.PI / 2) * smooth(t, 0.36, shuts), bob * 0.5],
        size: [
          small * (1 - thin) * size,
          small * (1 + thin * 0.8) * size,
          small * (1 - thin) * size,
        ],
      });
      const look = watching(t);
      focus.set(x * 0.4 * look, base + 1.7, 0);
    };
  },
};

export const ADVENTURE_ACTS: readonly CrashAct[] = [
  plank,
  sarcophagus,
  boulder,
  chest,
  volcano,
  cuckoo,
  dinosaur,
  banana,
  statue,
  bottle,
];
