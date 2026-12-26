import type { ArenaKey } from '../config/arenas';

export interface Rules {
  ownTrail: 'FATAL' | 'SAFE';
  fuel: 'RECHARGE' | 'FINITE';
  trails: 'INFINITE' | 'FADING';
  powerUps: 'ON' | 'OFF';
  /** Points that win the match, or 0 to play on without end. */
  target: Target;
}

export const TARGETS = [15, 25, 50, 0] as const;
export type Target = (typeof TARGETS)[number];

export const DEFAULT_RULES: Readonly<Rules> = {
  ownTrail: 'FATAL',
  fuel: 'RECHARGE',
  trails: 'INFINITE',
  powerUps: 'ON',
  target: 25,
};

/** For whoever leads the match, and for whoever is last. */
export const HATS = ['CROWN', 'CONE'] as const;
export type Hat = (typeof HATS)[number];

export interface EntrantSetup {
  slot: number;
  name: string;
  /** Index into FIGHTERS. */
  fighter: number;
  /** Only for show. */
  hat: Hat | null;
}

/** Everything needed to start the same round on any device. */
export interface RoundSetup {
  round: number;
  arena: ArenaKey;
  rules: Rules;
  entrants: EntrantSetup[];
}
