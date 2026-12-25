/** What someone who is out can do to the ground. */
export const HAZARD_KINDS = ['SPIKE', 'HOLE', 'LAVA', 'ICE', 'PAD', 'METEOR'] as const;
export type HazardKind = (typeof HAZARD_KINDS)[number];

export interface HazardInfo {
  name: string;
  hint: string;
  /** For the news: "Ana opened a hole". */
  deed: string;
  color: number;
  /** Size on the ground. For lava, half the width of the crack. */
  radius: number;
  /** How long it works, after the warning. */
  seconds: number;
}

export const HAZARDS: Readonly<Record<HazardKind, HazardInfo>> = {
  SPIKE: {
    name: 'SPIKE',
    hint: 'Steer around it or jump over it',
    deed: 'raised a spike',
    color: 0xff4d6d,
    radius: 1,
    seconds: 8,
  },
  HOLE: {
    name: 'HOLE',
    hint: 'Swallows whoever rides into it',
    deed: 'opened a hole',
    color: 0xb84dff,
    radius: 1.9,
    seconds: 8,
  },
  LAVA: {
    name: 'LAVA',
    hint: 'A long crack across the path',
    deed: 'cracked the ground open',
    color: 0xff7a1a,
    radius: 0.7,
    seconds: 6,
  },
  ICE: {
    name: 'ICE',
    hint: 'Hardly any steering on it',
    deed: 'froze the ground',
    color: 0x9be8ff,
    radius: 3.8,
    seconds: 10,
  },
  PAD: {
    name: 'LAUNCH',
    hint: 'Shoots riders into the air',
    deed: 'placed a launch pad',
    color: 0x4ade80,
    radius: 1.6,
    seconds: 10,
  },
  METEOR: {
    name: 'METEOR',
    hint: 'Throws everyone nearby off course',
    deed: 'called a meteor',
    color: 0xffd23f,
    radius: 4.8,
    seconds: 0.7,
  },
};

/** Between two hazards of the same person. */
export const HAZARD_CHARGE_SECONDS = 10;
/** The ground glows this long before anything happens. */
export const HAZARD_WARNING_SECONDS = 1.5;
/** Enough for five people who are out, each with one that is ending and one that is coming. */
export const MAX_HAZARDS = 12;

/** Free ground between the edge of a new hazard and every rider. */
export const HAZARD_RIDER_GAP = 3;

export const SPIKE_HEIGHT = 2.1;
export const LAVA_HALF_LENGTH = 7;
/** Part of the normal steering that is left on ice. */
export const ICE_GRIP = 0.18;
/** Upward speed from a launch pad, for a fighter with normal gravity. */
export const PAD_POWER = 18;
export const METEOR_POWER = 9;
