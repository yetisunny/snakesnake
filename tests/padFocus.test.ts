import { describe, expect, it } from 'vitest';
import { boxTowards, type Box } from '../src/ui/padFocus';

function box(left: number, top: number, width: number, height: number): Box {
  return { left, top, right: left + width, bottom: top + height };
}

describe('boxTowards', () => {
  const [a, b, c] = [box(0, 0, 40, 40), box(50, 2, 40, 36), box(100, 0, 40, 40)];
  const wide = box(0, 80, 140, 50);

  it('goes to the nearest box in a row, although their heights differ', () => {
    expect(boxTowards(a, [c, b, wide], 'right')).toBe(1);
    expect(boxTowards(c, [a, b, wide], 'left')).toBe(1);
  });

  it('goes to a wide box below, and from there to the middle one above', () => {
    expect(boxTowards(c, [a, b, wide], 'down')).toBe(2);
    expect(boxTowards(wide, [a, b, c], 'up')).toBe(1);
  });

  it('stays put where there is nothing', () => {
    expect(boxTowards(a, [b, c, wide], 'up')).toBe(-1);
    expect(boxTowards(a, [b, c, wide], 'left')).toBe(-1);
  });
});
