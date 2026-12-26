export type FighterId = 'strider' | 'viper' | 'hopper' | 'titan' | 'mantis' | 'astro';

export interface Fighter {
  id: FighterId;
  name: string;
  runSpeed: number;
  turnSpeed: number;
  jumpPower: number;
  /** Below 1 the fighter falls slower than normal. */
  gravityScale: number;
  jetPower: number;
  /** The jetpack doesn't lift anyone faster than this, and less high up. A jump may be faster for a moment. */
  jetMaxRise: number;
  /** Percent of the tank per second. */
  fuelDrain: number;
  fuelRecharge: number;
  /** Lobby stat bars, 0 to 10. */
  stats: { speed: number; turn: number; jump: number; jet: number };
}

export const FIGHTERS: readonly Fighter[] = [
  {
    id: 'strider',
    name: 'STRIDER',
    runSpeed: 13,
    turnSpeed: 2.75,
    jumpPower: 13.2,
    gravityScale: 1,
    jetPower: 42,
    jetMaxRise: 7,
    fuelDrain: 30,
    fuelRecharge: 20,
    stats: { speed: 6, turn: 6, jump: 6, jet: 6 },
  },
  {
    id: 'viper',
    name: 'VIPER',
    runSpeed: 15.8,
    turnSpeed: 3.35,
    jumpPower: 12.6,
    gravityScale: 1.05,
    jetPower: 44,
    jetMaxRise: 7,
    fuelDrain: 40,
    fuelRecharge: 18,
    stats: { speed: 10, turn: 9, jump: 5, jet: 4 },
  },
  {
    id: 'hopper',
    name: 'HOPPER',
    runSpeed: 12.2,
    turnSpeed: 2.85,
    jumpPower: 16.4,
    gravityScale: 0.78,
    jetPower: 40,
    jetMaxRise: 7.2,
    fuelDrain: 34,
    fuelRecharge: 22,
    stats: { speed: 5, turn: 7, jump: 10, jet: 6 },
  },
  {
    id: 'titan',
    name: 'TITAN',
    runSpeed: 11.4,
    turnSpeed: 2.25,
    jumpPower: 12.2,
    gravityScale: 1.06,
    jetPower: 45,
    jetMaxRise: 7.3,
    fuelDrain: 18,
    fuelRecharge: 16,
    stats: { speed: 4, turn: 4, jump: 5, jet: 10 },
  },
  {
    id: 'mantis',
    name: 'MANTIS',
    runSpeed: 14,
    turnSpeed: 3.95,
    jumpPower: 13.6,
    gravityScale: 0.96,
    jetPower: 41,
    jetMaxRise: 7,
    fuelDrain: 32,
    fuelRecharge: 22,
    stats: { speed: 8, turn: 10, jump: 7, jet: 6 },
  },
  {
    id: 'astro',
    name: 'ASTRO',
    runSpeed: 12.8,
    turnSpeed: 2.9,
    jumpPower: 14.2,
    gravityScale: 0.88,
    jetPower: 46,
    jetMaxRise: 7.7,
    fuelDrain: 21,
    fuelRecharge: 30,
    stats: { speed: 6, turn: 7, jump: 8, jet: 10 },
  },
];
