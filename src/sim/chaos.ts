import {
  GHOST_PACE,
  ICE_GRIP,
  MOON_GRAVITY,
  QUAKE_PULSES,
  RUSH_PACE,
  type ChaosKind,
} from '../config/ghosts';

/** Something a ghost did to everyone, in a form that can be sent to guests. */
export interface ChaosSetup {
  id: number;
  kind: ChaosKind;
  /** The ghost behind it. */
  slot: number;
  /** Match clock at which it starts to work, and at which it is over. */
  from: number;
  until: number;
}

/** How moving differs from normal at this moment. */
export interface Effects {
  /** These three multiply what is normal. A negative grip steers the other way. */
  gravity: number;
  grip: number;
  pace: number;
}

export const NO_EFFECTS: Effects = { gravity: 1, grip: 1, pace: 1 };
/** Ghosts are slower, but nothing that happens to everyone else happens to them. */
export const GHOST_EFFECTS: Effects = { gravity: 1, grip: 1, pace: GHOST_PACE };

export function effectsAt(clock: number, chaos: Iterable<ChaosSetup>): Effects {
  const effects = { ...NO_EFFECTS };
  for (const { kind, from, until } of chaos) {
    if (clock < from || clock >= until) continue;
    if (kind === 'MOON') effects.gravity *= MOON_GRAVITY;
    else if (kind === 'ICE') effects.grip *= ICE_GRIP;
    else if (kind === 'FLIP') effects.grip *= -1;
    else if (kind === 'RUSH') effects.pace *= RUSH_PACE;
  }
  return effects;
}

/** Match clocks at which something happens to everyone at once. */
export function pulsesOf({ kind, from }: ChaosSetup): number[] {
  return kind === 'QUAKE' ? QUAKE_PULSES.map((after) => from + after) : [from];
}
