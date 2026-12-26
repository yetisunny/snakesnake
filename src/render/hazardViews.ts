import {
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  TorusGeometry,
  Vector3,
} from 'three';
import { CHAOS_WARNING_SECONDS } from '../config/ghosts';
import { LAVA_HALF_WIDTH, LAVA_HEIGHT, METEOR_RADIUS, METEORS } from '../config/hazards';
import type { Planet } from '../sim/arena';
import type { HazardSetup } from '../sim/hazards';
import { clamp } from '../sim/math';
import type { Match } from '../sim/match';

/** Above the ground, so that the two don't flicker through each other. */
const LIFT = 0.07;
const METEOR_START = 40;
const METEOR_COLOR = 0xff7a4d;
/** Rising and sinking back. */
const MOVE_SECONDS = 0.3;

/** A disc of radius 1 that bends down like the ground, once it is scaled by its bend. */
const PATCH = createPatch();
const ROCK = new IcosahedronGeometry(2.4);
const RIM = new CylinderGeometry(1, 1, 0.16, 18, 1, true);

const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);
const up = new Vector3();

/** Meteors and rings of lava. A fixed number of views, made before the round starts. */
export class HazardViews {
  readonly object = new Group();
  private readonly meteors: MeteorView[];
  private readonly rings: LavaView[];

  constructor(private readonly match: Match) {
    this.meteors = Array.from({ length: METEORS }, () => new MeteorView());
    this.rings = match.arena.planets.map((planet) => new LavaView(planet));
    this.object.add(...[...this.meteors, ...this.rings].map(({ object }) => object));
  }

  update(): void {
    const { clock, arena } = this.match;
    const hazards = [...this.match.hazards.values()];
    // All marks at once would tell nobody anything, so each comes with its own rock.
    const meteors = hazards.filter(
      ({ kind, from }) => kind === 'METEOR' && clock > from - CHAOS_WARNING_SECONDS,
    );
    this.meteors.forEach((view, i) => {
      const meteor = meteors.at(i);
      view.object.visible = meteor !== undefined;
      if (meteor) view.update(meteor, arena.planets[meteor.planet], clock);
    });
    this.rings.forEach((view, planet) => {
      const lava = hazards.find((hazard) => hazard.kind === 'LAVA' && hazard.planet === planet);
      view.object.visible = lava !== undefined;
      if (lava) view.update(lava, clock);
    });
  }

  dispose(): void {
    for (const view of [...this.meteors, ...this.rings]) view.dispose();
  }
}

/** A mark on the ground, and the rock that comes down on it. */
class MeteorView {
  readonly object = new Group();
  private readonly patch = new Mesh(
    PATCH,
    new MeshBasicMaterial({ color: METEOR_COLOR, transparent: true, depthWrite: false }),
  );
  private readonly rim = new Mesh(RIM, new MeshBasicMaterial({ color: METEOR_COLOR }));
  private readonly rock = new Mesh(
    ROCK,
    new MeshLambertMaterial({ color: 0xffa040, flatShading: true }),
  );

  constructor() {
    this.object.visible = false;
    this.object.add(this.patch, this.rim, this.rock);
  }

  update({ up: at, from, until }: HazardSetup, { center, radius }: Planet, clock: number): void {
    const { object, patch, rim, rock } = this;
    const bend = METEOR_RADIUS ** 2 / radius;
    up.fromArray(at);
    object.position.copy(center).addScaledVector(up, radius + LIFT);
    object.quaternion.setFromUnitVectors(Y_AXIS, up);
    patch.scale.set(METEOR_RADIUS, bend, METEOR_RADIUS);
    rim.scale.set(METEOR_RADIUS, 1, METEOR_RADIUS);
    rim.position.y = -bend / 2;

    const falling = clock < from;
    const left = clamp((from - clock) / CHAOS_WARNING_SECONDS, 0, 1);
    rim.visible = falling;
    patch.material.opacity = falling
      ? 0.2 + 0.35 * (1 - left)
      : 0.7 * clamp((until - clock) / (until - from), 0, 1);
    rock.visible = falling;
    rock.position.y = left * METEOR_START;
    rock.rotation.set(clock * 5, clock * 3, 0);
  }

  dispose(): void {
    for (const { material } of [this.patch, this.rim, this.rock]) material.dispose();
  }
}

/** Lava all the way around a planet. During the warning, it only blinks at the surface. */
class LavaView {
  readonly object: Mesh<TorusGeometry, MeshBasicMaterial>;

  constructor({ center, radius }: Planet) {
    // Sunk into the ground, so that it stands as high as the rules say.
    const middle = radius + LAVA_HEIGHT - LAVA_HALF_WIDTH;
    const segments = Math.round(radius * 5);
    this.object = new Mesh(
      new TorusGeometry(middle, LAVA_HALF_WIDTH, 6, segments),
      new MeshBasicMaterial({ transparent: true }),
    );
    this.object.position.copy(center);
    this.object.visible = false;
  }

  update({ up: at, from, until }: HazardSetup, clock: number): void {
    const { object } = this;
    const { material } = object;
    const wave = 0.5 + 0.5 * Math.sin(clock * (clock < from ? 18 : 6));
    const risen = clamp(Math.min(clock - from, until - clock) / MOVE_SECONDS, 0, 1);
    object.quaternion.setFromUnitVectors(Z_AXIS, up.fromArray(at));
    // Growing by this little lifts it out of the ground all around.
    object.scale.setScalar(
      1 - (1 - risen) * (LAVA_HEIGHT * 0.7 * (1 / object.geometry.parameters.radius)),
    );
    material.color.setRGB(1, 0.22 + 0.36 * wave, 0.04);
    material.opacity = clock < from ? 0.25 + 0.5 * wave : 1;
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}

function createPatch(): BufferGeometry {
  // The rings in between are what lets it bend.
  const rings = [1, 0.66, 0.33];
  const flat = new CircleGeometry(1, 18).rotateX(-Math.PI / 2);
  const outline = flat.getAttribute('position');
  const points: number[] = [];
  const at = (corner: number, size: number) => {
    const x = outline.getX(corner) * size;
    const z = outline.getZ(corner) * size;
    return [x, -(x * x + z * z) / 2, z];
  };
  for (let i = 1; i < outline.count - 1; i++) {
    rings.forEach((outer, k) => {
      const inner = rings[k + 1] ?? 0;
      points.push(...at(i, outer), ...at(i + 1, outer), ...at(i, inner));
      if (inner > 0) points.push(...at(i + 1, outer), ...at(i + 1, inner), ...at(i, inner));
    });
  }
  flat.dispose();
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3));
}
