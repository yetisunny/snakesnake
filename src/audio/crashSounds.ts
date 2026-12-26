import { NOTES, type Puff, type Tone } from './tone';

interface Effect {
  tones?: readonly Tone[];
  puffs?: readonly Puff[];
}

/** The same tone a few times in a row, each a little different. */
const row = (count: number, gap: number, make: (i: number) => Tone): Tone[] =>
  Array.from({ length: count }, (_, i) => ({ ...make(i), delay: i * gap }));

/** Cartoon sounds for the crashes. `render/crashes/program.ts` says when to play which. */
export const CRASH_SOUNDS = {
  /** Up on a spring. */
  boing: {
    tones: [
      { frequency: 170, seconds: 0.12, volume: 0.13, to: 430 },
      { frequency: 430, seconds: 0.12, volume: 0.1, delay: 0.1, to: 250 },
      { frequency: 250, seconds: 0.14, volume: 0.07, delay: 0.21, to: 390 },
      { frequency: 390, seconds: 0.2, volume: 0.04, delay: 0.34, to: 280 },
    ],
  },
  /** Something heavy lands. */
  thud: {
    tones: [{ frequency: 120, seconds: 0.26, volume: 0.24, to: 44 }],
    puffs: [{ seconds: 0.22, volume: 0.22, below: 600 }],
  },
  /** Something wet or soft lands. */
  splat: {
    tones: [{ frequency: 300, seconds: 0.13, volume: 0.11, to: 85 }],
    puffs: [{ seconds: 0.2, volume: 0.3, below: 1500 }],
  },
  splash: {
    tones: row(4, 0.055, (i) => ({
      frequency: 420 + i * 130,
      seconds: 0.09,
      volume: 0.035,
      to: 720 + i * 130,
    })),
    puffs: [
      { seconds: 0.5, volume: 0.34, below: 2200 },
      { seconds: 0.4, volume: 0.14, below: 1300, delay: 0.16 },
    ],
  },
  chomp: {
    tones: [
      { frequency: 210, seconds: 0.07, volume: 0.15, to: 95 },
      { frequency: 170, seconds: 0.08, volume: 0.12, delay: 0.1, to: 80 },
    ],
    puffs: [
      { seconds: 0.07, volume: 0.26, below: 1900 },
      { seconds: 0.08, volume: 0.2, below: 1500, delay: 0.1 },
    ],
  },
  gulp: {
    tones: [
      { frequency: 260, seconds: 0.12, volume: 0.13, to: 130 },
      { frequency: 120, seconds: 0.16, volume: 0.13, delay: 0.12, to: 290 },
    ],
  },
  /** A cork, a bubble or a balloon. */
  pop: {
    tones: [{ frequency: 380, seconds: 0.07, volume: 0.17, to: 950 }],
    puffs: [{ seconds: 0.06, volume: 0.2, below: 2300 }],
  },
  /** A knock on the head. */
  bonk: {
    tones: [
      { frequency: 520, seconds: 0.13, type: 'triangle', volume: 0.12, to: 310 },
      { frequency: 150, seconds: 0.12, volume: 0.15, to: 80 },
    ],
  },
  /** Something rushes past. */
  whoosh: { puffs: [{ seconds: 0.45, volume: 0.36, below: 2000 }] },
  /** Up and away. */
  launch: {
    tones: [{ frequency: 230, seconds: 0.6, volume: 0.09, to: 1250 }],
    puffs: [{ seconds: 0.55, volume: 0.34, below: 1700 }],
  },
  /** Falls from very high. */
  whistle: { tones: [{ frequency: 1300, seconds: 0.55, volume: 0.05, to: 330 }] },
  boom: {
    tones: [{ frequency: 105, seconds: 0.6, volume: 0.3, to: 34 }],
    puffs: [{ seconds: 0.65, volume: 0.42, below: 1000 }],
  },
  ding: {
    tones: [
      { frequency: NOTES.C6, seconds: 0.7, volume: 0.09 },
      { frequency: NOTES.C6 * 2, seconds: 0.35, volume: 0.03 },
    ],
  },
  /** Stars, magic and snow. */
  twinkle: {
    tones: [NOTES.G5, NOTES.C6, NOTES.E5 * 2, NOTES.G5 * 2].map((frequency, i) => ({
      frequency,
      seconds: 0.3,
      volume: 0.045,
      delay: i * 0.06,
    })),
  },
  tada: {
    tones: [
      { frequency: NOTES.G4, seconds: 0.13, type: 'triangle', volume: 0.09 },
      ...[NOTES.C5, NOTES.E5, NOTES.G5].map((frequency): Tone => ({
        frequency,
        seconds: 0.55,
        type: 'triangle',
        volume: 0.07,
        delay: 0.14,
      })),
    ],
  },
  /** Something small shakes. */
  rattle: {
    tones: row(7, 0.05, (i) => ({
      frequency: i % 2 ? 330 : 260,
      seconds: 0.045,
      type: 'triangle',
      volume: 0.05,
    })),
  },
  /** An engine, or something that turns fast. */
  whirr: {
    tones: [
      { frequency: 95, seconds: 0.75, type: 'triangle', volume: 0.11, to: 240 },
      { frequency: 143, seconds: 0.75, type: 'triangle', volume: 0.06, to: 362 },
    ],
    puffs: [{ seconds: 0.75, volume: 0.14, below: 900 }],
  },
  buzz: {
    tones: row(5, 0.13, (i) => ({
      frequency: 185 + (i % 2) * 38,
      seconds: 0.15,
      type: 'triangle',
      volume: 0.075,
      to: 215 - (i % 2) * 30,
    })),
  },
  zap: {
    tones: row(4, 0.04, (i) => ({
      frequency: i % 2 ? 1150 : 760,
      seconds: 0.05,
      type: 'triangle',
      volume: 0.08,
      to: 190,
    })),
    puffs: [{ seconds: 0.28, volume: 0.34, below: 2500 }],
  },
  squeak: {
    tones: [
      { frequency: 780, seconds: 0.09, volume: 0.07, to: 1250 },
      { frequency: 1200, seconds: 0.1, volume: 0.06, delay: 0.09, to: 820 },
    ],
  },
  slurp: {
    tones: [{ frequency: 190, seconds: 0.5, volume: 0.09, to: 760 }],
    puffs: [{ seconds: 0.5, volume: 0.24, below: 1700 }],
  },
  /** Water goes round and round, and down. */
  flush: {
    tones: [{ frequency: 460, seconds: 0.95, volume: 0.05, to: 85 }],
    puffs: [
      { seconds: 0.95, volume: 0.42, below: 1900 },
      { seconds: 0.3, volume: 0.24, below: 700, delay: 0.7 },
    ],
  },
  moo: {
    tones: [
      { frequency: 172, seconds: 0.2, type: 'triangle', volume: 0.12, to: 205 },
      { frequency: 205, seconds: 0.55, type: 'triangle', volume: 0.13, delay: 0.16, to: 128 },
      { frequency: 410, seconds: 0.5, volume: 0.035, delay: 0.16, to: 256 },
    ],
  },
  cluck: {
    tones: [
      { frequency: 520, seconds: 0.06, type: 'triangle', volume: 0.08, to: 390 },
      { frequency: 540, seconds: 0.06, type: 'triangle', volume: 0.08, delay: 0.11, to: 400 },
      { frequency: 480, seconds: 0.24, type: 'triangle', volume: 0.09, delay: 0.23, to: 880 },
    ],
  },
  ribbit: {
    tones: row(6, 0.05, (i) => ({
      frequency: i < 3 ? 150 : 215,
      seconds: 0.045,
      type: 'triangle',
      volume: 0.13,
      to: i < 3 ? 185 : 265,
    })),
  },
  oink: {
    tones: [
      { frequency: 240, seconds: 0.12, type: 'triangle', volume: 0.12, to: 340 },
      { frequency: 340, seconds: 0.14, type: 'triangle', volume: 0.1, delay: 0.11, to: 180 },
    ],
  },
  woof: {
    tones: [
      { frequency: 300, seconds: 0.13, type: 'triangle', volume: 0.14, to: 145 },
      { frequency: 320, seconds: 0.14, type: 'triangle', volume: 0.14, delay: 0.2, to: 145 },
    ],
    puffs: [{ seconds: 0.1, volume: 0.14, below: 1000 }],
  },
  meow: {
    tones: [
      { frequency: 440, seconds: 0.18, type: 'triangle', volume: 0.08, to: 760 },
      { frequency: 760, seconds: 0.32, type: 'triangle', volume: 0.08, delay: 0.16, to: 390 },
    ],
  },
  sneeze: {
    tones: [{ frequency: 640, seconds: 0.24, type: 'triangle', volume: 0.12, to: 150 }],
    puffs: [{ seconds: 0.4, volume: 0.5, below: 2500 }],
  },
  trumpet: {
    tones: [
      { frequency: 350, seconds: 0.16, type: 'triangle', volume: 0.09, to: 520 },
      { frequency: 520, seconds: 0.42, type: 'triangle', volume: 0.1, delay: 0.14, to: 610 },
    ],
  },
  toot: {
    tones: [
      { frequency: NOTES.A4, seconds: 0.5, type: 'triangle', volume: 0.075 },
      { frequency: NOTES.C5, seconds: 0.5, type: 'triangle', volume: 0.065 },
      { frequency: NOTES.E5, seconds: 0.5, type: 'triangle', volume: 0.05 },
    ],
  },
  /** Wah, wah, waaah. */
  aww: {
    tones: [
      { frequency: NOTES.G4, seconds: 0.2, type: 'triangle', volume: 0.08, to: 372 },
      { frequency: 370, seconds: 0.2, type: 'triangle', volume: 0.08, delay: 0.21, to: 350 },
      { frequency: 349, seconds: 0.5, type: 'triangle', volume: 0.09, delay: 0.42, to: 285 },
    ],
  },
} satisfies Record<string, Effect>;

export type CrashSound = keyof typeof CRASH_SOUNDS;
