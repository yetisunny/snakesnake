import { HAZARD_CHARGE_SECONDS, HAZARD_KINDS, HAZARDS, type HazardKind } from '../config/hazards';
import { byId, setText } from './dom';
import { pop } from './motion';

/** Outlines on a 24 by 24 grid. */
const ICONS: Readonly<Record<HazardKind, string>> = {
  SPIKE: 'M12 3 18 20H6zM12 3v17',
  HOLE: 'M3 13a9 5 0 1 0 18 0 9 5 0 1 0-18 0M8 13a4 2 0 1 0 8 0 4 2 0 1 0-8 0',
  LAVA: 'M3 5l5 4-2 4 6 1-1 4 5 1 5 3M12 3l1 5M20 9l-4 3',
  ICE: 'M12 2v20M3.5 7l17 10M20.5 7l-17 10',
  PAD: 'M6 12l6-6 6 6M6 18l6-6 6 6M5 22h14',
  METEOR: 'M4 15a5 5 0 1 0 10 0 5 5 0 1 0-10 0M13 10l7-7M10 8l4-5M16 14l5-4',
};

export interface TrapBarState {
  /** Null if nothing has been picked yet. */
  kind: HazardKind | null;
  /** From 0 to 1. */
  charge: number;
  hint: string;
}

/** Lets someone who is out choose what to do to the ground. */
export class TrapBar {
  private readonly bar = byId('trap-bar');
  private readonly fill = byId('trap-charge');
  private readonly hint = byId('trap-hint');
  private readonly buttons = new Map<HazardKind, HTMLButtonElement>();
  private wasReady = false;
  private shown: HazardKind | null = null;

  /** `onChoose` runs when the person picks something. */
  constructor(onChoose: (kind: HazardKind) => void) {
    HAZARD_KINDS.forEach((kind, i) => {
      const button = createButton(kind, i + 1);
      button.addEventListener('click', () => {
        onChoose(kind);
      });
      this.buttons.set(kind, button);
      byId('trap-buttons').append(button);
    });
  }

  /** Every frame. Null hides the bar. */
  update(state: TrapBarState | null): void {
    if (this.bar.hidden !== (state === null)) this.bar.hidden = state === null;
    if (state === null) return;
    const { kind, charge, hint } = state;
    if (kind !== this.shown) {
      this.shown = kind;
      for (const [other, button] of this.buttons) {
        button.classList.toggle('active', other === kind);
        button.ariaPressed = String(other === kind);
      }
    }
    const ready = charge >= 1;
    this.fill.style.scale = `${charge} 1`;
    const wait = Math.ceil((1 - charge) * HAZARD_CHARGE_SECONDS);
    setText(this.hint, ready ? hint : `Ready in ${wait}`);
    this.bar.classList.toggle('ready', ready);
    if (ready && !this.wasReady) pop(this.fill);
    this.wasReady = ready;
  }

  /** For a try that isn't allowed now. */
  refuse(): void {
    pop(this.hint);
  }
}

function createButton(kind: HazardKind, key: number): HTMLButtonElement {
  const { name, hint, color } = HAZARDS[kind];
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'trap-btn';
  button.title = hint;
  button.style.setProperty('--trap', `#${color.toString(16).padStart(6, '0')}`);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[kind]);
  svg.append(path);
  const label = document.createElement('span');
  label.textContent = name;
  const shortcut = document.createElement('span');
  shortcut.className = 'kbd';
  shortcut.textContent = String(key);
  button.append(svg, label, shortcut);
  return button;
}
