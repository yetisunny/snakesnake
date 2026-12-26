import { flail, landing, MIDDLE, once, pose, watching, TURN, type CrashAct } from './scenery';
import { ENTER, EXIT, pop, pulse, smooth, speedUp } from './timing';

/** This planet was due for a cleaning. */
const vacuum: CrashAct = {
  name: 'vacuum',
  seconds: 2.2,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, nozzle, hose } = prop('vacuum');
    const inside = 0.64;
    const gulp = once(inside, () => {
      rig.body.visible = false;
      sparks(0, floor + 3.4, 0, { count: 12, speed: 5 });
    });
    return (t) => {
      const base = landing(t, floor);
      const down = smooth(t, 0, ENTER);
      const search = Math.sin(t * 24) * 0.9 * pulse(t, 0.12, 0.42);
      const away = speedUp(t, 0.8, 1);
      const purr = Math.sin(t * 210) * 0.04;
      object.position.set(purr - away * 5, floor + 3.3 + (1 - down) * 11 + away * 13, search);
      object.rotation.z = away * 0.3;
      nozzle.scale.y = 1 + 0.3 * pulse(t, inside - 0.02, inside + 0.1);
      hose.forEach((part, i) => {
        // The bump that goes up is a rider.
        const bump = pulse(t, inside + i * 0.018, inside + 0.09 + i * 0.018);
        part.scale.set(1 + bump * 0.8, 1, 1 + bump * 0.8);
        part.position.z = Math.sin(i * 0.5 + t * 6) * 0.08 * i;
      });
      const pull = smooth(t, 0.34, 0.56);
      const up = speedUp(t, 0.46, inside);
      flail(rig, t, pull);
      pose(rig, purr * 3 * pull, base + MIDDLE + pull * 0.6 + up * 2.2, search * pull * 0.4, {
        turn: [0, up * 5, Math.sin(t * 60) * 0.1 * pull],
        size: [1 - pull * 0.35 - up * 0.3, 1 + pull * 0.45, 1 - pull * 0.35 - up * 0.3],
      });
      gulp(t);
      focus.set(0, base + 1 + 1.1 * down, 0);
    };
  },
};

/** Whoever draws all of this has changed their mind. */
const eraser: CrashAct = {
  name: 'eraser',
  seconds: 2.2,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object } = prop('eraser');
    let untilCrumbs = 0;
    return (t, dt) => {
      const base = landing(t, floor);
      const rubbed = smooth(t, 0.32, 0.74);
      const height = 1.7 * (1 - rubbed);
      const busy = pulse(t, 0.28, 0.8);
      const rub = Math.sin(t * 72) * 0.75 * busy;
      const away = speedUp(t, 0.78, 1);
      object.position.set(
        0,
        floor + height + 0.05 + (1 - smooth(t, 0, ENTER)) * 12 + away * 14,
        rub,
      );
      object.rotation.set(rub * 0.22, 0, 0.25);
      rig.head.rotation.x = 0.6 * pulse(t, 0.04, 0.34);
      flail(rig, t, smooth(t, 0.26, 0.36));
      const left = Math.max(0.01, 1 - rubbed);
      pose(rig, 0, base + MIDDLE * left, rub * 0.12, { size: [1 + rubbed * 0.2, left, 1] });
      rig.body.visible = rubbed < 0.99;
      focus.set(0, base + 1.2, 0);
      untilCrumbs -= dt;
      if (busy < 0.3 || rubbed === 1 || untilCrumbs > 0) return;
      untilCrumbs = 0.07;
      sparks(0, floor + height, rub, { count: 4, speed: 4, color: 0xff8fc0 });
    };
  },
};

/** Stuck. Pull harder! */
const plunger: CrashAct = {
  name: 'plunger',
  seconds: 2.3,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, cup } = prop('plunger');
    const loose = 0.76;
    const plop = once(ENTER, () => {
      sparks(0, floor + 1.6, 0, { count: 12, speed: 6, color: 0xffffff });
    });
    const free = once(loose, () => {
      sparks(0, floor + 0.2, 0, { count: 22, speed: 9 });
    });
    return (t) => {
      plop(t);
      free(t);
      const base = landing(t, floor);
      const squash = pulse(t, ENTER - 0.02, ENTER + 0.1) * 0.45;
      // Three pulls, each one longer.
      const pull = Math.max(
        pulse(t, 0.4, 0.5) * 0.4,
        pulse(t, 0.51, 0.62) * 0.75,
        t < loose ? smooth(t, 0.63, loose) * 1.3 : 1.3 * (1 - smooth(t, loose, 0.82)),
      );
      const up = speedUp(t, loose, 1) * 17;
      const tall = 1 + pull - squash;
      const thin = 1 / Math.sqrt(Math.max(0.4, tall));
      flail(rig, t, smooth(t, 0.36, 0.44) * (0.35 + (up > 0 ? 0.65 : 0)));
      pose(rig, 0, base + MIDDLE * tall + up, 0, {
        turn: [0, up * 0.5, 0],
        size: [thin, tall, thin],
      });
      const wobble = Math.sin(t * 90) * 0.04 * pull;
      object.position.set(
        wobble,
        base + 1.55 * tall + up + (1 - speedUp(t, 0, ENTER)) * 14 - 0.12,
        0,
      );
      cup.scale.set(
        1 + squash * 0.6 - pull * 0.12,
        1 - squash * 0.7 + pull * 0.35,
        1 + squash * 0.6,
      );
      focus.set(0, base + 1.3 + pull * 0.4 + up * 0.35 * watching(t), 0);
    };
  },
};

/** Please put the lid down afterwards. */
const toilet: CrashAct = {
  name: 'toilet',
  seconds: 2.5,
  play: ({ rig, focus, floor, prop, sparks }) => {
    const { object, lid, handle } = prop('toilet');
    const slam = once(0.82, () => {
      sparks(0, floor + 1.4, 0, { count: 18, speed: 6, color: 0x5cc8ff });
    });
    let untilDrops = 0;
    return (t, dt) => {
      slam(t);
      const base = landing(t, floor);
      const size = Math.max(0.01, pop(t, 0, 0.2) * (1 - smooth(t, 0.94, 1)));
      const shake = Math.sin(t * 130) * 0.04 * pulse(t, 0.42, 0.8);
      object.position.set(shake, floor, 0);
      object.scale.set(size, size * (1 + 0.12 * pulse(t, 0.8, 0.9)), size);
      lid.rotation.z = 1.75 * (1 - speedUp(t, EXIT + 0.02, 0.82));
      handle.rotation.x = 0.9 * pulse(t, 0.34, 0.48);
      // Takes a seat first.
      const seated = smooth(t, 0.04, 0.22);
      const flush = speedUp(t, 0.42, 0.74);
      const round = flush * TURN * 5;
      const wide = 0.45 * pulse(t, 0.42, 0.74);
      rig.legs[0].joint.rotation.x = 1.4 * seated * (1 - flush);
      rig.legs[1].joint.rotation.x = 1.4 * seated * (1 - flush);
      rig.arms[0].joint.rotation.z = -2.6 * smooth(t, 0.42, 0.5);
      rig.arms[1].joint.rotation.z = 2.6 * smooth(t, 0.42, 0.5);
      pose(
        rig,
        Math.sin(round) * wide + shake,
        base + MIDDLE + seated * 0.95 - flush * 1.5,
        Math.cos(round) * wide - wide,
        { turn: [0, -seated * (Math.PI / 2) + round * 1.5, 0], size: 1 - flush * 0.85 },
      );
      rig.body.visible = flush < 1;
      focus.set(0, base + 1.4, 0);
      untilDrops -= dt;
      if (flush === 0 || flush === 1 || untilDrops > 0) return;
      untilDrops = 0.07;
      sparks(0, floor + 1.3, 0, { count: 4, speed: 5, color: 0x5cc8ff });
    };
  },
};

export const HOUSE_ACTS: readonly CrashAct[] = [vacuum, eraser, plunger, toilet];
