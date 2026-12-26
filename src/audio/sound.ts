import type { MatchEvent } from '../sim/match';
import { CRASH_SOUNDS, type CrashSound } from './crashSounds';
import { createFade } from './fade';
import { Music } from './music';
import { loadSoundSettings, saveSoundSettings, type SoundSettings } from './soundSettings';
import { NOTES, type Puff, type Tone } from './tone';

/** What belongs to a crash is only a bit of flavour, and even less for those of others. */
const CRASH_VOLUME = 0.35;
const FAR_CRASH_VOLUME = 0.1;
/** Sharp edges above this frequency are what makes a sound harsh. */
const BRIGHTEST = 2600;

/** All sounds are synthesized, so there are no audio files to load. */
export class Sound {
  /** Another device plays the sound of the game, so this one keeps quiet. */
  elsewhere = false;
  readonly settings = loadSoundSettings();
  private context: AudioContext | null = null;
  /** Everything but the music goes through here. */
  private output: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private jet: GainNode | null = null;
  private music: Music | null = null;
  private leftFoot = false;

  /** Browsers only allow sound after a tap or key press, so call this from one. */
  unlock(): void {
    if (!this.context) {
      this.context = new AudioContext();
      const mix = createOutput(this.context);
      this.output = new GainNode(this.context, { gain: this.settings.effects });
      this.output.connect(mix);
      this.noise = createNoise(this.context);
      this.jet = createJet(this.context, this.noise, this.output);
      this.music = new Music(this.context, mix);
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  set(change: Partial<SoundSettings>): void {
    Object.assign(this.settings, change);
    saveSoundSettings(this.settings);
    if (this.output) this.output.gain.value = this.settings.effects;
  }

  private get isSilent(): boolean {
    return this.settings.muted || this.elsewhere;
  }

  click(up = true): void {
    this.play({ frequency: up ? NOTES.E5 : NOTES.C5, seconds: 0.09, volume: 0.06 });
  }

  /** Keeps the music going. Call every frame. */
  update(): void {
    const { music } = this.settings;
    if (this.context?.state === 'running') this.music?.update(this.isSilent ? 0 : music);
  }

  /** One foot on the ground, barely louder than nothing, and never twice the same. */
  footstep(): void {
    this.leftFoot = !this.leftFoot;
    const pitch = (this.leftFoot ? 1 : 0.86) * between(0.82, 1.2);
    const weight = between(0.6, 1.25);
    const delay = between(0, 0.022);
    this.play({ frequency: 105 * pitch, seconds: 0.07, volume: 0.0165 * weight, delay, to: 60 });
    this.puff({
      seconds: between(0.05, 0.095),
      volume: 0.068 * weight,
      below: 850 * pitch * between(0.75, 1.35),
      delay,
    });
  }

  /** Two feet on the ground. Always the same thump, but never with quite the same weight. */
  private landing(): void {
    const weight = between(0.82, 1.18);
    // Heavier is lower, and lasts a little longer.
    const pitch = between(0.94, 1.06) / Math.sqrt(weight);
    const seconds = 0.12 * weight * between(0.92, 1.12);
    this.play(
      { frequency: 120 * pitch, seconds, volume: 0.12 * weight, to: 62 * pitch },
      // The meat: a low body under it, sometimes more and sometimes less.
      { frequency: 74 * pitch, seconds: seconds * 1.5, volume: between(0.02, 0.07), to: 44 },
    );
    this.puff({
      seconds: between(0.07, 0.13),
      volume: between(0.05, 0.11) * weight,
      below: between(420, 820) * pitch,
    });
    // One foot is a bit later than the other.
    const delay = between(0.025, 0.055);
    this.play({
      frequency: 100 * pitch,
      seconds: 0.07,
      volume: between(0.01, 0.04),
      delay,
      to: 58,
    });
  }

  /** What belongs to the crash that is playing on the planet. */
  crash(name: CrashSound, mine: boolean): void {
    const { tones = [], puffs = [] }: { tones?: readonly Tone[]; puffs?: readonly Puff[] } =
      CRASH_SOUNDS[name];
    const loud = mine ? CRASH_VOLUME : FAR_CRASH_VOLUME;
    this.play(...tones.map((tone) => ({ ...tone, volume: (tone.volume ?? 0.08) * loud })));
    for (const puff of puffs) this.puff({ ...puff, volume: puff.volume * loud });
  }

  /** A tiny boing over a trail, and a soft whoosh under one. */
  private pass(how: 'over' | 'under' | null): void {
    const pitch = between(0.92, 1.1);
    if (how === 'over') {
      this.play(
        { frequency: 230 * pitch, seconds: 0.09, volume: 0.03, to: 420 * pitch },
        { frequency: 420 * pitch, seconds: 0.1, volume: 0.022, delay: 0.08, to: 300 * pitch },
        { frequency: 300 * pitch, seconds: 0.14, volume: 0.014, delay: 0.17, to: 370 * pitch },
      );
    } else if (how === 'under') {
      this.puff({ seconds: 0.24, volume: 0.09, below: 1300 * pitch });
      this.play({ frequency: 330 * pitch, seconds: 0.2, volume: 0.016, to: 190 * pitch });
    }
  }

  /** Sets the jetpack roar to the number of riders flying. */
  setJets(count: number): void {
    if (!this.context || !this.jet) return;
    const volume = !this.isSilent && count > 0 ? Math.min(0.07, 0.035 + count * 0.01) : 0.0001;
    this.jet.gain.setTargetAtTime(volume, this.context.currentTime, 0.09);
  }

  /** One second closer to something big. */
  warn(): void {
    this.play({ frequency: NOTES.A4, seconds: 0.14, volume: 0.1 });
  }

  /** `mySlots` are the riders of this device. */
  react(event: MatchEvent, mySlots: readonly number[]): void {
    switch (event.kind) {
      case 'count':
        this.play({ frequency: NOTES.G4, seconds: 0.22, volume: 0.13 });
        break;
      case 'go':
        this.play(
          { frequency: NOTES.C5, seconds: 0.4, volume: 0.11 },
          { frequency: NOTES.G5, seconds: 0.45, volume: 0.08 },
        );
        break;
      case 'jump':
        this.play({ frequency: 240, seconds: 0.17, volume: 0.08, to: 430 });
        break;
      case 'land':
        this.landing();
        break;
      case 'capture':
        this.play(
          { frequency: NOTES.C4, seconds: 0.35, volume: 0.09, to: NOTES.G4 },
          { frequency: NOTES.E5, seconds: 0.4, volume: 0.06, delay: 0.1 },
        );
        break;
      case 'crash':
        this.play(
          { frequency: 150, seconds: 0.42, volume: 0.24, to: 46 },
          { frequency: NOTES.E4, seconds: 0.34, type: 'triangle', volume: 0.06, to: 130 },
        );
        this.puff({ seconds: 0.45, volume: 0.3, below: 900 });
        break;
      case 'pickup':
        this.play(
          { frequency: NOTES.C5, seconds: 0.18, volume: 0.08 },
          { frequency: NOTES.G5, seconds: 0.2, volume: 0.07, delay: 0.07 },
          { frequency: NOTES.C6, seconds: 0.34, volume: 0.05, delay: 0.14 },
        );
        break;
      case 'chaos':
        this.play(
          { frequency: NOTES.A4, seconds: 0.35, volume: 0.09 },
          { frequency: NOTES.E4, seconds: 0.4, volume: 0.09, delay: 0.18 },
          { frequency: NOTES.C4, seconds: 0.7, volume: 0.1, delay: 0.36 },
        );
        break;
      case 'offer':
        if (mySlots.includes(event.slot)) {
          this.play(
            { frequency: NOTES.E4, seconds: 0.3, volume: 0.06 },
            { frequency: NOTES.A4, seconds: 0.5, volume: 0.06, delay: 0.14 },
          );
        }
        break;
      case 'ghost':
        if (mySlots.includes(event.slot)) {
          this.play({ frequency: NOTES.C4, seconds: 0.8, volume: 0.07, to: NOTES.A4 });
        }
        break;
      case 'snag':
        // Like stepping in glue.
        if (mySlots.includes(event.slot)) {
          this.play({ frequency: NOTES.E4, seconds: 0.45, volume: 0.1, to: 90 });
        }
        break;
      case 'revive':
        this.play(
          { frequency: NOTES.C5, seconds: 0.2, volume: 0.09 },
          { frequency: NOTES.E5, seconds: 0.2, volume: 0.09, delay: 0.09 },
          { frequency: NOTES.C6, seconds: 0.5, volume: 0.06, delay: 0.18 },
        );
        break;
      case 'pulse':
        if (event.chaos.kind !== 'QUAKE') break;
        this.play({ frequency: 82, seconds: 0.6, volume: 0.24, to: 38 });
        this.puff({ seconds: 0.7, volume: 0.28, below: 480 });
        break;
      case 'erupt':
        this.play({ frequency: 110, seconds: 0.45, volume: 0.2, to: 42 });
        this.puff({ seconds: 0.5, volume: 0.22, below: 620 });
        break;
      case 'over':
        this.play(
          { frequency: NOTES.C5, seconds: 0.4, volume: 0.09, delay: 0.04 },
          { frequency: NOTES.E5, seconds: 0.45, volume: 0.09, delay: 0.16 },
          { frequency: NOTES.G5, seconds: 0.5, volume: 0.08, delay: 0.28 },
          { frequency: NOTES.C6, seconds: 0.8, volume: 0.05, delay: 0.42 },
        );
        break;
      case 'callout':
        // The passes of others would be too much.
        if (mySlots.includes(event.slot)) this.pass(event.pass);
        break;
      case 'hazard':
      case 'finish':
      case 'spawn':
        break;
    }
  }

  private play(...tones: Tone[]): void {
    const { context, output } = this;
    if (this.isSilent || !context || !output) return;
    // The same sound again and again tires less when it is never quite the same.
    const drift = 0.98 + Math.random() * 0.04;
    for (const { frequency, seconds, type = 'sine', volume = 0.08, delay = 0, to } of tones) {
      const start = context.currentTime + delay;
      const end = start + seconds;
      const oscillator = new OscillatorNode(context, { type, frequency: frequency * drift });
      oscillator.frequency.setValueAtTime(frequency * drift, start);
      if (to) oscillator.frequency.exponentialRampToValueAtTime(to * drift, end);
      oscillator.connect(createFade(context, volume, start, end)).connect(output);
      oscillator.start(start);
      oscillator.stop(end);
    }
  }

  private puff({ seconds, volume, below, delay = 0 }: Puff): void {
    const { context, output, noise } = this;
    if (this.isSilent || !context || !output || !noise) return;
    const start = context.currentTime + delay;
    const end = start + seconds;
    const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
    const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: below, Q: 0.3 });
    filter.frequency.setValueAtTime(below, start);
    filter.frequency.exponentialRampToValueAtTime(120, end);
    source
      .connect(filter)
      .connect(createFade(context, volume, start, end))
      .connect(output);
    source.start(start, Math.random());
    source.stop(end);
  }
}

function between(low: number, high: number): number {
  return low + Math.random() * (high - low);
}

/** Everything goes through here: it rounds off the sound, adds a faint echo and evens out peaks. */
function createOutput(context: AudioContext): AudioNode {
  const input = new BiquadFilterNode(context, { type: 'lowpass', frequency: BRIGHTEST, Q: 0.3 });
  const echo = new DelayNode(context, { delayTime: 0.13 });
  const echoVolume = new GainNode(context, { gain: 0.2 });
  const limiter = new DynamicsCompressorNode(context, {
    threshold: -16,
    knee: 18,
    ratio: 5,
    attack: 0.005,
    release: 0.2,
  });
  input.connect(limiter).connect(context.destination);
  input.connect(echo).connect(echoVolume).connect(limiter);
  echoVolume.connect(echo);
  return input;
}

/** Brown noise: like wind, where plain white noise would hiss. */
function createNoise(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let level = 0;
  for (let i = 0; i < samples.length; i++) {
    level = (level + (Math.random() * 2 - 1) * 0.02) / 1.02;
    samples[i] = level * 3.5;
  }
  // Leads the end back to the beginning, so that the loop has no tick.
  const seam = Math.round(context.sampleRate * 0.05);
  const jump = samples[samples.length - 1] - samples[0];
  for (let i = 0; i < seam; i++) samples[samples.length - seam + i] -= (jump * (i + 1)) / seam;
  return buffer;
}

function createJet(context: AudioContext, buffer: AudioBuffer, output: AudioNode): GainNode {
  const noise = new AudioBufferSourceNode(context, { buffer, loop: true });
  const rush = new BiquadFilterNode(context, { type: 'lowpass', frequency: 700, Q: 0.3 });
  const hum = new OscillatorNode(context, { type: 'sine', frequency: 82 });
  const humVolume = new GainNode(context, { gain: 0.22 });
  const volume = new GainNode(context, { gain: 0.0001 });
  noise.connect(rush).connect(volume);
  hum.connect(humVolume).connect(volume);
  volume.connect(output);
  noise.start();
  hum.start();
  return volume;
}
