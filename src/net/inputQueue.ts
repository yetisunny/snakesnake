import { NEUTRAL_INPUT, type RiderInput } from '../sim/rider';

/** More waiting inputs than this only add delay, so the oldest are skipped. */
const MAX_WAITING = 4;

/** Inputs from one guest, handed to the simulation one per tick. */
export class InputQueue {
  /** Number of the last input used. The guest needs it to know what to replay. */
  confirmed = 0;
  /** Ticks since the last new input. */
  starvedTicks = 0;
  private newest = 0;
  private waiting: { seq: number; input: RiderInput }[] = [];
  private held: RiderInput = NEUTRAL_INPUT;

  reset(): void {
    this.confirmed = 0;
    this.starvedTicks = 0;
    this.newest = 0;
    this.waiting = [];
    this.held = NEUTRAL_INPUT;
  }

  /** Adds the inputs that are new; messages overlap on purpose. `lastSeq` numbers the last one. */
  push(lastSeq: number, inputs: readonly RiderInput[]): void {
    inputs.forEach((input, i) => {
      const seq = lastSeq - inputs.length + 1 + i;
      if (seq <= this.newest) return;
      this.newest = seq;
      this.waiting.push({ seq, input });
    });
  }

  next(): RiderInput {
    // Presses in skipped inputs still count.
    let jumpPressed = false;
    let powerPressed = false;
    while (this.waiting.length > MAX_WAITING) {
      const skipped = this.take();
      jumpPressed ||= skipped?.jumpPressed ?? false;
      powerPressed ||= skipped?.powerPressed ?? false;
    }
    const input = this.take();
    if (input) {
      this.starvedTicks = 0;
      this.held = {
        ...input,
        jumpPressed: input.jumpPressed || jumpPressed,
        powerPressed: input.powerPressed || powerPressed,
      };
    } else {
      this.starvedTicks++;
      this.held = { ...this.held, jumpPressed: false, powerPressed: false };
    }
    return this.held;
  }

  private take(): RiderInput | undefined {
    const first = this.waiting.shift();
    if (first) this.confirmed = first.seq;
    return first?.input;
  }
}
