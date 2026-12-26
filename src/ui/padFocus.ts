import type { Pad } from '../input/gamepads';

export type Direction = 'up' | 'down' | 'left' | 'right';
export type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;

const DIRECTIONS: readonly Direction[] = ['up', 'down', 'left', 'right'];
/** Text fields need a length, because every letter is picked by hand. */
const CONTROLS = 'button:not(:disabled), summary, input[maxlength], input[type=range]';
/** Where a controller begins on a screen: the first of these that is visible. */
const START = '[data-pad-start]';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const REPEAT_DELAY_MS = 380;
const REPEAT_MS = 110;
/** How much worse a step sideways is than one straight ahead. */
const SIDEWAYS = 3;

/** Finds the box that someone means by pressing a direction, or -1. */
export function boxTowards(from: Box, boxes: readonly Box[], direction: Direction): number {
  const start = facing(from, direction);
  let best = -1;
  let bestScore = Infinity;
  boxes.forEach((box, i) => {
    const { near, far, low, high } = facing(box, direction);
    const overlap = start.far - near;
    // Boxes in one row are never exactly the same height, so a small overlap is fine.
    if (overlap > Math.min(far - near, start.far - start.near) / 2) return;
    const aside = Math.max(0, low - start.high, start.low - high);
    const offCentre = Math.abs(low + high - start.low - start.high) / 2;
    const score = Math.max(0, -overlap) + aside * SIDEWAYS + offCentre * 0.1;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

/** A box as seen when looking in a direction: from its near to its far side, and across. */
function facing({ left, right, top, bottom }: Box, direction: Direction) {
  switch (direction) {
    case 'right':
      return { near: left, far: right, low: top, high: bottom };
    case 'left':
      return { near: -right, far: -left, low: top, high: bottom };
    case 'down':
      return { near: top, far: bottom, low: left, high: right };
    case 'up':
      return { near: -bottom, far: -top, low: left, high: right };
  }
}

/** The highlight that a controller moves over the buttons on screen. */
export class PadFocus {
  private root: HTMLElement | null = null;
  private current: HTMLElement | null = null;
  private visible = false;
  private editing: { input: HTMLInputElement; at: number } | null = null;
  private repeatAt = 0;

  constructor(private readonly onMove: () => void) {
    // Whoever takes the mouse or taps doesn't need it any more.
    document.addEventListener('pointerdown', () => {
      this.hide();
    });
  }

  show(root: HTMLElement): void {
    this.enter(root);
    this.visible = true;
    this.mark(this.usable() ?? this.start());
  }

  hide(): void {
    this.stopEditing();
    this.visible = false;
    this.mark(null);
  }

  /** Lets a controller work the buttons inside `root`. Call every frame. */
  update(root: HTMLElement, pad: Pad): void {
    this.enter(root);
    // Screens that fade in have nothing to point at in the beginning.
    if (this.visible && !this.current) this.mark(this.start());
    const direction = this.directionOf(pad);
    const chosen = pad.wasPressed('a');
    if (this.editing) {
      if (direction) this.edit(direction);
      if (chosen || pad.wasPressed('b') || pad.wasPressed('start')) this.stopEditing();
      return;
    }
    if (pad.wasPressed('b') && root instanceof HTMLDialogElement) {
      root.close();
      return;
    }
    if (!direction && !chosen) return;
    const current = this.visible ? this.usable() : null;
    if (!current) {
      // The first press only shows where you are. It may be the one that connected the controller.
      this.show(root);
    } else if (direction && isSlider(current) && (direction === 'left' || direction === 'right')) {
      slide(current, direction === 'right');
    } else if (direction) {
      this.move(current, direction);
    } else if (isSlider(current)) {
      return;
    } else if (current instanceof HTMLInputElement) {
      this.startEditing(current);
    } else {
      current.click();
      // That may have replaced the buttons, as when opening a room.
      if (this.visible) this.mark(this.usable() ?? this.start());
    }
  }

  /** True while the buttons of the controller pick letters. */
  get isEditing(): boolean {
    return this.editing !== null;
  }

  private enter(root: HTMLElement): void {
    if (this.root === root) return;
    this.stopEditing();
    this.root = root;
    this.mark(null);
    if (this.visible) this.mark(this.start());
  }

  /** The direction that was just pressed, and again and again while it is held. */
  private directionOf(pad: Pad): Direction | null {
    const now = performance.now();
    const pressed = DIRECTIONS.find((direction) => pad.wasPressed(direction));
    if (pressed) {
      this.repeatAt = now + REPEAT_DELAY_MS;
      return pressed;
    }
    const held = DIRECTIONS.find((direction) => pad.isHeld(direction));
    if (!held || now < this.repeatAt) return null;
    this.repeatAt = now + REPEAT_MS;
    return held;
  }

  private move(current: HTMLElement, direction: Direction): void {
    const others = this.controls().filter((element) => element !== current);
    const boxes = others.map((element) => element.getBoundingClientRect());
    const next = boxTowards(current.getBoundingClientRect(), boxes, direction);
    if (next < 0) return;
    this.mark(others[next]);
    this.onMove();
  }

  private controls(): HTMLElement[] {
    return [...(this.root?.querySelectorAll<HTMLElement>(CONTROLS) ?? [])].filter(isVisible);
  }

  private usable(): HTMLElement | null {
    const { current, root } = this;
    if (!current?.matches(CONTROLS) || !root?.contains(current)) return null;
    return isVisible(current) ? current : null;
  }

  private start(): HTMLElement | null {
    const controls = this.controls();
    return controls.find((element) => element.matches(START)) ?? controls.at(0) ?? null;
  }

  private mark(element: HTMLElement | null): void {
    if (element === this.current) return;
    this.current?.classList.remove('pad-focus');
    this.current = element;
    element?.classList.add('pad-focus');
    element?.scrollIntoView({ block: 'nearest' });
  }

  // --- Text, one letter at a time ---

  private startEditing(input: HTMLInputElement): void {
    this.editing = { input, at: Math.max(0, input.value.length - 1) };
    input.focus();
    if (!input.value) this.edit('up');
    this.selectLetter();
  }

  /** Up and down change a letter; left and right go to another one. */
  private edit(direction: Direction): void {
    if (!this.editing) return;
    const { input, at } = this.editing;
    const letters = Array.from(input.value);
    if (direction === 'left') {
      if (at === letters.length - 1 && at > 0) letters.pop();
      this.editing.at = Math.max(0, at - 1);
    } else if (direction === 'right') {
      if (at + 1 >= input.maxLength) return;
      this.editing.at = at + 1;
      letters[at + 1] ??= LETTERS[0];
    } else {
      const index = LETTERS.indexOf(letters.at(at)?.toUpperCase() ?? '');
      const step = direction === 'up' ? 1 : -1;
      letters[at] = index < 0 ? LETTERS[0] : (LETTERS.at((index + step) % LETTERS.length) ?? '');
    }
    input.value = letters.join('');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    this.selectLetter();
  }

  private selectLetter(): void {
    if (this.editing) {
      this.editing.input.setSelectionRange(this.editing.at, this.editing.at + 1);
    }
  }

  private stopEditing(): void {
    this.editing?.input.blur();
    this.editing = null;
  }
}

function isSlider(element: HTMLElement): element is HTMLInputElement {
  return element instanceof HTMLInputElement && element.type === 'range';
}

function slide(slider: HTMLInputElement, up: boolean): void {
  if (up) slider.stepUp();
  else slider.stepDown();
  slider.dispatchEvent(new Event('input', { bubbles: true }));
  slider.dispatchEvent(new Event('change', { bubbles: true }));
}

function isVisible(element: HTMLElement): boolean {
  return element.checkVisibility({ visibilityProperty: true });
}
