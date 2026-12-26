import { clamp } from '../sim/math';

export const MAX_PADS = 4;

/** Positions in the "standard" layout, which browsers use for all common controllers. */
const BUTTONS = {
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  lb: 4,
  rb: 5,
  lt: 6,
  rt: 7,
  back: 8,
  start: 9,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
} as const;
export type PadButton = keyof typeof BUTTONS;
const BUTTON_NAMES = Object.keys(BUTTONS) as PadButton[];

const DEAD_ZONE = 0.18;
/** How far a stick must go to count as a press in a menu. */
const MENU_ZONE = 0.6;

/** One controller, as it was at the start of this frame. */
export class Pad {
  readonly stick = { x: 0, y: 0 };
  readonly look = { x: 0, y: 0 };
  private held = new Set<PadButton>();
  private pressed = new Set<PadButton>();
  /** Remembered until the simulation has used it, as a frame may have no tick at all. */
  private jump = false;
  private power = false;

  constructor(readonly index: number) {}

  /** -1 to 1. */
  get steer(): number {
    return this.stick.x || Number(this.isHeld('right')) - Number(this.isHeld('left'));
  }

  /** Whether anything on it is being touched. */
  get busy(): boolean {
    const { stick, look } = this;
    return this.held.size > 0 || Math.hypot(stick.x, stick.y, look.x, look.y) > 0;
  }

  isHeld(button: PadButton): boolean {
    return this.held.has(button);
  }

  /** True during the frame in which the button went down. */
  wasPressed(button: PadButton): boolean {
    return this.pressed.has(button);
  }

  takeJump(): boolean {
    const { jump } = this;
    this.jump = false;
    return jump;
  }

  takePower(): boolean {
    const { power } = this;
    this.power = false;
    return power;
  }

  read({ axes, buttons }: Gamepad): void {
    const [x = 0, y = 0, lookX = 0, lookY = 0] = axes;
    Object.assign(this.stick, withoutDeadZone(x, y));
    Object.assign(this.look, withoutDeadZone(lookX, lookY));
    const held = new Set(BUTTON_NAMES.filter((name) => buttons.at(BUTTONS[name])?.pressed));
    if (x < -MENU_ZONE) held.add('left');
    if (x > MENU_ZONE) held.add('right');
    if (y < -MENU_ZONE) held.add('up');
    if (y > MENU_ZONE) held.add('down');
    this.pressed = new Set([...held].filter((name) => !this.held.has(name)));
    this.held = held;
    if (this.pressed.has('a')) this.jump = true;
    if (this.pressed.has('y')) this.power = true;
  }

  rumble(strength: number, milliseconds: number): void {
    const gamepad = navigator.getGamepads().at(this.index);
    // Not every browser and controller can do this.
    const actuator = gamepad?.vibrationActuator as GamepadHapticActuator | null | undefined;
    actuator
      ?.playEffect('dual-rumble', {
        duration: milliseconds,
        strongMagnitude: strength,
        weakMagnitude: strength,
      })
      .catch(() => undefined);
  }
}

/** Up to four controllers. Each keeps its seat, also when another one is switched off. */
export class Gamepads {
  /** The controller of the first person, the second, and so on. */
  readonly seats: (Pad | null)[] = Array.from({ length: MAX_PADS }, () => null);
  /** The one that was touched last. */
  latest: Pad | null = null;
  onChange: () => void = () => undefined;
  onLost: (seat: number) => void = () => undefined;

  get count(): number {
    return this.seats.filter((pad) => pad !== null).length;
  }

  /** Call once at the start of every frame. */
  poll(): void {
    // Missing on pages without https, such as a phone that opens the development server.
    if (!('getGamepads' in navigator)) return;
    const connected = navigator.getGamepads();
    this.seats.forEach((pad, seat) => {
      if (!pad || connected.at(pad.index)?.connected) return;
      this.seats[seat] = null;
      if (this.latest === pad) this.latest = null;
      this.onLost(seat);
      this.onChange();
    });
    for (const gamepad of connected) {
      if (!gamepad?.connected) continue;
      const pad = this.seats.find((one) => one?.index === gamepad.index) ?? this.seat(gamepad);
      if (!pad) continue;
      pad.read(gamepad);
      if (pad.busy) this.latest = pad;
    }
  }

  /** Forgets presses from before a round started. */
  clearPresses(): void {
    for (const pad of this.seats) {
      pad?.takeJump();
      pad?.takePower();
    }
  }

  private seat({ index }: Gamepad): Pad | null {
    const free = this.seats.indexOf(null);
    if (free < 0) return null;
    const pad = new Pad(index);
    this.seats[free] = pad;
    this.onChange();
    return pad;
  }
}

function withoutDeadZone(x: number, y: number): { x: number; y: number } {
  const length = Math.hypot(x, y);
  if (length < DEAD_ZONE) return { x: 0, y: 0 };
  const scale = (clamp(length, 0, 1) - DEAD_ZONE) / (1 - DEAD_ZONE) / length;
  return { x: x * scale, y: y * scale };
}
