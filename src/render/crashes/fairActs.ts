import {
  flail,
  landing,
  leaving,
  link,
  MIDDLE,
  once,
  pose,
  shown,
  TURN,
  watching,
  type CrashAct,
} from './scenery';
import { ENTER, pop, pulse, smooth, speedUp, steady } from './timing';

/** Next stop: far away. */
const train: CrashAct = {
  name: 'train',
  seconds: 2.4,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { engine, wagons } = prop('train');
    const hit = 0.46;
    const bump = once(hit, () => {
      sparks(0, floor + 1, 0, { count: 20, speed: 9, color: 0xffd84d });
    });
    let untilSmoke = 0;
    return (t, dt) => {
      bump(t);
      const base = landing(t, floor);
      // The front of the engine is 2 ahead of its middle.
      const front = (steady(t, 0.08, 1) - (hit - 0.08) / 0.92) * 24;
      [engine, ...wagons].forEach((car, i) => {
        const z = front - 1.9 - i * 2.9;
        const near = 1 - smooth(Math.abs(z), 7.5, 11);
        car.position.set(0, ground(0, z) + Math.abs(Math.sin(t * 60 + i)) * 0.07, z);
        car.rotation.set(0, -Math.PI / 2, 0);
        car.rotateZ((ground(0, z + 0.5) - ground(0, z - 0.5)) * 0.9);
        car.scale.setScalar(Math.max(0.01, near) * leaving(t));
      });
      const on = smooth(t, hit - 0.01, hit + 0.06);
      const z = Math.max(0, front + 0.1);
      const size = Math.max(0.05, 1 - smooth(z, 6.5, 11)) * leaving(t);
      const rattle = Math.sin(t * 120) * 0.06 * on;
      flail(rig, t, on);
      pose(rig, 0, base + (ground(0, z) - floor) + MIDDLE + on * 0.75 + rattle, z, {
        turn: [on * 0.35, on * 0.4, rattle * 2],
        size: [size * (1 + on * 0.15), size, size * (1 - on * 0.3)],
      });
      focus.set(0, base + 1.4, (z * 0.3 - 1.2 * pulse(t, 0.1, 0.6)) * watching(t));
      untilSmoke -= dt;
      if (untilSmoke > 0 || Math.abs(front) > 9) return;
      untilSmoke = 0.09;
      sparks(0, floor + 2.7, front - 1.1, { count: 4, speed: 4, color: 0xdfe6ff });
    };
  },
};

/** There is candy in there. There has to be. */
const pinata: CrashAct = {
  name: 'pinata',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { rope, bat, frills, candy } = prop('pinata');
    const blows = [0.34, 0.48, 0.64];
    const breaks = blows[2];
    const hits = blows.map((at, i) =>
      once(at, () => {
        sparks(0, floor + 2.4, 0, { count: 8 + i * 6, speed: 7 + i * 2, color: 0xffd84d });
      }),
    );
    const burst = once(breaks, () => {
      rig.body.visible = false;
      for (const color of [0xff5c8a, 0x5cc8ff, 0x7dff6a]) {
        sparks(0, floor + 2.4, 0, { count: 10, speed: 12, color });
      }
    });
    return (t) => {
      for (const hit of hits) hit(t);
      const base = landing(t, floor);
      const up = smooth(t, 0.04, 0.22) * 1.6;
      // Every blow makes it swing, less and less.
      const swing = blows.reduce(
        (sum, at, i) =>
          t < at
            ? sum
            : sum + Math.sin((t - at) * 38) * (0.4 + i * 0.12) * (1 - steady(t, at, at + 0.2)),
        0,
      );
      const top = base + MIDDLE + up + 5;
      const [y, z] = [top - Math.cos(swing) * 5, -Math.sin(swing) * 5];
      const whole = t < breaks;
      rope.position.set(0, y + 0.9, z);
      rope.rotation.x = swing;
      rope.position.y += (1 - smooth(t, 0, 0.12)) * 9 + speedUp(t, 0.78, 1) * 14;
      frills.visible = whole;
      frills.position.set(0, y - 0.15, z);
      frills.rotation.x = swing;
      frills.scale.setScalar(Math.max(0.01, pop(t, 0.12, 0.26)));
      const blow = Math.max(...blows.map((at) => pulse(t, at - 0.06, at + 0.05)));
      bat.position.set(
        0.3,
        floor + 1.4,
        4.6 + (1 - smooth(t, 0.12, 0.28)) * 9 + speedUp(t, 0.74, 1) * 12,
      );
      bat.rotation.x = 0.35 - blow * 1.55;
      bat.scale.setScalar(leaving(t));
      flail(rig, t * 0.6, smooth(t, 0.1, 0.24));
      pose(rig, 0, y, z, { turn: [swing, Math.sin(t * 9) * 0.6, 0] });
      burst(t);
      const flown = steady(t, breaks, 0.96);
      candy.forEach((piece, i) => {
        const angle = i * 2.4;
        const far = (1.2 + (i % 4) * 0.8) * flown;
        const [px, pz] = [Math.sin(angle) * far, Math.cos(angle) * far];
        const low = ground(px, pz) + 0.2;
        const fall = floor + 2.4 + flown * (6 + (i % 3) * 2) - flown ** 2 * 19;
        piece.visible = flown > 0;
        piece.position.set(px, Math.max(low, fall), pz);
        piece.rotation.set(flown * i, flown * 7, i);
        piece.scale.setScalar(Math.max(0.01, 1.2 - 1.19 * smooth(t, 0.92, 1)));
      });
      focus.set(0, base + 1.9 - 0.8 * smooth(t, breaks, 0.8), 0);
    };
  },
};

/** The wind is just right today. */
const kite: CrashAct = {
  name: 'kite',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop }) => {
    const { kite: sail, tail, string } = prop('kite');
    return (t) => {
      const base = landing(t, floor);
      const appears = Math.max(0.01, pop(t, 0.02, 0.18));
      const rise = smooth(t, 0.08, 0.4);
      const pulled = speedUp(t, 0.42, 1);
      const swoop = Math.sin(t * 21);
      const size = 1 - smooth(t, 0.92, 1) * 0.97;
      const x = -0.4 - rise * 1.6 - pulled * 13;
      const y = floor + 1.2 + rise * 3.4 + pulled * 9 + swoop * 0.35 * rise;
      const z = Math.sin(t * 15) * 1.3 * rise;
      sail.position.set(x, y, z);
      sail.rotation.set(Math.cos(t * 15) * -0.45 * rise, 0.15 * swoop, 0.25);
      sail.scale.setScalar(appears * size);
      tail.forEach((bow, i) => {
        const late = t - (i + 1) * 0.02;
        bow.position.set(
          x + 0.15 * i,
          y - (1.8 + i * 0.42) * appears * size,
          Math.sin(late * 15) * 1.3 * rise + Math.sin(late * 40) * 0.16 * i * rise,
        );
        bow.rotation.x = Math.sin(late * 40) * 0.6;
        bow.scale.setScalar(appears * size);
      });
      const hang = smooth(t, 0.4, 0.52);
      const [px, py, pz] = [
        -pulled * 12.5,
        base + MIDDLE + hang * 0.35 + pulled * 8.6 + swoop * 0.3 * hang,
        z * 0.6 * hang,
      ];
      rig.arms[0].joint.rotation.z = -2.7 * smooth(t, 0.16, 0.26);
      rig.arms[1].joint.rotation.z = 2.7 * smooth(t, 0.16, 0.26);
      for (const [i, { joint }] of rig.legs.entries()) {
        joint.rotation.x = Math.sin(t * 60 + i * Math.PI) * 0.9 * hang;
      }
      pose(rig, px, py, pz, { turn: [Math.sin(t * 20) * 0.35 * hang, 0, hang * 0.45], size });
      link(string, [px - 0.3 * hang, py + 0.85 * size, pz], [x, y - 0.4, z]);
      string.visible = t > 0.06;
      const look = pulled * watching(t);
      focus.set(-look * 6, base + 1.5 + rise * 0.8 * watching(t) + look * 4, 0);
    };
  },
};

/** A nice souvenir of this planet. */
const snowglobe: CrashAct = {
  name: 'snowglobe',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, flakes } = prop('snowglobe');
    const done = once(0.94, () => {
      sparks(0, floor + 1, 0, { count: 14, speed: 6, color: 0xffffff });
    });
    return (t) => {
      done(t);
      const base = landing(t, floor);
      const near = pop(t, 0.02, 0.24);
      const held = pulse(t, 0.3, 0.68);
      const shake = pulse(t, 0.36, 0.64);
      const size = Math.max(0.01, near * (1 - smooth(t, 0.84, 0.98)));
      const tilt = Math.sin(t * 62) * 0.6 * shake;
      const y = floor + 2.15 * size + held * 1.2 + Math.abs(tilt) * 0.5;
      const z = Math.sin(t * 62 + 0.8) * 0.8 * shake;
      object.position.set(0, y, z);
      object.rotation.x = tilt;
      object.scale.setScalar(size);
      const stir = smooth(t, 0.36, 0.5) * (1 - smooth(t, 0.66, 0.92));
      flakes.forEach((flake, i) => {
        const angle = i * 2.4 + t * (5 + (i % 3) * 5);
        const wide = 0.5 + (i % 5) * 0.27;
        const high = Math.sin(i * 1.7 + t * 12) * 1.1;
        flake.position.set(
          Math.sin(angle) * wide,
          -1.1 + (high + 1.3) * stir,
          Math.cos(angle) * wide,
        );
      });
      const inside = smooth(t, 0.04, 0.22);
      const tumble = smooth(t, 0.4, 0.66) * TURN * 2;
      const stand = base + MIDDLE;
      const seat = y - 0.32 * size;
      flail(rig, t, shake);
      pose(rig, 0, stand + (seat - stand) * inside, z * inside, {
        turn: [tilt + tumble, 0, 0],
        size: Math.max(0.03, 1 - inside * (1 - Math.min(1, size))),
      });
      focus.set(0, base + 1.8, 0);
    };
  },
};

/** One ticket, no brakes. */
const carousel: CrashAct = {
  name: 'carousel',
  seconds: 2.5,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { object, wheel } = prop('carousel');
    const flies = 0.74;
    const laps = TURN * 4 + Math.PI / 2;
    let untilStar = 0;
    return (t, dt) => {
      const base = landing(t, floor);
      const angle = speedUp(t, 0.18, flies) * laps + steady(t, flies, 1) * 7;
      object.position.set(-1.9, ground(-1.9, 0) - 0.02, 0);
      object.scale.setScalar(shown(t, 0.02));
      object.rotation.x = Math.sin(t * 60) * 0.03 * smooth(t, 0.5, 0.7);
      // The horse at +Z has to start where the rider is.
      wheel.rotation.y = angle + Math.PI / 2;
      const on = smooth(t, 0.06, 0.2);
      const ride = Math.min(angle, laps);
      const flown = speedUp(t, flies - 0.03, 1) * (t >= flies ? 1 : 0);
      const x = -1.9 + Math.cos(ride) * 1.9 - flown * 15;
      const z = -Math.sin(ride) * 1.9 - flown * 2;
      const y = base + MIDDLE + on * 1.05 + flown * 11;
      const fast = smooth(t, 0.4, 0.66);
      const straddle = on * (1 - smooth(t, flies, 0.8));
      rig.legs[0].joint.rotation.z = -0.8 * straddle;
      rig.legs[1].joint.rotation.z = 0.8 * straddle;
      if (flown > 0) flail(rig, t);
      else for (const { joint } of rig.arms) joint.rotation.x = 1.4 * on;
      pose(rig, x, y, z, {
        turn: [flown * 13, ride, -fast * 0.5 * (1 - flown)],
        size: 1 - smooth(t, 0.92, 1) * 0.95,
      });
      focus.set(-1.2 * smooth(t, 0.05, 0.3) * watching(t), base + 1.8 + flown * 2 * watching(t), 0);
      untilStar -= dt;
      if (fast === 0 || t > flies || untilStar > 0) return;
      untilStar = 0.07;
      sparks(x, y - 0.5, z, { count: 3, speed: 4, color: 0xffe14d });
    };
  },
};

/** Ooooh. Aaaah. */
const firework: CrashAct = {
  name: 'firework',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { rocket } = prop('firework');
    const [lit, bangs] = [0.42, 0.74];
    const height = 8;
    const shows = [
      { at: bangs, y: 0, colors: [0xff5c8a, 0xffe14d, 0x5cc8ff] },
      { at: 0.8, y: 0.8, colors: [0x7dff6a, 0xffffff] },
      { at: 0.86, y: -0.6, colors: [0xc77dff, 0xffa040] },
    ].map(({ at, y, colors }) =>
      once(at, () => {
        colors.forEach((color, i) => {
          sparks(-1, floor + height + y, i - 1, { count: 26, speed: 9 + i * 4, color });
        });
      }),
    );
    let untilFuse = 0;
    return (t, dt) => {
      const base = landing(t, floor);
      const tied = pop(t, 0.03, 0.2);
      const tremble = Math.sin(t * 190) * 0.05 * pulse(t, 0.26, 0.5);
      const flown = speedUp(t, lit, bangs);
      const y = base + MIDDLE + 0.35 * tied + flown * (height - 1.2);
      const x = -flown + tremble;
      const spin = flown * TURN * 2;
      rocket.position.set(x - 0.6 * Math.cos(spin), y + 0.35, 0.6 * Math.sin(spin));
      rocket.rotation.y = spin;
      rocket.scale.setScalar(Math.max(0.01, tied));
      rocket.visible = t < bangs;
      flail(rig, t, smooth(t, 0.24, lit));
      pose(rig, x, y, 0, { turn: [0, spin, 0] });
      rig.body.visible = t < bangs;
      for (const show of shows) show(t);
      focus.set(0, base + 1.3 + (y - base - 1.2) * 0.75 * watching(t), 0);
      untilFuse -= dt;
      if (t < ENTER || t > bangs || untilFuse > 0) return;
      untilFuse = 0.04;
      sparks(x - 0.6, y - 1, 0, {
        count: t < lit ? 2 : 7,
        speed: t < lit ? 3 : 7,
        color: 0xffb703,
      });
    };
  },
};

export const FAIR_ACTS: readonly CrashAct[] = [train, pinata, kite, snowglobe, carousel, firework];
