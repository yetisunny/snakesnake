import type { MatchEvent } from '../sim/match';

interface Tone {
  frequency: number;
  seconds: number;
  type?: OscillatorType;
  volume?: number;
  delay?: number;
  /** Glides to this frequency. */
  to?: number;
}

/** All sounds are synthesized, so there are no audio files to load. */
export class Sound {
  muted = false;
  private context: AudioContext | null = null;
  private jet: GainNode | null = null;

  /** Browsers only allow sound after a tap or key press, so call this from one. */
  unlock(): void {
    if (!this.context) {
      this.context = new AudioContext();
      this.jet = createJetNoise(this.context);
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  click(up = true): void {
    this.play({ frequency: up ? 540 : 480, seconds: 0.06, type: 'triangle', volume: 0.08 });
  }

  /** Sets the jetpack roar to the number of riders flying. */
  setJets(count: number): void {
    if (!this.context || !this.jet) return;
    const volume = !this.muted && count > 0 ? Math.min(0.14, 0.065 + count * 0.025) : 0.0001;
    this.jet.gain.setTargetAtTime(volume, this.context.currentTime, 0.04);
  }

  react(event: MatchEvent): void {
    switch (event.kind) {
      case 'count':
        this.play({ frequency: 440, seconds: 0.12, volume: 0.12 });
        break;
      case 'go':
        this.play({ frequency: 880, seconds: 0.22, type: 'triangle', volume: 0.15 });
        break;
      case 'jump':
        this.play({ frequency: 220, seconds: 0.18, volume: 0.12, to: 560 });
        break;
      case 'land':
        this.play({ frequency: 125, seconds: 0.1, type: 'triangle', volume: 0.1, to: 48 });
        break;
      case 'capture':
        this.play(
          { frequency: 320, seconds: 0.24, volume: 0.13, to: 640 },
          { frequency: 480, seconds: 0.26, type: 'triangle', volume: 0.1, delay: 0.05, to: 960 },
        );
        break;
      case 'callout': {
        const [low, high] = event.under ? [520, 780] : [660, 990];
        this.play(
          { frequency: low, seconds: 0.12, volume: 0.1, to: low * 1.45 },
          { frequency: high, seconds: 0.14, type: 'triangle', delay: 0.06, to: high * 1.33 },
        );
        break;
      }
      case 'crash':
        this.play(
          { frequency: 150, seconds: 0.34, type: 'sawtooth', volume: 0.16, to: 38 },
          { frequency: 95, seconds: 0.28, type: 'square', volume: 0.11, delay: 0.04, to: 30 },
        );
        break;
      case 'pickup':
        this.play(
          { frequency: 520, seconds: 0.1, type: 'triangle', volume: 0.12, to: 780 },
          { frequency: 780, seconds: 0.16, type: 'triangle', delay: 0.07, to: 1240 },
        );
        break;
      case 'hazard':
        this.play({ frequency: 300, seconds: 0.5, type: 'triangle', volume: 0.1, to: 620 });
        break;
      case 'erupt':
        this.play(
          { frequency: 120, seconds: 0.4, type: 'sawtooth', volume: 0.13, to: 40 },
          { frequency: 240, seconds: 0.14, type: 'square', volume: 0.05, to: 70 },
        );
        break;
      case 'over':
        this.play(
          { frequency: 523, seconds: 0.14, type: 'triangle', volume: 0.12, delay: 0.04 },
          { frequency: 659, seconds: 0.16, type: 'triangle', volume: 0.12, delay: 0.14 },
          { frequency: 784, seconds: 0.24, type: 'triangle', volume: 0.14, delay: 0.24 },
        );
        break;
      case 'finish':
      case 'spawn':
        break;
    }
  }

  private play(...tones: Tone[]): void {
    const { context } = this;
    if (this.muted || !context) return;
    for (const { frequency, seconds, type = 'sine', volume = 0.09, delay = 0, to } of tones) {
      const start = context.currentTime + delay;
      const end = start + seconds;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      if (to) oscillator.frequency.exponentialRampToValueAtTime(to, end);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, end);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(end + 0.02);
    }
  }
}

function createJetNoise(context: AudioContext): GainNode {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const noise = new AudioBufferSourceNode(context, { buffer, loop: true });
  const band = new BiquadFilterNode(context, { type: 'bandpass', frequency: 560, Q: 0.85 });
  const hum = new OscillatorNode(context, { type: 'sawtooth', frequency: 88 });
  const humVolume = new GainNode(context, { gain: 0.2 });
  const volume = new GainNode(context, { gain: 0.0001 });
  noise.connect(band).connect(volume);
  hum.connect(humVolume).connect(volume);
  volume.connect(context.destination);
  noise.start();
  hum.start();
  return volume;
}
