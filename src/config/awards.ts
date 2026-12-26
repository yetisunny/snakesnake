/** Silly prizes after a round. Some of the ones that somebody earned are picked at random. */
export const AWARD_KINDS = [
  'AIR',
  'JUMPS',
  'PASSES',
  'DIZZY',
  'EMPTY',
  'TOURIST',
  'GHOST',
  'SELF',
  'BACK',
  'FIRST',
  'CHAOS',
] as const;
export type AwardKind = (typeof AWARD_KINDS)[number];

export const MAX_AWARDS = 3;

export interface AwardInfo {
  title: string;
  /** What the winner did. `n` is their score. */
  detail: (n: number) => string;
  /** Less than this is nothing special. */
  least: number;
}

const seconds = (n: number) => (n === 1 ? '1 second' : `${n} seconds`);
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

export const AWARDS: Readonly<Record<AwardKind, AwardInfo>> = {
  AIR: { title: 'HEAD IN THE CLOUDS', detail: (n) => `${seconds(n)} in the air`, least: 5 },
  JUMPS: { title: 'BUNNY LEGS', detail: (n) => `${n} jumps`, least: 6 },
  PASSES: { title: 'DAREDEVIL', detail: (n) => `${n} trails passed by a hair`, least: 2 },
  DIZZY: { title: 'VERY DIZZY', detail: (n) => `${n} full turns`, least: 4 },
  EMPTY: { title: 'OUT OF GAS', detail: (n) => `Emptied the tank ${times(n)}`, least: 1 },
  TOURIST: { title: 'TOURIST', detail: (n) => `Changed planets ${times(n)}`, least: 2 },
  GHOST: { title: 'SPOOKIEST GHOST', detail: (n) => `Caught ${n} from the grave`, least: 1 },
  SELF: { title: 'OWN WORST ENEMY', detail: () => 'Hit their own trail', least: 1 },
  BACK: { title: 'NOT DEAD YET', detail: () => 'Came back to life', least: 1 },
  FIRST: { title: 'FASTEST EXIT', detail: (n) => `Out after ${seconds(n)}`, least: 0 },
  CHAOS: { title: 'PARTY CRASHER', detail: () => 'Made it worse for everyone', least: 1 },
};
