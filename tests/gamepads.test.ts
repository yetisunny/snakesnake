import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Gamepads } from '../src/input/gamepads';

describe('Gamepads', () => {
  let connected: (ReturnType<typeof createPad> | null)[];
  let pads: Gamepads;

  function createPad(index: number) {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false }));
    return { index, connected: true, axes: [0, 0, 0, 0], buttons };
  }

  function pad(index: number) {
    const one = connected.at(index);
    if (!one) throw new Error('No such controller');
    return one;
  }

  beforeEach(() => {
    connected = [0, 1, 2, 3].map(createPad);
    vi.stubGlobal('navigator', { getGamepads: () => connected });
    pads = new Gamepads();
    pads.poll();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('gives four controllers a seat each and leaves out a fifth', () => {
    connected.push(createPad(4));
    pads.poll();
    expect(pads.seats.map((seat) => seat?.index)).toEqual([0, 1, 2, 3]);
  });

  it('keeps the seats of the others when one is switched off, and fills the gap again', () => {
    const lost = vi.fn();
    pads.onLost = lost;
    connected[1] = null;
    pads.poll();
    expect(lost).toHaveBeenCalledWith(1);
    expect(pads.seats.map((seat) => seat?.index)).toEqual([0, undefined, 2, 3]);
    connected[1] = createPad(1);
    pads.poll();
    expect(pads.seats[1]?.index).toBe(1);
  });

  it('ignores a stick that is slightly off centre', () => {
    pad(0).axes = [0.1, 0.1, 0, 0];
    pads.poll();
    expect(pads.seats[0]?.steer).toBe(0);
    pad(0).axes = [-1, 0, 0, 0];
    pads.poll();
    expect(pads.seats[0]?.steer).toBeCloseTo(-1);
  });

  it('reports a press once, and remembers a jump until it is used', () => {
    pad(2).buttons[0].pressed = true;
    pads.poll();
    expect(pads.seats[2]?.wasPressed('a')).toBe(true);
    pads.poll();
    expect(pads.seats[2]?.wasPressed('a')).toBe(false);
    expect(pads.seats[2]?.takeJump()).toBe(true);
    expect(pads.seats[2]?.takeJump()).toBe(false);
  });
});
