/** Physical keys, by position, so they work on every keyboard layout. */
export interface KeyScheme {
  label: string;
  left: readonly string[];
  right: readonly string[];
  jump: readonly string[];
  jumpLabel: string;
  jet: readonly string[];
  /** What someone who is out does to everyone. */
  power: readonly string[];
  powerLabel: string;
}

export const SINGLE_PLAYER_KEYS: KeyScheme = {
  label: 'WASD / Arrows + Space',
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  jump: ['KeyW', 'ArrowUp'],
  jumpLabel: 'W',
  jet: ['Space', 'ShiftRight', 'ArrowDown'],
  power: ['KeyE', 'Enter'],
  powerLabel: 'E',
};

/** For up to four people at one keyboard. */
export const SHARED_KEYS: readonly KeyScheme[] = [
  {
    label: 'A/D · W · Space',
    left: ['KeyA'],
    right: ['KeyD'],
    jump: ['KeyW'],
    jumpLabel: 'W',
    jet: ['Space'],
    power: ['KeyE'],
    powerLabel: 'E',
  },
  {
    label: '◀/▶ · ▲ · RShift',
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    jump: ['ArrowUp'],
    jumpLabel: '▲',
    jet: ['ShiftRight', 'ArrowDown'],
    power: ['Enter'],
    powerLabel: 'Enter',
  },
  {
    label: 'J/L · I · K/U',
    left: ['KeyJ'],
    right: ['KeyL'],
    jump: ['KeyI'],
    jumpLabel: 'I',
    jet: ['KeyK', 'KeyU'],
    power: ['KeyO'],
    powerLabel: 'O',
  },
  {
    label: 'F/H · T · G/Y',
    left: ['KeyF'],
    right: ['KeyH'],
    jump: ['KeyT'],
    jumpLabel: 'T',
    jet: ['KeyG', 'KeyY'],
    power: ['KeyB'],
    powerLabel: 'B',
  },
];

const SCROLL_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Tab']);

export class Keyboard {
  /** Called once per key press, for keys that aren't about steering. */
  onPress: (code: string) => void = () => undefined;
  private readonly held = new Set<string>();
  private readonly pressed = new Set<string>();

  constructor() {
    window.addEventListener('keydown', (event) => {
      const { target, code, repeat } = event;
      const typing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
      if (typing || document.querySelector('dialog[open]')) return;
      if (SCROLL_KEYS.has(code)) event.preventDefault();
      if (repeat) return;
      this.held.add(code);
      this.pressed.add(code);
      this.onPress(code);
    });
    window.addEventListener('keyup', ({ code }) => this.held.delete(code));
    window.addEventListener('blur', () => {
      this.held.clear();
    });
  }

  isHeld(codes: readonly string[]): boolean {
    return codes.some((code) => this.held.has(code));
  }

  /** True once for each press since the last call. */
  takePress(codes: readonly string[]): boolean {
    // Not `some`: it would stop at the first key and leave the others for the next tick.
    return codes.filter((code) => this.pressed.delete(code)).length > 0;
  }

  /** Forgets presses from before a round started. */
  clearPresses(): void {
    this.pressed.clear();
  }
}
