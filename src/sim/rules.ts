import type { ArenaKey } from '../config/arenas';

export interface Rules {
  ownTrail: 'FATAL' | 'SAFE';
  fuel: 'RECHARGE' | 'FINITE';
  trails: 'INFINITE' | 'FADING';
}

export const DEFAULT_RULES: Readonly<Rules> = {
  ownTrail: 'FATAL',
  fuel: 'RECHARGE',
  trails: 'INFINITE',
};

export interface EntrantSetup {
  slot: number;
  name: string;
  /** Index into FIGHTERS. */
  fighter: number;
}

/** Everything needed to start the same round on any device. */
export interface RoundSetup {
  round: number;
  arena: ArenaKey;
  rules: Rules;
  entrants: EntrantSetup[];
}
