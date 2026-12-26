import { clamp } from '../../sim/math';

/**
 * Every crash has the same rhythm, so that they all feel like part of one game:
 * first the hit, which is the same for everyone, and then a story from 0 to 1.
 * In a story, something arrives before ENTER, and everything leaves after EXIT.
 */
export const HIT_SECONDS = 0.35;
export const ENTER = 0.28;
export const EXIT = 0.72;

/** From 0 to 1 between two moments, at a steady speed. */
export const steady = (t: number, from: number, to: number) =>
  clamp((t - from) / (to - from), 0, 1);

/** The one curve that everything moves along: a soft start and a soft end. */
export const smooth = (t: number, from = 0, to = 1) => {
  const p = steady(t, from, to);
  return p * p * (3 - 2 * p);
};
/** The first half of that curve, for falling and for flying off. */
export const speedUp = (t: number, from: number, to: number) => steady(t, from, to) ** 2;
/** Goes a little too far and comes back, for things that pop up. */
export const pop = (t: number, from: number, to: number) => {
  const rest = steady(t, from, to) - 1;
  return 1 + 2.7 * rest ** 3 + 1.7 * rest ** 2;
};
/** From 0 to 1 and back, and exactly 0 outside of that. */
export const pulse = (t: number, from: number, to: number) =>
  t <= from || t >= to ? 0 : Math.sin(steady(t, from, to) * Math.PI);

/** Where a story is, after this share of its time. A little slower at both ends. */
export const storyAt = (share: number) => share + 0.55 * (smooth(share) - share);
