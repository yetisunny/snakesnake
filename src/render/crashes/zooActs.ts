import {
  DIRT,
  flail,
  landing,
  leaving,
  MIDDLE,
  once,
  pose,
  TURN,
  watching,
  type CrashAct,
} from './scenery';
import { ENTER, pop, pulse, smooth, speedUp, steady } from './timing';

/** Has a hug for everyone. */
const octopus: CrashAct = {
  name: 'octopus',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, head, arms } = prop('octopus');
    const roots = [
      [-0.9, 1.6],
      [-0.9, -1.6],
      [-1.6, 2.5],
      [-1.6, -2.5],
    ] as const;
    const appears = [0.04, 0.8].map((at) =>
      once(at, () => {
        sparks(-1.8, floor, 0, { count: 18, speed: 7, color: DIRT });
      }),
    );
    return (t) => {
      for (const appear of appears) appear(t);
      const base = landing(t, floor);
      const out = pop(t, 0.04, 0.24) * (1 - speedUp(t, 0.8, 0.98));
      const caught = smooth(t, 0.26, 0.36);
      const down = speedUp(t, 0.78, 0.96);
      const joy = Math.sin(t * 52) * pulse(t, 0.36, 0.78);
      const [y, z] = [
        base + MIDDLE + caught * 2.5 + joy * 0.8 - down * 5.6,
        Math.sin(t * 26) * 1.2 * pulse(t, 0.36, 0.78),
      ];
      object.position.y = floor;
      object.scale.setScalar(leaving(t));
      head.position.set(-2.4, -3.2 * (1 - out), 0);
      head.scale.set(1 - joy * 0.05, 1 + joy * 0.08, 1 - joy * 0.05);
      arms.forEach((arm, a) => {
        const [rx, rz] = roots[a];
        const holds = a < 2;
        // The two in front hold the rider, and the others cheer.
        const [tx, ty, tz] = holds
          ? [0, y - floor, z + Math.sign(rz) * 0.35]
          : [
              rx + 0.4,
              3.6 * out + Math.sin(t * 30 + a) * 0.5,
              rz * 1.35 + Math.sin(t * 24 + a * 2) * 0.7,
            ];
        const reach = holds ? smooth(t, 0.1, 0.28) : 1;
        arm.forEach((bead, i) => {
          const p = i / (arm.length - 1);
          const bow = Math.sin(p * Math.PI);
          bead.position.set(
            rx + (tx - rx) * p * reach,
            Math.min(-0.5 + out, 0.3) + (ty - 0.3) * p * p * reach * out - (1 - out) * 1.5,
            rz + (tz - rz) * p * reach + Math.sign(rz) * bow * 0.7,
          );
        });
      });
      flail(rig, t, caught);
      pose(rig, 0, y, z, { turn: [z * 0.3, 0, joy * 0.3], size: (1 - down * 0.4) * leaving(t) });
      focus.set(0, base + 1.6, 0);
    };
  },
};

/** Saves them for later. */
const spider: CrashAct = {
  name: 'spider',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop }) => {
    const { object, body, legs, thread, web } = prop('spider');
    return (t) => {
      const base = landing(t, floor);
      const down = smooth(t, 0, ENTER);
      const wrapped = smooth(t, 0.32, 0.66);
      const up = speedUp(t, 0.76, 1) * 14;
      const bob = Math.sin(t * 20) * 0.12 * down;
      object.position.set(0, floor + 2.7 + (1 - down) * 11 + up + bob, 0);
      body.rotation.z = -0.35 - 0.1 * Math.sin(t * 40) * pulse(t, 0.32, 0.66);
      legs.forEach((leg, i) => {
        leg.rotation.x = Math.sin(t * 60 + i * 2) * (0.1 + 0.35 * pulse(t, 0.3, 0.68));
      });
      thread.position.x = -0.5;
      const spin = wrapped * TURN * 6;
      const y = base + MIDDLE + up + 0.25 * smooth(t, 0.66, 0.76);
      web.position.set(0, y - object.position.y, 0);
      web.rotation.y = spin;
      web.visible = wrapped > 0;
      web.scale.set(1.15, Math.max(0.01, wrapped), 1.15);
      flail(rig, t, smooth(t, 0.2, 0.32) * (1 - wrapped));
      pose(rig, 0, y, 0, { turn: [0, spin, Math.sin(t * 50) * 0.08 * smooth(t, 0.64, 0.7)] });
      focus.set(0, base + 1.8 + up * 0.3 * watching(t), 0);
    };
  },
};

/** Has a cold. Ah... ah... */
const elephant: CrashAct = {
  name: 'elephant',
  seconds: 2.4,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object, body, trunk } = prop('elephant');
    const sneeze = 0.62;
    const choo = once(sneeze, () => {
      sparks(0, floor + 1.3, -1.6, { count: 26, speed: 13, color: 0xbfefff });
      sparks(0, floor + 1.3, -1, { count: 14, speed: 9, color: 0x7dff6a });
    });
    return (t) => {
      choo(t);
      const base = landing(t, floor);
      const near = smooth(t, 0, ENTER);
      const z = -5 - (1 - near) * 9;
      object.position.set(0, ground(0, z) + Math.abs(Math.sin(t * 32)) * 0.25 * (1 - near), z);
      object.rotation.y = -Math.PI / 2;
      object.scale.setScalar(1 - smooth(t, 0.9, 1) * 0.99);
      const breath = smooth(t, 0.34, sneeze - 0.02) * (1 - smooth(t, sneeze - 0.02, sneeze + 0.02));
      const blow = pulse(t, sneeze - 0.03, sneeze + 0.14);
      const twitch = Math.sin(t * 90) * 0.05 * breath;
      body.scale.set(1 + breath * 0.1, 1 + breath * 0.14 - blow * 0.08, 1 + breath * 0.12);
      body.rotation.z = breath * 0.18 - blow * 0.14;
      trunk.forEach((part, i) => {
        const angle = -1.2 + breath * 2.1 + blow * 1.15 + i * (0.05 + breath * 0.12);
        part.position.set(
          2.0 + Math.cos(angle) * i * 0.36,
          2.8 + Math.sin(angle) * i * 0.36 + twitch,
          twitch,
        );
      });
      const flown = speedUp(t, sneeze - 0.02, 1) * (t >= sneeze ? 1 : 0);
      const pull = breath * 0.7;
      flail(rig, t, Math.max(pull * 0.5, smooth(t, sneeze, 0.68)));
      pose(rig, -flown * 4, base + MIDDLE + flown * 6, -pull + flown * 22, {
        turn: [-pull * 0.6 + flown * 16, 0, flown * 7],
        size: 1 - smooth(t, 0.92, 1) * 0.95,
      });
      focus.set(0, base + 1.7, -1.6 * near * watching(t) + flown * 5 * watching(t));
    };
  },
};

/** Coming through! */
const penguins: CrashAct = {
  name: 'penguins',
  seconds: 2.3,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { birds } = prop('penguins');
    const hit = 0.44;
    const bump = once(hit, () => {
      sparks(0, floor + 0.6, 0, { count: 18, speed: 8, color: 0xffffff });
    });
    const way = (t: number) => (steady(t, 0.1, 1) - (hit - 0.1) / 0.9) * 21;
    return (t) => {
      bump(t);
      const base = landing(t, floor);
      birds.forEach((bird, i) => {
        const [x, z] = [[0, -1.5, 1.3][i] ?? 0, way(t) - [0, 2.4, 3.6][i]];
        const near = 1 - smooth(Math.abs(z), 8, 11);
        bird.position.set(x, ground(x, z) + Math.abs(Math.sin(t * 26 + i * 2)) * 0.25, z);
        bird.rotation.set(Math.sin(t * 20 + i) * 0.12, -Math.PI / 2, 0);
        bird.scale.setScalar(Math.max(0.01, near) * leaving(t));
      });
      const z = Math.max(0, way(t));
      const on = smooth(t, hit, 0.54);
      const hop = pulse(t, hit - 0.02, 0.58) * 1.6;
      const [bird] = birds;
      const stand = base + MIDDLE;
      const seat = bird.position.y + 1.75;
      flail(rig, t, on);
      pose(rig, 0, stand + (seat - stand) * on + hop, z, {
        turn: [on * -0.35, on * Math.PI, 0],
        size: Math.max(0.05, 1 - smooth(z, 8, 11)) * leaving(t),
      });
      focus.set(0, base + 1.1, z * 0.35 * watching(t));
    };
  },
};

/** Walks sideways, and takes along what it finds. */
const crab: CrashAct = {
  name: 'crab',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object, body, legs, claws } = prop('crab');
    const lift = 0.4;
    const snap = once(lift, () => {
      sparks(0, floor + 1.4, 0, { count: 12, speed: 6, color: 0xffffff });
    });
    return (t) => {
      snap(t);
      const base = landing(t, floor);
      const away = speedUp(t, 0.66, 1);
      const z = -9 * (1 - smooth(t, 0, 0.3)) + away * 11;
      const busy = Math.max(pulse(t, 0, 0.32), smooth(t, 0.64, 0.72));
      const up = smooth(t, lift - 0.02, 0.5);
      // Shows everyone what it caught.
      const party = Math.sin(t * 58) * pulse(t, 0.48, 0.7);
      const x = -0.9;
      const size = 1 - smooth(t, 0.92, 1) * 0.99;
      object.position.set(x, ground(x, z) + Math.abs(Math.sin(t * 60)) * 0.12 * busy, z);
      object.scale.setScalar(size);
      body.rotation.x = Math.sin(t * 60) * 0.06 * busy + party * 0.1;
      legs.forEach((leg, i) => {
        leg.rotation.x = Math.sin(t * 75 + i * 2.1) * 0.5 * busy;
      });
      claws.forEach((claw, i) => {
        const side = i === 0 ? -1 : 1;
        claw.rotation.set(side * (0.9 - up * 1.55) + party * 0.12, 0, -0.25 - 0.5 * (1 - up));
      });
      flail(rig, t, up);
      const held = Math.max(0, z) * (t > lift ? 1 : 0);
      pose(rig, -0.4 * up, base + MIDDLE + up * 2.6 + party * 0.35, held + party * 0.2, {
        turn: [up * 1.4, 0, party * 0.2],
        size,
      });
      focus.set(0, base + 1.6, held * 0.3 * watching(t));
    };
  },
};

/** They only wanted to say hello. */
const bees: CrashAct = {
  name: 'bees',
  seconds: 2.4,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { swarm } = prop('bees');
    const { arms, legs } = rig;
    const place = (t: number) => {
      const lap = smooth(t, 0.22, 0.72) * TURN * 2;
      const away = speedUp(t, 0.68, 1);
      return { lap, x: -Math.sin(lap) * 1.5 - away * 15, z: (1 - Math.cos(lap)) * 1.4, away };
    };
    let untilOuch = 0;
    return (t, dt) => {
      const base = landing(t, floor);
      const { lap, x, z, away } = place(t);
      const panic = smooth(t, 0.18, 0.26);
      const step = Math.sin(t * 95) * panic;
      const y = base + (ground(x, z) - floor) + Math.abs(step) * 0.2;
      arms[0].joint.rotation.set(step * 0.5, 0, -2.6 * panic);
      arms[1].joint.rotation.set(-step * 0.5, 0, 2.6 * panic);
      legs[0].joint.rotation.x = step;
      legs[1].joint.rotation.x = -step;
      const size = 1 - smooth(t, 0.93, 1) * 0.95;
      pose(rig, x, y + MIDDLE * size, z, {
        turn: [0, lap + smooth(t, 0.14, 0.24) * (Math.PI / 2), step * 0.12],
        size,
      });
      const behind = place(Math.max(0, t - 0.035));
      const come = (1 - smooth(t, 0, 0.24)) * 12;
      swarm.forEach((bee, i) => {
        const buzz = t * 46 + i * 1.9;
        bee.position.set(
          behind.x - come + Math.sin(buzz) * 0.8,
          base + 1.7 + Math.sin(buzz * 0.7 + i) * 0.7 + come * 0.3,
          behind.z + Math.cos(buzz * 0.9) * 0.8,
        );
        bee.rotation.y = Math.sin(buzz) * 0.8;
        bee.scale.setScalar(size);
      });
      focus.set(-away * 3 * watching(t), base + 1.1, 0.6 * panic * watching(t));
      untilOuch -= dt;
      if (panic < 1 || t > 0.88 || untilOuch > 0) return;
      untilOuch = 0.17;
      sparks(x, y + 1.2, z, { count: 5, speed: 5, color: 0xffd84d });
    };
  },
};

/** There she blows! */
const whale: CrashAct = {
  name: 'whale',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, body, water, foam } = prop('whale');
    const rise = once(0.06, () => {
      sparks(0, floor, 0, { count: 24, speed: 9, color: 0x5cc8ff });
    });
    let untilDrops = 0;
    return (t, dt) => {
      rise(t);
      const base = landing(t, floor);
      const up = smooth(t, 0.04, ENTER);
      const sinks = smooth(t, 0.82, 1);
      const blows = pop(t, 0.36, 0.46) * (1 - smooth(t, 0.72, 0.78));
      const big = speedUp(t, 0.7, 1);
      object.position.y = floor - 2.2 + up * 2.2 - sinks * 3.4;
      object.scale.setScalar(leaving(t));
      const happy = Math.sin(t * 26) * 0.04;
      body.scale.set(1 + happy, 1 - happy - 0.1 * pulse(t, 0.3, 0.38), 1 + happy);
      const bob = Math.sin(t * 44) * 0.35 * blows;
      const height = Math.max(0.01, 3 * blows + bob);
      water.visible = blows > 0.02;
      foam.visible = water.visible;
      water.position.y = 1.7;
      water.scale.y = height;
      foam.position.y = 1.7 + height;
      foam.rotation.y = t * 12;
      const y = base + MIDDLE + up * 1.75 + Math.max(0, 3 * blows + bob) + big * 17;
      flail(rig, t * 0.7, smooth(t, 0.34, 0.42));
      pose(rig, -big * 6, y, Math.sin(t * 17) * 0.25 * blows, {
        turn: [t * 6 * smooth(t, 0.36, 0.6), t * 4, big * 6],
        size: 1 - smooth(t, 0.92, 1) * 0.95,
      });
      focus.set(0, base + 1.4 + up * 0.8 * watching(t) + (blows * 0.9 + big * 4) * watching(t), 0);
      untilDrops -= dt;
      if (blows < 0.5 || untilDrops > 0) return;
      untilDrops = 0.06;
      sparks(0, floor + 1.9 + height, 0, { count: 5, speed: 7, color: 0x9fe0ff });
    };
  },
};

/** Good dog. Drop it. Drop it! */
const dog: CrashAct = {
  name: 'dog',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object, body, tail, legs } = prop('dog');
    const bite = 0.36;
    const grab = once(bite, () => {
      sparks(0, floor + 1, 0, { count: 12, speed: 6 });
    });
    return (t) => {
      grab(t);
      const base = landing(t, floor);
      const come = 1 - smooth(t, 0, ENTER);
      const turn = smooth(t, 0.66, 0.78) * Math.PI;
      const away = speedUp(t, 0.72, 1);
      const [x, z] = [-2.6 - come * 9 - away * 12, 0];
      const run = Math.max(pulse(t, 0, 0.3), smooth(t, 0.7, 0.76));
      const size = 1 - smooth(t, 0.92, 1) * 0.99;
      const shakes = pulse(t, 0.44, 0.66);
      const shake = Math.sin(t * 82) * 0.45 * shakes;
      const bow = pulse(t, ENTER, 0.44) * 0.35;
      const hop = Math.abs(Math.sin(t * 44)) * 0.35 * run;
      object.position.set(x, ground(x, z) + hop, z);
      object.rotation.y = turn + shake * 0.5;
      object.scale.setScalar(size);
      body.rotation.z = -bow;
      tail.rotation.y = Math.sin(t * 90) * 0.9;
      legs.forEach((leg, i) => {
        leg.rotation.z = Math.sin(t * 60 + (i % 3) * 2) * 0.7 * run;
      });
      const held = smooth(t, bite, 0.44);
      // Between its teeth, wherever those go.
      const mouth = 2.6 * size;
      const angle = turn + shake;
      const mx = x + Math.cos(angle) * mouth;
      const mz = -Math.sin(angle) * mouth;
      const my = object.position.y + 2.3 * size;
      const stand = base + MIDDLE;
      flail(rig, t, held);
      pose(rig, mx * held, stand + (my - stand) * held, mz * held, {
        turn: [(held * Math.PI) / 2, 0, -angle * held],
        size,
      });
      focus.set(-0.9 * smooth(t, 0, 0.3) * watching(t), base + 1.6, 0);
    };
  },
};

/** The very best toy: it still moves. */
const paw: CrashAct = {
  name: 'paw',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object } = prop('paw');
    const swipes = [
      { at: 0.32, to: -1.7 },
      { at: 0.46, to: 1.7 },
      { at: 0.6, to: 0 },
    ];
    const hits = swipes.map(({ at }, i) =>
      once(at, () => {
        sparks(0, floor + 0.8, [0, -1.7, 1.7][i], { count: 12, speed: 7, color: 0xffffff });
      }),
    );
    return (t) => {
      for (const hit of hits) hit(t);
      const base = landing(t, floor);
      let z = 0;
      let hop = 0;
      let spin = 0;
      swipes.forEach(({ at, to }) => {
        z += (to - z) * smooth(t, at, at + 0.1);
        hop += pulse(t, at, at + 0.12) * 0.8;
        spin += smooth(t, at, at + 0.12) * TURN;
      });
      // Waits on the side it is going to hit from.
      const side =
        1.5 * (1 - smooth(t, 0.34, 0.44)) - 1.5 * smooth(t, 0.34, 0.44) + 3 * smooth(t, 0.48, 0.58);
      const strike = Math.max(...swipes.map(({ at }) => pulse(t, at - 0.05, at + 0.05)));
      const pin = speedUp(t, 0.72, 0.77);
      const away = speedUp(t, 0.82, 1) * 15;
      const over = smooth(t, 0.62, 0.72);
      const pawZ = (z + side * (1 - strike * 0.65)) * (1 - over);
      object.position.set(
        0,
        floor + 0.5 + (1 - smooth(t, 0, 0.24)) * 12 + over * 2.2 - pin * 2.1 + away,
        pawZ,
      );
      object.rotation.x = strike * (side > 0 ? 0.3 : -0.3) * (1 - over);
      const dizzy = Math.sin(t * 60) * 0.2 * smooth(t, 0.6, 0.66) * (1 - pin);
      flail(rig, t, Math.min(1, hop + pin));
      pose(rig, 0, base + MIDDLE + hop - pin * 0.45 + away, z, {
        turn: [0, spin, dizzy],
        size: [1 + pin * 0.4, 1 - pin * 0.6, 1 + pin * 0.4],
      });
      focus.set(0, base + 1.3 + away * 0.3 * watching(t), z * 0.2);
    };
  },
};

/** One more fits. */
const kangaroo: CrashAct = {
  name: 'kangaroo',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object, body } = prop('kangaroo');
    const pocket = 0.5;
    const plop = once(pocket, () => {
      sparks(-0.5, floor + 2, 0, { count: 12, speed: 6 });
    });
    return (t) => {
      plop(t);
      const base = landing(t, floor);
      const come = steady(t, 0, 0.3);
      const away = steady(t, 0.66, 1);
      const bounce =
        Math.abs(Math.sin(come * Math.PI * 2)) * 1.8 + Math.abs(Math.sin(away * Math.PI * 3)) * 2.4;
      const turn = smooth(t, 0.62, 0.72) * Math.PI * 0.75;
      const [x, z] = [-1.8 - (1 - come) * 8 - away * 9, -away * 5];
      const size = 1 - smooth(t, 0.92, 1) * 0.99;
      const squash = 0.12 * pulse(t, pocket, 0.6);
      const y = ground(x, z) + bounce;
      object.position.set(x, y, z);
      object.rotation.y = turn;
      object.scale.set(size, size * (1 - squash), size);
      body.rotation.z = -0.12 * Math.min(1, bounce);
      // Up, over the edge, and in.
      const over = smooth(t, 0.34, pocket);
      const arc = pulse(t, 0.34, pocket) * 2.3;
      const front = 0.95 * size;
      const [px, pz] = [x + Math.cos(turn) * front, z - Math.sin(turn) * front];
      const seat = y + 2.05 * size;
      const stand = base + MIDDLE;
      const peek = Math.sin(t * 24) * 0.08 * smooth(t, pocket, 0.6);
      flail(rig, t * 0.6, over * (1 - 0.5 * smooth(t, pocket, 0.56)));
      pose(rig, px * over, stand + (seat - stand) * over + arc + peek, pz * over, {
        turn: [0, over * (turn - Math.PI / 2), 0],
        size: size * (1 - over * 0.25),
      });
      focus.set(-0.8 * smooth(t, 0, 0.3) * watching(t), base + 1.8 - 0.6 * smooth(t, 0.8, 1), 0);
    };
  },
};

/** Always knew that there was more in them. */
const butterfly: CrashAct = {
  name: 'butterfly',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, cocoon, wings } = prop('butterfly');
    const opens = 0.54;
    const burst = once(opens, () => {
      cocoon.visible = false;
      sparks(0, floor + 1.4, 0, { count: 18, speed: 7, color: 0xfff0c4 });
      sparks(0, floor + 1.4, 0, { count: 12, speed: 9, color: 0xffc928 });
    });
    cocoon.visible = true;
    return (t) => {
      burst(t);
      const base = landing(t, floor);
      const closed = Math.max(0.01, pop(t, 0.06, 0.24));
      const shake = Math.sin(t * 100) * 0.16 * pulse(t, 0.32, opens + 0.04);
      const grown = pop(t, opens, 0.66);
      const flown = speedUp(t, 0.6, 1);
      const flutter = Math.sin(t * 38) * smooth(t, 0.6, 0.7);
      const x = -flown * 11;
      const y = base + MIDDLE + 0.45 * smooth(t, 0.06, 0.24) + flown * 8 + flutter * 0.35;
      const z = Math.sin(flown * TURN) * 1.6;
      const size = 1 - smooth(t, 0.9, 1) * 0.95;
      object.position.set(x, y, z);
      object.rotation.z = shake;
      cocoon.scale.setScalar(closed);
      wings.forEach((wing, i) => {
        wing.visible = grown > 0;
        wing.position.x = -0.35;
        wing.scale.setScalar(Math.max(0.01, grown * size));
        wing.rotation.y = (i === 0 ? 1 : -1) * (0.45 + Math.sin(t * 75) * 0.65);
      });
      rig.body.visible = t < 0.2 || t >= opens;
      const open = smooth(t, opens, 0.62);
      rig.arms[0].joint.rotation.z = -1.7 * open;
      rig.arms[1].joint.rotation.z = 1.7 * open;
      pose(rig, x, y, z, { turn: [0, (-open * Math.PI) / 2, flutter * 0.12], size });
      focus.set(x * 0.4 * watching(t), base + 1.3 + (y - base - 1.3) * 0.5 * watching(t), 0);
    };
  },
};

export const ZOO_ACTS: readonly CrashAct[] = [
  octopus,
  spider,
  elephant,
  penguins,
  crab,
  bees,
  whale,
  dog,
  paw,
  kangaroo,
  butterfly,
];
