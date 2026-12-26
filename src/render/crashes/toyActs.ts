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
import { ENTER, pop, pulse, smooth, speedUp, steady } from './timing';

/** Pop goes the rider. */
const jackbox: CrashAct = {
  name: 'jackbox',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, lid, crank, coils } = prop('jackbox');
    const opens = 0.5;
    const surprise = once(opens, () => {
      sparks(0, floor + 2, 0, { count: 14, speed: 9, color: 0xffe14d });
      sparks(0, floor + 2, 0, { count: 14, speed: 9 });
    });
    return (t) => {
      surprise(t);
      const base = landing(t, floor);
      const size = Math.max(0.01, pop(t, 0, 0.18) * (1 - smooth(t, 0.94, 1)));
      const inside = smooth(t, 0.12, 0.26);
      const open = pop(t, opens - 0.01, opens + 0.06) * (1 - speedUp(t, 0.86, 0.93));
      // Swings to and fro on its spring, less and less.
      const out = pop(t, opens, opens + 0.12) * (1 - smooth(t, 0.8, 0.9));
      const loose = steady(t, opens, 0.82);
      const swing = Math.sin(loose * TURN * 3.5) * (1 - loose) * out;
      const height = 0.75 + out * (2.9 + swing * 0.9);
      const sway = Math.sin(loose * TURN * 2.5) * (1 - loose) * 0.55 * out;
      const nervous = Math.sin(t * 120) * 0.03 * pulse(t, 0.4, opens);
      object.position.set(nervous, floor, 0);
      object.scale.setScalar(size);
      lid.rotation.z = open * 2.2;
      crank.rotation.z = -smooth(t, 0.24, opens) * TURN * 3;
      coils.forEach((coil, i) => {
        const share = i / coils.length;
        coil.visible = out > 0.02;
        coil.position.set(-Math.sin(sway) * height * share, 0.3 + (height - 0.3) * share, 0);
      });
      flail(rig, t * 0.6, out);
      const small = 1 - inside * 0.25;
      const y = base + MIDDLE + (height + 0.5 - MIDDLE) * inside;
      pose(rig, -Math.sin(sway) * height + nervous, y, 0, {
        turn: [0, inside * 1.9, sway],
        size: small * (1 - smooth(t, 0.9, 1) * 0.95),
      });
      focus.set(0, base + 1.3 + out * 1.3, 0);
    };
  },
};

/** Strike! */
const bowling: CrashAct = {
  name: 'bowling',
  seconds: 2.2,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { roller, pins } = prop('bowling');
    const hit = 0.5;
    const spots = pins.map((_, i) => {
      const angle = (i / pins.length) * TURN;
      return { x: Math.sin(angle) * 1.4, z: Math.cos(angle) * 1.4, spin: 4 + ((i * 7) % 5) };
    });
    const strike = once(hit, () => {
      sparks(0, floor + 0.7, 0, { count: 26, speed: 11, color: 0xffffff });
    });
    return (t) => {
      strike(t);
      const base = landing(t, floor);
      const way = steady(t, 0.12, 1) * 2.3 - 1;
      const [bx, bz] = [way * 1.5, way * 12];
      roller.position.set(bx, ground(bx, bz) + 1.25, bz);
      roller.rotation.x = way * 10;
      roller.visible = t > 0.12;
      roller.scale.setScalar(Math.max(0.01, smooth(t, 0.12, 0.2) * (1 - smooth(t, 0.9, 1))));
      const flown = steady(t, hit, 0.98);
      const size = 1 - smooth(t, 0.9, 1);
      pins.forEach((pin, i) => {
        const { x, z, spin } = spots[i];
        const [px, pz] = [x * (1 + flown * 3.2), z * (1 + flown * 2) + flown * 3];
        const high = (flown - flown ** 2) * (12 + spin);
        pin.position.set(px, ground(px, pz) + high + 0.1, pz);
        pin.rotation.set(flown * spin * 2, 0, flown * spin * 1.4);
        pin.scale.setScalar(Math.max(0.01, pop(t, i * 0.02, 0.14 + i * 0.02) * size));
      });
      // Stands as stiff as the others, and hopes for the best.
      const fear = Math.sin(t * 140) * 0.05 * pulse(t, 0.25, hit);
      flail(rig, t, smooth(t, hit, 0.56));
      const high = (flown - flown ** 2) * 20;
      pose(rig, fear - flown * 4.5, base + MIDDLE + high - flown * 0.5, flown * 3, {
        turn: [flown * 12, 0, flown * 8],
        size: 1 - smooth(t, 0.92, 1) * 0.95,
      });
      focus.set(-flown * 1.5, base + 1 + high * 0.35, 0);
    };
  },
};

/** Fore! */
const golf: CrashAct = {
  name: 'golf',
  seconds: 2.2,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { club, tee } = prop('golf');
    const hit = 0.6;
    const smack = once(hit, () => {
      sparks(0, floor + 0.8, 0, { count: 24, speed: 11, color: 0xffffff });
      sparks(0, floor + 0.3, 0, { count: 10, speed: 6, color: 0x58d63c });
    });
    return (t) => {
      smack(t);
      const base = landing(t, floor);
      const aim = Math.sin(steady(t, 0.2, 0.42) * TURN * 2) * 0.16;
      const back = 2.2 * smooth(t, 0.4, 0.54);
      const swing = 4.4 * smooth(t, 0.54, 0.66);
      club.position.set(0.35, floor + 6.5 + (1 - smooth(t, 0, ENTER)) * 12, 0);
      club.position.y += speedUp(t, 0.78, 1) * 14;
      club.rotation.z = aim + back - swing;
      tee.position.y = floor;
      tee.scale.setScalar(Math.max(0.01, pop(t, 0.02, 0.2) * (1 - smooth(t, 0.8, 0.95))));
      const on = 0.45 * smooth(t, 0, 0.2);
      const flown = speedUp(t, hit - 0.05, 1) * (t >= hit ? 1 : 0);
      if (t >= hit) flail(rig, t);
      else rig.head.rotation.y = -1.4 * pulse(t, 0.36, hit);
      const [x, y] = [-flown * 34, base + MIDDLE + on + flown * 17];
      pose(rig, x, y, flown * 5, {
        turn: [flown * 14, 0, flown * 22],
        size: 1 - smooth(t, 0.92, 1) * 0.95,
      });
      focus.set(x * 0.4 * watching(t), base + 1.5 + flown * 6 * watching(t), 0);
    };
  },
};

/** Nobody told them they were the ball. */
const pingpong: CrashAct = {
  name: 'pingpong',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { paddles } = prop('pingpong');
    const [first, last, hits] = [0.2, 0.8, 5];
    const reach = 3;
    let counted = 0;
    return (t) => {
      const base = landing(t, floor);
      const rally = steady(t, first, last) * hits;
      const shot = Math.min(hits - 1, Math.floor(rally));
      const along = rally - shot;
      const side = shot % 2 === 0 ? -1 : 1;
      const serve = smooth(t, 0.04, first);
      // From the middle to one side, and then from side to side.
      const from = shot === 0 ? 0 : -side * reach;
      const smash = speedUp(t, last, 1);
      const z = rally < hits ? from + (side * reach - from) * along : side * reach * (1 - smash);
      const arc = rally < hits ? (along - along ** 2) * 5 : 0;
      const y = base + MIDDLE + serve * 1.2 + arc + smash * 8;
      flail(rig, t, serve);
      pose(rig, -smash * 24, y, z, {
        turn: [t * 26 * serve, 0, smash * 9],
        size: 1 - smooth(t, 0.93, 1) * 0.95,
      });
      paddles.forEach((paddle, i) => {
        const mine = i === 0 ? -1 : 1;
        const near = Math.max(
          ...[1, 2, 3, 4, 5]
            .filter((n) => (n % 2 === 1 ? -1 : 1) === mine)
            .map((n) => pulse(rally, n - 0.35, n + 0.35)),
          rally >= hits && mine === -1 ? 1 - smash * 3 : 0,
        );
        paddle.position.set(0, floor + 1.1, mine * (reach + 1.3 - Math.max(0, near) * 0.6));
        paddle.rotation.x = -mine * (0.35 - Math.max(0, near) * 0.5);
        // The near one would be right in front of the camera at first.
        const start = i === 0 ? 0.02 : 0.24;
        const size = pop(t, start, start + 0.14) * (1 - smooth(t, 0.9, 1));
        paddle.scale.setScalar(Math.max(0.01, size));
      });
      const look = smash * watching(t);
      focus.set(-look * 7, base + 1.7 + look * 3, z * 0.15);
      if (Math.floor(rally) <= counted) return;
      counted = Math.floor(rally);
      sparks(0, y, z, { count: 10, speed: 7, color: 0xffffff });
    };
  },
};

/** Down, up, down, and up again. */
const yoyo: CrashAct = {
  name: 'yoyo',
  seconds: 2.3,
  play: ({ rig, focus, floor, prop }) => {
    const { discs, string } = prop('yoyo');
    const { arms, legs } = rig;
    return (t) => {
      const base = landing(t, floor);
      const curled = smooth(t, 0.04, 0.22);
      const trips = smooth(t, 0.2, 0.8) * 2.5;
      const yank = speedUp(t, 0.8, 1) * 16;
      const high = Math.sin(trips * Math.PI) ** 2 * 4.2;
      const y = base + MIDDLE + 0.3 * curled + high + yank;
      const spin = trips * TURN * 3 + yank;
      for (const side of [0, 1] as const) {
        legs[side].joint.rotation.x = 1.7 * curled;
        legs[side].middle.rotation.x = -1.8 * curled;
        arms[side].joint.rotation.set(1.2 * curled, 0, 0);
      }
      pose(rig, 0, y, 0, { turn: [0, (Math.PI / 2) * curled, spin], size: 1 - curled * 0.15 });
      discs.position.set(0, y, 0);
      discs.rotation.z = spin;
      discs.scale.set(curled + 0.01, curled + 0.01, 3 - curled * 2);
      string.position.set(0, y, 0);
      string.scale.y = Math.max(0.01, curled);
      focus.set(0, base + 1.6 + high * 0.35 + yank * 0.3 * watching(t), 0);
    };
  },
};

/** Missed. Missed again. Got them! */
const moles: CrashAct = {
  name: 'moles',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { holes, hammer } = prop('moles');
    const shows = [
      { z: 2.3, from: 0.24, until: 0.42, blow: 0.42 },
      { z: -2.3, from: 0.44, until: 0.6, blow: 0.6 },
      { z: 0, from: 0.62, until: 1.1, blow: 0.76 },
    ];
    const blows = shows.map(({ z, blow }, i) =>
      once(blow, () => {
        sparks(0, floor + 0.3, z, {
          count: i === 2 ? 28 : 12,
          speed: i === 2 ? 10 : 6,
          color: i === 2 ? 0xffe14d : DIRT,
        });
      }),
    );
    return (t) => {
      for (const blow of blows) blow(t);
      const base = landing(t, floor);
      const size = Math.max(0.01, pop(t, 0, 0.14) * (1 - smooth(t, 0.93, 1)));
      for (const hole of holes) {
        hole.position.y = floor;
        hole.scale.setScalar(size);
      }
      const now = shows.find(({ until }) => t < until) ?? shows[2];
      const next = t < 0.42 ? shows[0] : t < 0.6 ? shows[1] : shows[2];
      const before = next === shows[0] ? next : next === shows[1] ? shows[0] : shows[1];
      // The hammer always goes to where someone was.
      const move = smooth(t, before.blow + 0.03, next.blow - 0.05);
      const down = Math.max(...shows.map(({ blow }) => pulse(t, blow - 0.05, blow + 0.09)));
      hammer.position.set(
        -3.4 - (1 - smooth(t, 0.08, 0.26)) * 9,
        floor + 1.1,
        before.z + (next.z - before.z) * move,
      );
      hammer.rotation.z = 1.15 * (1 - down) + speedUp(t, 0.86, 1) * 0.6;
      hammer.scale.setScalar(Math.max(0.01, size));

      const sinks = 1 - smooth(t, 0.06, 0.2);
      const gone = now === shows[2] ? 0 : smooth(t, now.until - 0.06, now.until - 0.01);
      const up = t < 0.24 ? sinks : pop(t, now.from, now.from + 0.07) * (1 - gone);
      const flat = smooth(t, 0.75, 0.77);
      rig.head.rotation.y = Math.sin(t * 50) * 0.7 * (1 - flat);
      flail(rig, t, up * 0.5 * (1 - flat));
      rig.body.visible = up > 0.02;
      const z = t < 0.22 ? 0 : now.z;
      if (flat > 0) flatten(rig, 0, floor + 0.2, 0, flat);
      else pose(rig, 0, base + MIDDLE - (1 - up) * 1.9, z, { size: 0.35 + 0.65 * up });
      focus.set(0, base + 1.1, 0);
    };
  },
};

/** What goes down on one side. */
const seesaw: CrashAct = {
  name: 'seesaw',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, plank, pig } = prop('seesaw');
    const hit = 0.44;
    const half = 2.8;
    const thud = once(hit, () => {
      sparks(0, floor + 0.3, -half * 2, { count: 18, speed: 8, color: DIRT });
    });
    const splat = once(0.95, () => {
      sparks(0, floor + 0.2, 0, { count: 22, speed: 9 });
    });
    return (t) => {
      thud(t);
      splat(t);
      const base = landing(t, floor);
      const size = Math.max(0.01, pop(t, 0.02, 0.2) * (1 - smooth(t, 0.96, 1)));
      const tilt = 0.27 - 0.54 * smooth(t, hit - 0.01, hit + 0.05);
      object.position.set(0, floor, -half);
      object.scale.setScalar(size);
      plank.position.y = 0.9;
      plank.rotation.x = tilt;
      const side = (y: number) => 0.9 + y;
      const seat = side(Math.sin(tilt) * half);
      pig.position.set(0, 0, -half);
      pig.position.y = seat + (1 - speedUp(t, 0.16, hit)) * 14 + 0.1;
      pig.rotation.y = (1 - smooth(t, 0.16, hit)) * 5;
      const jolly = 0.2 * pulse(t, hit, hit + 0.12);
      pig.scale.set(1 + jolly, 1 - jolly, 1 + jolly);

      const flown = steady(t, hit + 0.01, 0.95);
      const high = (flown - flown ** 2) * 34;
      const on = smooth(t, 0.02, 0.18) * 0.2;
      const flat = smooth(t, 0.94, 0.96);
      flail(rig, t, smooth(t, hit, 0.52));
      rig.head.rotation.x = 0.5 * pulse(t, 0.2, hit);
      if (flat > 0) flatten(rig, 0, floor, 0, flat);
      else pose(rig, 0, base + MIDDLE + on + high, 0, { turn: [flown * TURN * 2, 0, 0] });
      focus.set(0, base + 1.3 + high * 0.55, -0.9 * smooth(t, 0, 0.3));
    };
  },
};

export const TOY_ACTS: readonly CrashAct[] = [
  jackbox,
  bowling,
  golf,
  pingpong,
  yoyo,
  moles,
  seesaw,
];
