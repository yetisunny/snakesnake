export interface Tone {
  frequency: number;
  seconds: number;
  type?: 'sine' | 'triangle';
  volume?: number;
  delay?: number;
  /** Glides to this frequency. */
  to?: number;
}

/** A soft burst of noise, for whatever breaks or lands. */
export interface Puff {
  seconds: number;
  volume: number;
  /** Everything above this frequency is taken out. */
  below: number;
  delay?: number;
}

/** Tones that sound good together in any order, as several events often happen at once. */
export const NOTES = {
  C4: 261.6,
  E4: 329.6,
  G4: 392,
  A4: 440,
  C5: 523.3,
  E5: 659.3,
  G5: 784,
  C6: 1046.5,
};
