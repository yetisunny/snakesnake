/**
 * After a crash it takes this long until someone may choose, once per round: come back as a ghost,
 * or do one big thing to everyone and stay out.
 */
export const GHOST_CHARGE_SECONDS = 6;
/** A new ghost leaves no trail yet, so nobody dies to one that appears right next to them. */
export const GHOST_HARMLESS_SECONDS = 2;
/** How long the trail of a ghost is, in time. */
export const GHOST_TRAIL_SECONDS = 3;
/** Compared to the living. They have to lie in wait, as they can't catch up with anyone. */
export const GHOST_PACE = 0.8;
/** A ghost that goes through a trail gets stuck in it: this slow, until so long afterwards. */
export const SNAG_PACE = 0.35;
export const SNAG_SECONDS = 1.5;
/** Nobody can crash this soon after coming back to life. */
export const REVIVE_SAFE_SECONDS = 2;

/** The big things someone who is out can do. All of them hit everyone alive at once. */
export const CHAOS_KINDS = ['MOON', 'ICE', 'FLIP', 'RUSH', 'QUAKE', 'METEORS', 'LAVA'] as const;
export type ChaosKind = (typeof CHAOS_KINDS)[number];

export interface ChaosInfo {
  name: string;
  hint: string;
  color: number;
  /** How long it works, after the warning. */
  seconds: number;
}

export const CHAOS: Readonly<Record<ChaosKind, ChaosInfo>> = {
  MOON: { name: 'MOON GRAVITY', hint: 'Everyone floats', color: 0xc4a5ff, seconds: 7 },
  ICE: { name: 'ICE AGE', hint: 'Hardly any steering', color: 0x9be8ff, seconds: 5 },
  FLIP: { name: 'MIRROR WORLD', hint: 'Left is right', color: 0xff5fd2, seconds: 5 },
  RUSH: { name: 'FULL SPEED', hint: 'Nobody can slow down', color: 0xffe14d, seconds: 6 },
  QUAKE: { name: 'PLANET QUAKE', hint: 'The ground throws you off', color: 0xffa04d, seconds: 4 },
  METEORS: { name: 'METEOR STORM', hint: 'Watch the sky', color: 0xff7a4d, seconds: 5 },
  LAVA: { name: 'RING OF LAVA', hint: 'Jump over it', color: 0xff4d1f, seconds: 9 },
};

/** Everyone gets this long to prepare, while a sign counts down. */
export const CHAOS_WARNING_SECONDS = 3;

export const MOON_GRAVITY = 0.42;
export const MOON_KICK = 9;
/** Part of the normal steering that is left. */
export const ICE_GRIP = 0.35;
export const RUSH_PACE = 1.55;
/** When the ground jumps during a quake, in seconds from its start, and how hard. */
export const QUAKE_PULSES = [0, 1.3, 2.6] as const;
export const QUAKE_POWER = 11;
