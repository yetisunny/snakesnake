import type { Viewport } from './stage';

export type Area = Viewport['area'];

export const FULL_SCREEN: Area = [0, 0, 1, 1];

/** Columns and rows for this many people. */
function gridFor(people: number): readonly [columns: number, rows: number] {
  if (people <= 1) return [1, 1];
  if (people === 2) return [2, 1];
  return people <= 4 ? [2, 2] : [3, 2];
}

/** The parts of the screen for this many people, from the top left. Some may be left over. */
export function splitAreas(people: number): Area[] {
  const [columns, rows] = gridFor(people);
  return Array.from({ length: columns * rows }, (_, i): Area => {
    const row = Math.floor(i / columns);
    return [(i % columns) / columns, 1 - (row + 1) / rows, 1 / columns, 1 / rows];
  });
}
