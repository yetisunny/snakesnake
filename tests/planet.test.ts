import { expect, it } from 'vitest';
import { ARENAS, type ArenaKey } from '../src/config/arenas';
import { createSurface } from '../src/render/arenaView';

it.each(Object.keys(ARENAS) as ArenaKey[])('planets on %s have no gaps', (key) => {
  for (const planet of ARENAS[key].planets) {
    const position = createSurface(planet).geometry.getAttribute('position');
    const corner = (i: number) =>
      [position.getX(i), position.getY(i), position.getZ(i)].map((n) => n.toFixed(3)).join();
    const edges = new Map<string, number>();
    for (let i = 0; i < position.count; i += 3) {
      const corners = [corner(i), corner(i + 1), corner(i + 2)];
      corners.forEach((from, k) => {
        const edge = [from, corners[(k + 1) % 3]].sort().join('|');
        edges.set(edge, (edges.get(edge) ?? 0) + 1);
      });
    }
    // On a closed surface, exactly two triangles meet at every edge.
    expect([...edges.values()].filter((count) => count !== 2)).toEqual([]);
  }
});
