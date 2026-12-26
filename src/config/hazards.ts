/** Dangers on the ground during a meteor storm and a ring of lava. */
export const HAZARD_KINDS = ['METEOR', 'LAVA'] as const;
export type HazardKind = (typeof HAZARD_KINDS)[number];

/** Seconds between two meteors of a storm. */
export const METEOR_INTERVAL = 0.3;
export const METEORS = 16;
export const METEOR_RADIUS = 6;
export const METEOR_POWER = 10;
/** A meteor hits everyone up to this height. */
export const METEOR_REACH = 4;
/** How long the scorched ground stays visible. */
export const METEOR_SECONDS = 0.7;

/** Half the width of the lava, and how high it stands. A normal jump clears it easily. */
export const LAVA_HALF_WIDTH = 0.8;
export const LAVA_HEIGHT = 0.6;

/** One storm, and a ring around each planet. */
export const MAX_HAZARDS = 24;
