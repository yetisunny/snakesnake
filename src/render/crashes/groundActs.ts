import { ENTER, EXIT, pop, pulse, smooth, speedUp, steady } from './timing';
import { DIRT, flail, landing, MIDDLE, once, pose, TURN, type CrashAct } from './scenery';

/** A big hand comes up, takes a rider and goes back to bed. */
const hand: CrashAct = {
  name: 'hand',
  seconds: 2.2,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, fingers } = prop('hand');
    const appear = once(0.08, () => {
      sparks(0, floor, 0.8, { count: 14, speed: 7, color: DIRT });
    });
    const leave = once(0.9, () => {
      sparks(0, floor, 0.4, { count: 14, speed: 7, color: DIRT });
    });
    return (t) => {
      appear(t);
      leave(t);
      const base = landing(t, floor);
      const up = pop(t, 0.06, ENTER);
      const grip = smooth(t, 0.34, 0.46);
      const down = speedUp(t, 0.6, 0.94);
      const shake = Math.sin(t * 70) * 0.12 * pulse(t, 0.44, 0.62);
      const sunk = down * 5.2;
      object.position.set(shake, floor - (1 - up) * 5 - 0.9 - sunk, 0.75 - grip * 0.15);
      fingers.forEach((finger, i) => {
        finger.rotation.x = -0.15 - grip * 1.75 + Math.sin(t * 18 + i) * 0.12 * (1 - grip);
      });
      flail(rig, t, smooth(t, 0.36, 0.5));
      pose(rig, shake, base + MIDDLE + grip * 0.5 - sunk, 0);
      rig.body.visible = down < 1;
      object.visible = down < 1;
      focus.set(0, base + 1.3, 0);
    };
  },
};

/** Lifted by a jet of water, which then stops. */
const geyser: CrashAct = {
  name: 'geyser',
  seconds: 2.1,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object: water } = prop('geyser');
    let untilDrops = 0;
    return (t, dt) => {
      const rumble = Math.sin(t * 150) * 0.05 * pulse(t, 0, 0.2);
      const jet = smooth(t, 0.12, 0.4) * (1 - speedUp(t, EXIT - 0.04, 0.86));
      const bob = Math.sin(t * 34) * 0.35 * smooth(t, 0.35, 0.45);
      const height = Math.max(0.01, jet * 6.2 + bob * jet);
      const thrown = steady(t, EXIT - 0.04, 1);
      const base = landing(t, floor);
      const top = floor + 6.2 + MIDDLE;
      const y =
        thrown > 0
          ? top + thrown * 5 - thrown ** 2 * (top - floor + 5)
          : base + height * smooth(t, 0.1, 0.2) + MIDDLE;
      const x = -thrown * 6;
      water.position.set(0, floor, 0);
      water.scale.set(1 + bob * 0.3, height, 1 - bob * 0.3);
      water.visible = jet > 0.01;
      flail(rig, t, smooth(t, 0.12, 0.25));
      const lying = smooth(t, 0.15, 0.35);
      pose(rig, x + rumble, y, 0, {
        turn: [lying * 1.4 + thrown * 7, steady(t, 0.2, 1) * TURN * 1.5, 0],
        size: 1 - smooth(t, 0.94, 1) * 0.9,
      });
      focus.set(x * 0.5, floor + (y - floor) * 0.7, 0);
      untilDrops -= dt;
      if (jet < 0.2 || untilDrops > 0) return;
      untilDrops = 0.07;
      sparks(0, floor + height, 0, { count: 4, speed: 6, color: 0x9fe0ff });
    };
  },
};

/** The ground opens. It takes a moment before anyone notices. */
const trapdoor: CrashAct = {
  name: 'trapdoor',
  seconds: 2,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, hole, flaps } = prop('trapdoor');
    const { head, legs } = rig;
    const shut = once(0.88, () => {
      sparks(0, floor, 0, { count: 12, speed: 5, color: DIRT });
    });
    return (t) => {
      shut(t);
      const size = Math.max(0.01, pop(t, 0.02, 0.2) * (1 - smooth(t, 0.92, 1)));
      const open = pop(t, 0.22, 0.34) * (1 - speedUp(t, 0.74, 0.88));
      const fallen = speedUp(t, 0.52, 0.72);
      const running = smooth(t, 0.26, 0.34) * (1 - smooth(t, 0.42, 0.5));
      object.position.y = floor;
      object.scale.set(size, 1, size);
      hole.visible = open > 0.02;
      flaps.forEach((flap, i) => {
        flap.rotation.z = (i === 0 ? 1 : -1) * open * 2.3;
      });
      // First the legs, then a look at the camera, and then down.
      for (const side of [0, 1] as const) {
        legs[side].joint.rotation.x = Math.sin(t * 90 + side * Math.PI) * 1.1 * running;
      }
      head.rotation.y = -1.7 * smooth(t, 0.42, 0.49);
      if (t > 0.5) flail(rig, t, smooth(t, 0.5, 0.56));
      const base = landing(t, floor);
      pose(rig, 0, base + MIDDLE + 0.16 * size - fallen * 2.6, 0, { size: 1 - fallen * 0.8 });
      rig.body.visible = fallen < 1;
      focus.set(0, base + 0.8, 0);
    };
  },
};

/** Who said there are no sharks in the ground? */
const shark: CrashAct = {
  name: 'shark',
  seconds: 2.4,
  play: ({ rig, focus, floor, ground, prop, sparks }) => {
    const { fin, upper } = prop('shark');
    const { body, head } = rig;
    const bite = 0.68;
    const jump = once(0.56, () => {
      sparks(0, floor, 0, { count: 18, speed: 9, color: DIRT });
    });
    const eat = once(bite, () => {
      body.visible = false;
    });
    const dive = once(0.92, () => {
      sparks(0, floor, 0, { count: 14, speed: 7, color: DIRT });
    });
    return (t) => {
      const base = landing(t, floor);
      const angle = 0.6 + smooth(t, 0, 0.54) * TURN * 1.4;
      const radius = 3.3 - 2.4 * smooth(t, 0.4, 0.54);
      const [x, z] = [Math.sin(angle) * radius, Math.cos(angle) * radius];
      const shown = pop(t, 0, 0.14) * (1 - smooth(t, 0.48, 0.55));
      fin.position.set(x, ground(x, z) - 1.2 + shown * 1.1, z);
      fin.rotation.y = angle;
      fin.visible = shown > 0;
      const out = smooth(t, 0.55, bite + 0.02) - speedUp(t, 0.76, 0.96);
      upper.position.set(0, floor - 3.4 + out * 3.8, 0);
      upper.rotation.y = t * 1.5 - 1.2;
      upper.scale.setScalar(1.15);
      upper.visible = t > 0.54 && t < 0.97;
      // Looks around for it, and then jumps, right into its mouth.
      head.rotation.y = Math.sin(t * 14) * 0.9 * pulse(t, 0.05, 0.55);
      const fear = Math.sin(t * 150) * 0.05 * pulse(t, 0.25, 0.6);
      flail(rig, t, smooth(t, 0.5, 0.58));
      pose(rig, fear, base + MIDDLE + 0.7 * pulse(t, 0.52, 0.76), 0);
      focus.set(0, floor * smooth(t, 0, 0.2) + 1 + out * 0.6, 0);
      jump(t);
      eat(t);
      dive(t);
    };
  },
};

/** Loaded, aimed, and gone. */
const cannon: CrashAct = {
  name: 'cannon',
  seconds: 2.4,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, barrel } = prop('cannon');
    const fire = 0.66;
    const [aim, power] = [0.85, 34];
    const [dx, dy] = [-Math.sin(aim), Math.cos(aim)];
    const shot = once(fire, () => {
      const [x, y] = [dx * 2.4, floor + 0.9 + dy * 2.4];
      sparks(x, y, 0, { count: 22, speed: 12, color: 0xffb703 });
      sparks(x, y, 0, { count: 14, speed: 8, color: 0xffffff });
    });
    return (t) => {
      shot(t);
      const size = Math.max(0.01, pop(t, 0.02, ENTER) * (1 - smooth(t, 0.9, 1)));
      const tilt = aim * smooth(t, 0.38, 0.52);
      const squeeze = pulse(t, 0.52, fire);
      const kick = pulse(t, fire, fire + 0.16);
      object.position.set(kick * 0.7, floor, 0);
      object.scale.setScalar(size);
      barrel.rotation.z = tilt;
      barrel.scale.set(1 + squeeze * 0.25, 1 - squeeze * 0.25 + kick * 0.2, 1 + squeeze * 0.25);

      // Hops up, and drops into the barrel until only the head sticks out.
      const loaded = speedUp(t, 0.18, 0.36);
      const hop = 3.2 * smooth(t, 0, 0.16);
      const flown = speedUp(t, fire - 0.06, 1.05) * power * (t >= fire ? 1 : 0);
      const along = 2.0 - squeeze * 0.5 + flown;
      const inside = { x: -Math.sin(tilt) * along, y: floor + 0.9 + Math.cos(tilt) * along };
      const above = MIDDLE + hop + floor * smooth(t, 0, 0.16);
      if (t > fire) flail(rig, t);
      pose(rig, inside.x * loaded, above + (inside.y - above) * loaded, 0, {
        turn: [flown * 0.35, 0, tilt],
        size: 1 - smooth(t, 0.9, 1) * 0.9,
      });
      const chase = 0.55 * smooth(t, fire, 1);
      const rest = floor * smooth(t, 0, 0.25) + MIDDLE + 0.85 * smooth(t, 0, 0.25);
      focus.set(inside.x * chase, rest + (inside.y - rest) * chase, 0);
    };
  },
};

/** The snake that all of this is named after. */
const snake: CrashAct = {
  name: 'snake',
  seconds: 2.3,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { head, links } = prop('snake');
    const radius = 2.1;
    /** On an arc out of the ground, and down onto the rider. */
    const at = (way: number) => {
      const angle = way * Math.PI;
      const deep = way < 0 ? way * 7 : way > 1 ? (1 - way) * 7 : 0;
      const turn = Math.min(Math.PI, Math.max(0, angle));
      return {
        x: -radius - Math.cos(turn) * radius,
        y: floor + Math.sin(turn) * radius * 1.7 + deep,
        turn: -turn,
      };
    };
    const appear = once(0.12, () => {
      sparks(-2 * radius, floor, 0, { count: 16, speed: 8, color: DIRT });
    });
    const gulp = once(0.58, () => {
      rig.body.visible = false;
      sparks(0, floor + 1, 0, { count: 14, speed: 6 });
    });
    return (t) => {
      appear(t);
      gulp(t);
      const way = -0.45 + 1.4 * smooth(t, 0, 0.6) + 1.7 * speedUp(t, 0.58, 1);
      const place = at(way);
      head.position.set(place.x, place.y, 0);
      head.rotation.z = place.turn;
      head.visible = way > -0.2 && way < 1.4;
      links.forEach((link, i) => {
        const behind = way - (i + 1) * 0.13;
        const spot = at(behind);
        link.position.set(spot.x, spot.y, Math.sin(t * 16 - i * 0.7) * 0.16);
        link.visible = behind > -0.2 && behind < 1.3;
        // Something rather big goes through.
        link.scale.setScalar(1 + 0.45 * pulse(t, 0.56 + i * 0.03, 0.72 + i * 0.03));
      });
      const base = landing(t, floor);
      const fear = Math.sin(t * 150) * 0.05 * smooth(t, 0.2, 0.4);
      rig.head.rotation.set(0.5 * smooth(t, 0.2, 0.4), 0, 0);
      flail(rig, t, smooth(t, 0.42, 0.52));
      pose(rig, fear, base + MIDDLE, 0);
      focus.set(-1.1 * smooth(t, 0, 0.3), base + 1.5, 0);
    };
  },
};

export const GROUND_ACTS: readonly CrashAct[] = [hand, geyser, trapdoor, shark, cannon, snake];
