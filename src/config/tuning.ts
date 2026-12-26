/** The simulation always advances in steps of this many seconds, on every device. */
export const TICK = 1 / 60;

/** Longest slice of real time one frame may simulate, so a stall doesn't fast-forward the match. */
export const MAX_FRAME = 0.1;

/** The countdown starts at this number. */
export const COUNT_FROM = 3;
/** Every number is shown equally long. Must fit the animation of .count in motion.css. */
export const COUNT_SECONDS = 0.6;
/** Before the first number, so that a slow first frame doesn't cut it short. */
export const COUNT_LEAD_SECONDS = 0.2;
/** Nobody can crash during the first moments of a round. */
export const GRACE_SECONDS = 0.8;
export const HIT_STOP_SECONDS = 0.065;
export const SLOW_MOTION_SECONDS = 0.85;
export const SLOW_MOTION_SPEED = 0.25;

/** Multiplies the gravity of every planet. */
export const GRAVITY_SCALE = 1.5;

export const TRAIL_RADIUS = 0.28;
/** Distance between two trail points. */
export const TRAIL_STEP = 0.4;
/** Height of the trail above the rider's feet. */
export const TRAIL_HEIGHT = 0.56;
export const TRAIL_FADE_SECONDS = 15;
export const TRAIL_MAX_POINTS = 24_000;

/** The jetpack lifts less and less towards this height, and not at all above it. */
export const JET_CEILING = 8;
/** Pull towards the centre for each unit beyond the leash of an arena. */
export const LEASH_PULL = 3;
/** Percentage from which every fuel gauge turns red. */
export const LOW_FUEL = 22;
/** Seconds on the ground before the jetpack starts to refill. */
export const FUEL_RECHARGE_DELAY = 1.05;
/** Holding jump this long in the air fires the jetpack. */
export const MIDAIR_HOLD_DELAY = 0.16;
/** Fuel gained when another planet's gravity captures a rider. */
export const CAPTURE_FUEL = 35;
export const CAPTURE_FUEL_COOLDOWN = 2;

/** A rider's body, as a capsule along their up axis. */
export const BODY_LOW = 0.16;
export const BODY_HIGH = 1.28;
export const TRAIL_HIT_DISTANCE = 0.52;
export const HEAD_ON_DISTANCE = 0.94;
/** A rider can't hit this many of their own newest trail segments. */
export const OWN_TRAIL_SKIP = 16;
export const CALLOUT_COOLDOWN = 0.85;
