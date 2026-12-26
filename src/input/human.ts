import type { RiderInput } from '../sim/rider';
import type { Pad } from './gamepads';
import type { Keyboard, KeyScheme } from './keyboard';
import type { TouchControls } from './touch';

/** Reads what one person is doing, from their keys and, if they have them, touch and controller. */
export function readHuman(
  keyboard: Keyboard,
  keys: KeyScheme,
  touch: TouchControls | null,
  pad: Pad | null,
): RiderInput {
  const keySteer = Number(keyboard.isHeld(keys.right)) - Number(keyboard.isHeld(keys.left));
  const jumps = [keyboard.takePress(keys.jump), touch?.takeJump(), pad?.takeJump()];
  const powers = [keyboard.takePress(keys.power), touch?.takePower(), pad?.takePower()];
  const padJet = pad && (['b', 'x', 'rb', 'rt'] as const).some((button) => pad.isHeld(button));
  return {
    // Whoever steers most strongly wins.
    steer: [keySteer, touch?.steer ?? 0, pad?.steer ?? 0].reduce((a, b) =>
      Math.abs(b) > Math.abs(a) ? b : a,
    ),
    jumpHeld:
      keyboard.isHeld(keys.jump) || (touch?.jumpHeld ?? false) || (pad?.isHeld('a') ?? false),
    jetHeld: keyboard.isHeld(keys.jet) || (touch?.jetHeld ?? false) || (padJet ?? false),
    jumpPressed: jumps.includes(true),
    powerPressed: powers.includes(true),
  };
}
