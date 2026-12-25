import { Raycaster, Vector2, Vector3 } from 'three';
import type { Arena, Planet } from '../sim/arena';
import { safeNormalize } from '../sim/math';
import type { Viewport } from './stage';

const raycaster = new Raycaster();
const pointer = new Vector2();
const toCenter = new Vector3();

/** The spot on a planet under a point of the screen. `x` and `y` run from 0 to 1, from the top left. */
export function aimAt(
  arena: Arena,
  viewports: readonly Viewport[],
  x: number,
  y: number,
): { planet: Planet; up: Vector3 } | null {
  const fromBottom = 1 - y;
  const view = viewports.find(({ area: [left, bottom, width, height] }) => {
    const [dx, dy] = [x - left, fromBottom - bottom];
    return dx >= 0 && dx <= width && dy >= 0 && dy <= height;
  });
  if (!view) return null;
  const [left, bottom, width, height] = view.area;
  pointer.set(((x - left) / width) * 2 - 1, ((fromBottom - bottom) / height) * 2 - 1);
  raycaster.setFromCamera(pointer, view.camera);

  const { origin, direction } = raycaster.ray;
  let nearest = Infinity;
  let hit: Planet | null = null;
  for (const planet of arena.planets) {
    toCenter.subVectors(planet.center, origin);
    const ahead = toCenter.dot(direction);
    const inside = planet.radius ** 2 - (toCenter.lengthSq() - ahead ** 2);
    const distance = ahead - Math.sqrt(Math.max(0, inside));
    if (inside < 0 || distance <= 0 || distance >= nearest) continue;
    nearest = distance;
    hit = planet;
  }
  if (!hit) return null;
  const up = origin.clone().addScaledVector(direction, nearest).sub(hit.center);
  return { planet: hit, up: safeNormalize(up) };
}
