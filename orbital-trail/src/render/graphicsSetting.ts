import type { Quality } from './quality';

const STORAGE_KEY = 'orbital-trail-graphics';
/** Below this frame rate, for this long, graphics switch to LOW without being asked. */
const SLOW_FPS = 40;
const SLOW_SECONDS = 3;

/** HIGH or LOW: as chosen by the player, or else by how fast this device turns out to be. */
export class GraphicsSetting {
  quality: Quality;
  private chosen: boolean;
  private seconds = 0;
  private frames = 0;

  constructor(private readonly onChange: (quality: Quality) => void) {
    const saved = load();
    this.chosen = saved !== null;
    this.quality = saved ?? 'HIGH';
  }

  toggle(): void {
    this.chosen = true;
    this.set(this.quality === 'HIGH' ? 'LOW' : 'HIGH');
    try {
      localStorage.setItem(STORAGE_KEY, this.quality);
    } catch {
      // The choice just isn't remembered next time.
    }
  }

  /** Call once per frame during a match, with the real time since the last frame. */
  measure(dt: number): void {
    if (this.chosen || this.quality === 'LOW') return;
    this.seconds += dt;
    this.frames++;
    if (this.seconds < SLOW_SECONDS) return;
    if (this.frames / this.seconds < SLOW_FPS) this.set('LOW');
    this.seconds = 0;
    this.frames = 0;
  }

  private set(quality: Quality): void {
    this.quality = quality;
    this.onChange(quality);
  }
}

function load(): Quality | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'HIGH' || saved === 'LOW' ? saved : null;
  } catch {
    return null;
  }
}
