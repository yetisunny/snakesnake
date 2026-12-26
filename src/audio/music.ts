import { createFade } from './fade';

const BEATS_PER_MINUTE = 126;
/** Seconds between two steps: a quarter of a beat. */
const STEP = 60 / BEATS_PER_MINUTE / 4;
const BAR = 16;
/** Notes are planned this far ahead, so that a slow frame doesn't make the music stumble. */
const AHEAD_SECONDS = 0.4;
/** At the loudest setting. */
const VOLUME = 0.3;

/** C, G, A minor and F, one bar each, as MIDI notes: a bass note, and a chord above it. */
const CHORDS = [
  { bass: 36, chord: [60, 64, 67, 72] },
  { bass: 43, chord: [59, 62, 67, 71] },
  { bass: 45, chord: [60, 64, 69, 72] },
  { bass: 41, chord: [60, 65, 69, 72] },
] as const;
/** The tune and the beat take turns to rest, so it doesn't get tiring. In bars. */
const PART = 8;
/** Fits all of the chords, and the sounds of the game too. */
const SCALE = [72, 74, 76, 79, 81, 84, 86] as const;
/** Steps of a bar on which a tune has its notes. All of them skip ahead of the beat somewhere. */
const RHYTHMS = [
  [0, 3, 6, 8, 11, 14],
  [0, 2, 3, 6, 10, 12],
  [0, 3, 4, 7, 10, 14],
  [2, 3, 6, 8, 10, 11, 14],
] as const;
/** Which note of the chord the quick notes in the background play on each half beat. */
const ARPEGGIO = [0, 2, 1, 3, 2, 1, 3, 2] as const;

interface Note {
  /** A MIDI note. */
  note: number;
  seconds: number;
  volume: number;
  type?: OscillatorType;
}

/** A tune of one bar: for each step, a position in SCALE, or nothing. */
type Tune = ReadonlyMap<number, number>;

/** Cheerful music that is made up on the spot, so it never repeats for long and needs no file. */
export class Music {
  private readonly volume: GainNode;
  private readonly hiss: AudioBuffer;
  private step = 0;
  private nextAt = 0;
  private tune: Tune = new Map();
  private answer: Tune = new Map();

  constructor(
    private readonly context: BaseAudioContext,
    output: AudioNode,
  ) {
    this.volume = new GainNode(context, { gain: 0 });
    this.volume.connect(output);
    this.hiss = createHiss(context);
  }

  /** Call often, with a loudness from 0 to 1. It does nothing until the next notes are due. */
  update(loudness: number): void {
    const { context } = this;
    const now = context.currentTime;
    this.volume.gain.setTargetAtTime(loudness * VOLUME, now, 0.1);
    // Notes missed while the page was hidden are skipped.
    if (this.nextAt < now) this.nextAt = now + 0.05;
    while (this.nextAt < now + AHEAD_SECONDS) {
      if (loudness > 0) this.playStep(this.nextAt);
      this.step++;
      this.nextAt += STEP;
    }
  }

  private playStep(at: number): void {
    const step = this.step % BAR;
    const bar = Math.floor(this.step / BAR);
    const part = Math.floor(bar / PART);
    if (step === 0 && bar % PART === 0) {
      this.tune = composeTune();
      this.answer = composeTune();
    }
    const { bass, chord } = CHORDS[bar % CHORDS.length];
    const lastBar = bar % PART === PART - 1;

    if (step % 4 === 0) this.kick(at);
    if (step % 4 === 2) this.shake(at, 0.05);
    if (lastBar && step > 11) this.shake(at, 0.035);
    // Between the kicks, which gives it its bounce.
    if (step % 4 === 2) this.play(at, { note: bass + 12, seconds: 0.17, volume: 0.1 });
    if (step === 0 || step === 7 || step === 11) {
      this.play(at, { note: bass, seconds: 0.24, volume: 0.13 });
    }
    if (step % 2 === 0) {
      const note = chord[ARPEGGIO[step / 2]];
      this.play(at, { note, seconds: 0.16, volume: 0.03 });
    }
    // Every fourth part has no tune.
    if (part % 4 === 3) return;
    const place = (bar % 4 === 3 ? this.answer : this.tune).get(step);
    if (place === undefined) return;
    this.play(at, { note: SCALE[place], seconds: 0.32, volume: 0.05 });
    this.play(at, { note: SCALE[place] + 12, seconds: 0.14, volume: 0.014, type: 'sine' });
  }

  private play(at: number, { note, seconds, volume, type = 'triangle' }: Note): void {
    const { context } = this;
    const frequency = 440 * 2 ** ((note - 69) / 12);
    const oscillator = new OscillatorNode(context, { type, frequency });
    const fade = createFade(context, volume, at, at + seconds, 0.008);
    oscillator.connect(fade).connect(this.volume);
    oscillator.start(at);
    oscillator.stop(at + seconds);
  }

  private kick(at: number): void {
    const { context } = this;
    const oscillator = new OscillatorNode(context, { frequency: 125 });
    oscillator.frequency.setValueAtTime(125, at);
    oscillator.frequency.exponentialRampToValueAtTime(46, at + 0.11);
    oscillator.connect(createFade(context, 0.2, at, at + 0.2, 0.004)).connect(this.volume);
    oscillator.start(at);
    oscillator.stop(at + 0.2);
  }

  private shake(at: number, volume: number): void {
    const { context } = this;
    const source = new AudioBufferSourceNode(context, { buffer: this.hiss });
    source.connect(createFade(context, volume, at, at + 0.06, 0.006)).connect(this.volume);
    source.start(at);
  }
}

/** Wanders over the scale in small steps, which is what makes it a tune. */
function composeTune(): Tune {
  const rhythm = RHYTHMS[Math.floor(Math.random() * RHYTHMS.length)];
  let place = 1 + Math.floor(Math.random() * 4);
  return new Map(
    rhythm.map((step) => {
      const move = Math.floor(Math.random() * 5) - 2;
      place = Math.min(SCALE.length - 1, Math.max(0, place + move));
      return [step, place];
    }),
  );
}

function createHiss(context: BaseAudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.06), context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}
