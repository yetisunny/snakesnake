const STORAGE_KEY = 'orbital-trail-sound';

/** What people can set about the sound. Loudness goes from 0 to 1. */
export interface SoundSettings {
  music: number;
  effects: number;
  muted: boolean;
}

const DEFAULTS: SoundSettings = { music: 0.5, effects: 1, muted: false };

export function loadSoundSettings(): SoundSettings {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (typeof saved !== 'object' || saved === null) return { ...DEFAULTS };
    const { music, effects, muted } = saved as Record<keyof SoundSettings, unknown>;
    return {
      music: isLoudness(music) ? music : DEFAULTS.music,
      effects: isLoudness(effects) ? effects : DEFAULTS.effects,
      muted: muted === true,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSoundSettings(settings: SoundSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // They just aren't remembered next time.
  }
}

function isLoudness(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= 1;
}
