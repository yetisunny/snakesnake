import { easing } from '../sim/math';
import type { FighterRig, Limb } from './fighterRig';

/** What a fighter is doing, as far as it shows. */
export interface Motion {
  /** Steps per second follow from this. 0 stands still. */
  speed: number;
  /** -1 to 1. */
  steer: number;
  /** Upward speed in the air, or null on the ground. */
  climb: number | null;
  thrusting: boolean;
  boosted: boolean;
  /** Arms up. */
  cheering: boolean;
}

/** Turns of the joints, in radians. Positive swings a limb forwards. */
interface Pose {
  legs: [left: number, right: number];
  knees: [left: number, right: number];
  arms: [left: number, right: number];
  elbows: [left: number, right: number];
  /** How far the arms are held away from the body. */
  spread: number;
  pitch: number;
  twist: number;
  lift: number;
}

export const STRIDE = 1.35;
const BLINK_SECONDS = 0.13;

/** Moves the joints of a fighter. Poses blend into each other, so nothing snaps. */
export class FighterAnimation {
  /** Above 1 stretches the body, below 1 flattens it. Returns to 1 by itself. */
  squash = 1;
  private stride = 0;
  private time = Math.random() * 10;
  private lean = 0;
  private gaze = 0;
  private untilBlink = 1 + Math.random() * 3;
  private readonly now: Pose = {
    legs: [0, 0],
    knees: [0, 0],
    arms: [0, 0],
    elbows: [0, 0],
    spread: 0,
    pitch: 0,
    twist: 0,
    lift: 0,
  };

  constructor(private readonly rig: FighterRig) {}

  update(dt: number, motion: Motion): void {
    this.time += dt;
    this.stride += dt * motion.speed * STRIDE;
    const goal = this.poseFor(motion);
    // Running has to keep up with the feet; other poses may take a moment.
    const blend = easing(motion.climb === null && motion.speed > 0 ? 26 : 11, dt);
    const { now } = this;
    for (const joint of ['legs', 'knees', 'arms', 'elbows'] as const) {
      for (const side of [0, 1] as const) {
        now[joint][side] += (goal[joint][side] - now[joint][side]) * blend;
      }
    }
    for (const part of ['spread', 'pitch', 'twist', 'lift'] as const) {
      now[part] += (goal[part] - now[part]) * blend;
    }
    this.lean += (-motion.steer * 0.42 - this.lean) * easing(10, dt);
    this.squash += (1 - this.squash) * easing(12, dt);

    const { body, head, legs, arms } = this.rig;
    const width = 1 / Math.sqrt(Math.max(0.25, this.squash));
    body.scale.set(width, this.squash, width);
    body.rotation.set(now.pitch, now.twist, this.lean);
    body.position.y = now.lift;
    for (const side of [0, 1] as const) {
      bend(legs[side], now.legs[side], now.knees[side]);
      bend(arms[side], now.arms[side], now.elbows[side]);
      arms[side].joint.rotation.z = side === 0 ? -now.spread : now.spread;
    }

    // Eyes go first: the head turns into a corner, and stays level while the body leans.
    const wander = motion.speed > 0 ? 0 : Math.sin(this.time * 0.9) * 0.35;
    this.gaze += (wander - motion.steer * 0.6 - this.gaze) * easing(9, dt);
    head.rotation.set(-now.pitch * 0.6, this.gaze - now.twist, -this.lean * 0.55);
    this.blink(dt);
  }

  private poseFor({ speed, climb, thrusting, boosted, cheering }: Motion): Pose {
    const { time } = this;
    let pose: Pose;
    if (climb !== null) pose = thrusting ? flying(time) : climb > 0 ? rising() : falling(time);
    else if (speed > 0) pose = running(this.stride, boosted);
    else pose = standing(time);
    if (cheering) {
      const wave = Math.sin(time * 14) * 0.25;
      pose.arms = [2.8 + wave, 2.8 - wave];
      pose.elbows = [0.2, 0.2];
      pose.spread = 0.35;
    }
    return pose;
  }

  private blink(dt: number): void {
    this.untilBlink -= dt;
    if (this.untilBlink < -BLINK_SECONDS) this.untilBlink = 1.5 + Math.random() * 3.5;
    for (const eye of this.rig.eyes) eye.scale.y = this.untilBlink < 0 ? 0.15 : 1;
  }
}

function bend({ joint, middle }: Limb, angle: number, middleAngle: number): void {
  joint.rotation.x = angle;
  middle.rotation.x = middleAngle;
}

function running(stride: number, boosted: boolean): Pose {
  const swing = Math.sin(stride);
  const pass = Math.cos(stride);
  const reach = boosted ? 1.15 : 0.9;
  return {
    legs: [swing * reach + 0.15, -swing * reach + 0.15],
    // A knee bends while its leg comes forwards.
    knees: [-0.2 - Math.max(0, pass) * 1.3, -0.2 - Math.max(0, -pass) * 1.3],
    // Boosted fighters throw their arms back.
    arms: boosted ? [-1.1, -1.1] : [-swing * 0.85, swing * 0.85],
    elbows: boosted ? [0.1, 0.1] : [1.2, 1.2],
    spread: boosted ? 0.35 : 0.1,
    pitch: boosted ? -0.34 : -0.14,
    twist: swing * 0.14,
    lift: Math.abs(pass) * 0.08,
  };
}

function rising(): Pose {
  return {
    legs: [1.0, -0.35],
    knees: [-1.4, -0.5],
    arms: [1.7, -0.7],
    elbows: [0.5, 0.5],
    spread: 0.3,
    pitch: 0.08,
    twist: 0,
    lift: 0,
  };
}

/** Legs reach for the ground, arms paddle for balance. */
function falling(time: number): Pose {
  const paddle = Math.sin(time * 13) * 0.35;
  return {
    legs: [0.55, 0.2],
    knees: [-0.5, -0.35],
    arms: [0.4 + paddle, 0.4 - paddle],
    elbows: [0.3, 0.3],
    spread: 1.15,
    pitch: -0.12,
    twist: 0,
    lift: 0,
  };
}

function flying(time: number): Pose {
  const flutter = Math.sin(time * 17) * 0.12;
  return {
    legs: [-0.45 + flutter, -0.45 - flutter],
    knees: [-0.45, -0.45],
    arms: [-0.75, -0.75],
    elbows: [0.25, 0.25],
    spread: 0.45,
    pitch: -0.36,
    twist: flutter * 0.4,
    lift: 0,
  };
}

/** Breathes, shifts its weight, and waves now and then. For the lobby. */
function standing(time: number): Pose {
  const breath = Math.sin(time * 2.4);
  const waving = time % 7 < 1.6;
  return {
    legs: [0.06, -0.06],
    knees: [-0.12, -0.06],
    arms: [breath * 0.07, waving ? 2.7 : -breath * 0.07],
    elbows: [0.3, waving ? 0.35 + Math.sin(time * 13) * 0.45 : 0.3],
    spread: waving ? 0.3 : 0.14,
    pitch: 0,
    twist: Math.sin(time * 1.1) * 0.08,
    lift: breath * 0.02,
  };
}
