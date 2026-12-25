import type { RiderInput } from '../sim/rider';
import type { Keyboard, KeyScheme } from './keyboard';
import type { TouchControls } from './touch';

/** Reads what one person at this device is doing, from their keys and, if given, the touchscreen. */
export function readHuman(
  keyboard: Keyboard,
  keys: KeyScheme,
  touch: TouchControls | null,
): RiderInput {
  const keySteer = Number(keyboard.isHeld(keys.right)) - Number(keyboard.isHeld(keys.left));
  const touchSteer = touch?.steer ?? 0;
  const keyJump = keyboard.takePress(keys.jump);
  const touchJump = touch?.takeJump() ?? false;
  return {
    steer: Math.abs(touchSteer) > 0.01 ? touchSteer : keySteer,
    jumpHeld: keyboard.isHeld(keys.jump) || (touch?.jumpHeld ?? false),
    jetHeld: keyboard.isHeld(keys.jet) || (touch?.jetHeld ?? false),
    jumpPressed: keyJump || touchJump,
  };
}
