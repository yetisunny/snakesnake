import { LOW_FUEL } from '../config/tuning';
import { clamp } from '../sim/math';
import { byId, setText } from '../ui/dom';

/** PADS: joystick and buttons on screen. GESTURE: swipe anywhere to steer, tap to jump. */
export type TouchMode = 'PADS' | 'GESTURE' | 'OFF';

const MODES: readonly TouchMode[] = ['PADS', 'GESTURE', 'OFF'];
const MODE_LABELS: Record<TouchMode, string> = {
  PADS: 'Joystick',
  GESTURE: 'Swipe',
  OFF: 'Off',
};
/** A finger resting this long without moving means jump and hold. */
const HOLD_MS = 125;
const SWIPE_START = 11;
const HOLD_SWIPE_START = 14;
const SWIPE_RANGE = 62;
const SWIPE_DEAD_ZONE = 6;
const FUEL_RING_LENGTH = 282.74;

interface Finger {
  role: 'undecided' | 'steer' | 'jump';
  startX: number;
  startY: number;
  /** Steering is measured from here. It follows the finger, so turning back reacts at once. */
  anchorX: number;
  steer: number;
  holdTimer?: ReturnType<typeof setTimeout>;
}

/** Laptops with a touchscreen get swipes, which leave the picture free. */
function defaultMode(): TouchMode {
  if (matchMedia('(pointer: coarse)').matches) return 'PADS';
  return navigator.maxTouchPoints > 0 ? 'GESTURE' : 'OFF';
}

export class TouchControls {
  mode: TouchMode = defaultMode();
  jumpHeld = false;
  jetHeld = false;
  private active = false;
  private jumpPressed = false;
  private powerPressed = false;
  private gestureSteer = 0;
  private stickSteer = 0;
  /** The thumb on the joystick. The joystick is centred on `x` while it is held. */
  private thumb: { id: number; x: number; restX: number; moveY: number } | null = null;
  private readonly padSteer = { left: false, right: false };
  private readonly fingers = new Map<number, Finger>();

  private readonly gestureHud = byId('gesture-hud');
  private readonly gestureTip = byId('gesture-tip');
  private readonly gestureDot = byId('gesture-steer-dot');
  private readonly gestureFuel = byId('gesture-fuel-fill');
  private readonly gestureFuelText = byId('gesture-fuel-pct');
  private readonly pads = byId('mobile-controls');
  private readonly stickArea = byId('steer-area');
  private readonly stick = byId('steer-stick');
  private readonly knob = byId('steer-knob');
  private readonly jumpButton = byId('btn-touch-jump');
  private readonly jetButton = byId('btn-touch-jet');
  private readonly fuelText = byId('touch-fuel-pct');
  private readonly fuelRing = document.querySelector<SVGElement>('#touch-fuel-arc');
  private readonly modeButton = byId('btn-touch-toggle');
  private readonly modeLabel = byId('touch-mode-label');

  constructor(private readonly screen: HTMLElement) {
    screen.addEventListener('pointerdown', this.fingerDown);
    screen.addEventListener('pointermove', this.fingerMove);
    screen.addEventListener('pointerup', this.fingerUp);
    screen.addEventListener('pointercancel', this.fingerUp);
    this.bindStick();
    this.bindPads();
    window.addEventListener('blur', this.reset);
    document.addEventListener('visibilitychange', this.reset);
    this.showMode();
  }

  get enabled(): boolean {
    return this.mode !== 'OFF';
  }

  /** -1 to 1. */
  get steer(): number {
    if (this.mode === 'GESTURE') return this.gestureSteer;
    return Number(this.padSteer.right) - Number(this.padSteer.left) || this.stickSteer;
  }

  /** True once for each tap on jump since the last call. */
  takeJump(): boolean {
    const pressed = this.jumpPressed;
    this.jumpPressed = false;
    return pressed;
  }

  /** For the two buttons of someone who is out, which also work with a mouse. */
  pressGhost(): void {
    this.jumpPressed = true;
  }

  pressPower(): void {
    this.powerPressed = true;
  }

  takePower(): boolean {
    const pressed = this.powerPressed;
    this.powerPressed = false;
    return pressed;
  }

  nextMode(): void {
    this.mode = MODES[(MODES.indexOf(this.mode) + 1) % MODES.length];
    this.reset();
    this.showMode();
  }

  /** Shows the controls while a rider is being steered, and hides them otherwise. */
  setActive(active: boolean): void {
    if (this.active === active) return;
    this.active = active;
    this.reset();
    this.showMode();
    if (active) this.gestureTip.classList.remove('faded');
  }

  showFuel(fuel: number, grounded: boolean): void {
    if (!this.active || !this.enabled) return;
    const percent = `${Math.round(fuel)}%`;
    const low = fuel <= LOW_FUEL;
    if (this.mode === 'GESTURE') {
      this.gestureFuel.style.width = percent;
      this.gestureFuel.classList.toggle('low', low);
      setText(this.gestureFuelText, percent);
    } else {
      if (this.fuelRing) {
        this.fuelRing.style.strokeDashoffset = String(FUEL_RING_LENGTH * (1 - fuel / 100));
      }
      setText(this.fuelText, percent);
      this.jetButton.classList.toggle('low-fuel', low);
      this.jumpButton.classList.toggle('airborne', !grounded);
    }
  }

  private showMode(): void {
    this.gestureHud.classList.toggle('show', this.active && this.mode === 'GESTURE');
    this.pads.classList.toggle('show', this.active && this.mode === 'PADS');
    this.modeButton.classList.toggle('touch-active', this.enabled);
    this.modeLabel.textContent = MODE_LABELS[this.mode];
  }

  private readonly reset = (): void => {
    for (const finger of this.fingers.values()) clearTimeout(finger.holdTimer);
    this.fingers.clear();
    this.jumpHeld = false;
    this.jetHeld = false;
    this.jumpPressed = false;
    this.padSteer.left = false;
    this.padSteer.right = false;
    this.setGestureSteer(0);
    this.releaseStick();
    for (const button of this.pads.querySelectorAll('.pressed')) button.classList.remove('pressed');
  };

  private pressJump(vibration: number): void {
    this.jumpPressed = true;
    // iPhones have no vibration support.
    if ('vibrate' in navigator) navigator.vibrate(vibration);
  }

  // --- Gestures on the whole screen ---

  private readonly fingerDown = (event: PointerEvent): void => {
    if (!this.active || this.mode !== 'GESTURE') return;
    event.preventDefault();
    this.screen.setPointerCapture(event.pointerId);
    this.gestureTip.classList.add('faded');
    const { clientX, clientY, pointerId } = event;
    const finger: Finger = {
      role: 'undecided',
      startX: clientX,
      startY: clientY,
      anchorX: clientX,
      steer: 0,
    };
    this.fingers.set(pointerId, finger);
    const steering = [...this.fingers.values()].some(({ role }) => role === 'steer');
    // With one finger steering, a second one can only mean jump, so there's nothing to wait for.
    if (steering) this.holdJump(finger);
    else {
      finger.holdTimer = setTimeout(() => {
        if (finger.role === 'undecided') this.holdJump(finger);
      }, HOLD_MS);
    }
  };

  private readonly fingerMove = (event: PointerEvent): void => {
    const finger = this.fingers.get(event.pointerId);
    if (!finger) return;
    event.preventDefault();
    const moved = Math.abs(event.clientX - finger.startX);
    if (finger.role === 'undecided' && moved >= SWIPE_START) {
      clearTimeout(finger.holdTimer);
      finger.role = 'steer';
    }
    if (finger.role === 'steer' || (finger.role === 'jump' && moved >= HOLD_SWIPE_START)) {
      const { clientX } = event;
      finger.anchorX = clamp(finger.anchorX, clientX - SWIPE_RANGE, clientX + SWIPE_RANGE);
      const offset = clientX - finger.anchorX;
      const strength = Math.max(0, Math.abs(offset) - SWIPE_DEAD_ZONE) / 46;
      finger.steer = Math.sign(offset) * Math.min(1, strength);
      this.combineFingers();
    }
  };

  private readonly fingerUp = (event: PointerEvent): void => {
    const finger = this.fingers.get(event.pointerId);
    if (!finger) return;
    clearTimeout(finger.holdTimer);
    this.fingers.delete(event.pointerId);
    if (finger.role === 'undecided' && event.type === 'pointerup') {
      this.pressJump(10);
      showRipple(event.clientX, event.clientY, false);
    }
    this.combineFingers();
  };

  private holdJump(finger: Finger): void {
    finger.role = 'jump';
    this.pressJump(14);
    showRipple(finger.startX, finger.startY, true);
    this.combineFingers();
  }

  private combineFingers(): void {
    const fingers = [...this.fingers.values()];
    this.jumpHeld = fingers.some(({ role }) => role === 'jump');
    const strongest = fingers.reduce(
      (steer, finger) => (Math.abs(finger.steer) > Math.abs(steer) ? finger.steer : steer),
      0,
    );
    this.setGestureSteer(strongest);
  }

  private setGestureSteer(steer: number): void {
    this.gestureSteer = steer;
    this.gestureDot.style.transform = `translate(calc(-50% + ${steer * 28}px), -50%)`;
  }

  // --- Buttons on screen ---

  /**
   * The joystick comes to wherever the thumb lands in the lower left of the screen, so nobody has
   * to look for it.
   */
  private bindStick(): void {
    this.stickArea.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (this.thumb) return;
      const { clientX, clientY, pointerId: id } = event;
      const { left, right, top, bottom } = this.stick.getBoundingClientRect();
      const restX = (left + right) / 2;
      // On the joystick itself it stays put, so that pressing an arrow steers at once.
      const onStick = clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
      this.thumb = onStick
        ? { id, restX, x: restX, moveY: 0 }
        : { id, restX, x: clientX, moveY: clientY - (top + bottom) / 2 };
      this.stickArea.setPointerCapture(id);
      this.stick.classList.add('active');
      this.moveStick(event);
    });
    this.stickArea.addEventListener('pointermove', (event) => {
      this.moveStick(event);
    });
    const release = ({ pointerId }: PointerEvent) => {
      if (this.thumb?.id === pointerId) this.releaseStick();
    };
    this.stickArea.addEventListener('pointerup', release);
    this.stickArea.addEventListener('pointercancel', release);
  }

  private moveStick({ clientX, pointerId }: PointerEvent): void {
    const { thumb } = this;
    if (thumb?.id !== pointerId) return;
    const travel = Math.max(24, this.stick.offsetWidth / 2 - 32);
    // It follows a thumb that goes too far, so turning back reacts at once.
    thumb.x = clamp(thumb.x, clientX - travel, clientX + travel);
    this.stick.style.translate = `${thumb.x - thumb.restX}px ${thumb.moveY}px`;
    const offset = clientX - thumb.x;
    const strength = Math.min(1, Math.max(0, Math.abs(offset / travel) - 0.1) / 0.72);
    this.setStick(Math.sign(offset) * strength, offset);
  }

  private releaseStick(): void {
    this.thumb = null;
    this.stick.classList.remove('active');
    this.stick.style.translate = '';
    this.setStick(0, 0);
  }

  private setStick(steer: number, offset: number): void {
    this.stickSteer = steer;
    this.knob.style.transform = `translate(calc(-50% + ${offset}px), -50%)`;
    this.stick.classList.toggle('steer-left', steer < -0.05);
    this.stick.classList.toggle('steer-right', steer > 0.05);
    this.stick.setAttribute('aria-valuenow', String(Math.round(steer * 100)));
  }

  private bindPads(): void {
    bindHold(byId('btn-steer-left'), (held) => (this.padSteer.left = held));
    bindHold(byId('btn-steer-right'), (held) => (this.padSteer.right = held));
    bindHold(this.jetButton, (held) => (this.jetHeld = held));
    bindHold(this.jumpButton, (held) => {
      this.jumpHeld = held;
      if (held) this.pressJump(10);
    });
    const layoutButton = byId('btn-steer-mode');
    layoutButton.addEventListener('click', () => {
      this.reset();
      const buttons = byId('touch-zone-left').classList.toggle('dpad-mode');
      layoutButton.textContent = buttons ? 'Use joystick' : 'Use buttons';
    });
  }
}

function bindHold(button: HTMLElement, onChange: (held: boolean) => void): void {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    button.classList.add('pressed');
    onChange(true);
  });
  const release = () => {
    button.classList.remove('pressed');
    onChange(false);
  };
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
}

function showRipple(x: number, y: number, holding: boolean): void {
  const ripple = document.createElement('div');
  ripple.className = holding ? 'gesture-ripple jet' : 'gesture-ripple';
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;
  ripple.addEventListener('animationend', () => {
    ripple.remove();
  });
  document.body.append(ripple);
}
