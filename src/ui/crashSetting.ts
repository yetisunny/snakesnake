import { byId, setText } from './dom';

const STORAGE_KEY = 'orbital-trail-crashes';

/** Whether crashes play out on the planet, or as a flat picture over the screen. */
export class CrashSetting {
  inWorld = load();
  private readonly toggle = byId('btn-crashes');

  constructor() {
    this.toggle.addEventListener('click', () => {
      this.inWorld = !this.inWorld;
      save(this.inWorld);
      this.render();
    });
    this.render();
  }

  private render(): void {
    setText(this.toggle, `Crashes: ${this.inWorld ? 'on the planet' : 'flat screens'}`);
  }
}

function load(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'flat';
  } catch {
    return true;
  }
}

function save(inWorld: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, inWorld ? 'world' : 'flat');
  } catch {
    // It just isn't remembered next time.
  }
}
