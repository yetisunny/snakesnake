import { byId, setText } from './dom';

const STORAGE_KEY = 'orbital-trail-fps';
const UPDATE_SECONDS = 0.4;

/** Shows how many pictures per second this device manages, for whoever wants to know. */
export class FpsBadge {
  private readonly badge = byId('fps-badge');
  private readonly toggle = byId('btn-fps');
  private shown = load();
  private frames = 0;
  private since = performance.now();

  constructor() {
    this.toggle.addEventListener('click', () => {
      this.shown = !this.shown;
      save(this.shown);
      this.render();
    });
    this.render();
  }

  /** Every frame. */
  count(now: number): void {
    if (!this.shown) return;
    this.frames++;
    const seconds = (now - this.since) / 1000;
    if (seconds < UPDATE_SECONDS) return;
    setText(this.badge, `${Math.round(this.frames / seconds)} FPS`);
    this.frames = 0;
    this.since = now;
  }

  private render(): void {
    this.badge.hidden = !this.shown;
    this.frames = 0;
    this.since = performance.now();
    setText(this.toggle, this.shown ? 'Hide frame rate' : 'Show frame rate');
  }
}

function load(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

function save(shown: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, shown ? 'on' : 'off');
  } catch {
    // It just isn't remembered next time.
  }
}
