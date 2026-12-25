import {
  BufferGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OctahedronGeometry,
  Quaternion,
  Vector3,
} from 'three';
import {
  HAZARD_WARNING_SECONDS,
  LAVA_HALF_LENGTH,
  MAX_HAZARDS,
  SPIKE_HEIGHT,
  type HazardKind,
} from '../config/hazards';
import { clamp } from '../sim/math';
import { hazardInfo, type HazardSetup } from '../sim/hazards';
import type { Match } from '../sim/match';
import { BEAM } from './itemViews';

/** Above the ground, so that the two don't flicker through each other. */
const LIFT = 0.07;
const METEOR_START = 34;
const CRACK_PARTS = 11;
/** Rising and sinking back. */
const MOVE_SECONDS = 0.25;

/** A disc of radius 1 that bends down like the ground, once it is scaled by `bend`. */
const PATCH = createPatch();
const SPIKE = new ConeGeometry(1, SPIKE_HEIGHT + 0.4, 5).translate(0, SPIKE_HEIGHT / 2, 0);
const ARROW = new ConeGeometry(0.55, 0.9, 4);
const ROCK = new IcosahedronGeometry(1.5);
const EMBER = new OctahedronGeometry(1);
const RIM = new CylinderGeometry(1, 1, 0.16, 14, 1, true);

const Y_AXIS = new Vector3(0, 1, 0);
const up = new Vector3();
const along = new Vector3();
const middle = new Vector3();
const turn = new Quaternion();

interface View {
  root: Group;
  patch: Mesh<BufferGeometry, MeshBasicMaterial>;
  rim: Mesh<BufferGeometry, MeshBasicMaterial>;
  beam: Mesh<BufferGeometry, MeshBasicMaterial>;
  spike: Mesh<BufferGeometry, MeshLambertMaterial>;
  arrow: Mesh<BufferGeometry, MeshBasicMaterial>;
  rock: Mesh<BufferGeometry, MeshLambertMaterial>;
  crack: Group;
  lava: MeshBasicMaterial[];
  materials: (MeshBasicMaterial | MeshLambertMaterial)[];
  id: number;
}

/** A hazard that someone is aiming, but hasn't placed yet. */
export interface HazardPreview {
  kind: HazardKind;
  planet: number;
  up: Vector3;
  allowed: boolean;
}

const MAX_PREVIEWS = 4;
const REFUSED = 0xff2222;
const ROCK_COLOR = 0xffa040;
const LAVA_COLORS = [0xff5a00, 0xffb020];

/** What spectators do to the ground. A fixed number of views, made before the round starts. */
export class HazardViews {
  readonly object = new Group();
  /** Set this every frame. */
  previews: readonly HazardPreview[] = [];
  private readonly views: View[];
  private readonly ghosts: View[];

  constructor(private readonly match: Match) {
    this.views = Array.from({ length: MAX_HAZARDS }, createView);
    this.ghosts = Array.from({ length: MAX_PREVIEWS }, createView);
    for (const { materials } of this.ghosts) {
      for (const material of materials) {
        material.transparent = true;
        material.depthWrite = false;
      }
    }
    this.object.add(...[...this.views, ...this.ghosts].map(({ root }) => root));
  }

  update(): void {
    const hazards = [...this.match.hazards.values()];
    this.views.forEach((view, i) => {
      const hazard = hazards.at(i);
      view.root.visible = hazard !== undefined;
      if (!hazard) return;
      if (view.id !== hazard.id) this.place(view, hazard);
      this.animate(view, hazard);
    });
    this.ghosts.forEach((view, i) => {
      const preview = this.previews.at(i);
      view.root.visible = preview !== undefined;
      if (preview) this.showPreview(view, preview);
    });
  }

  /** The hazard as it will look, but see-through, and red where it isn't allowed. */
  private showPreview(view: View, { kind, planet, up, allowed }: HazardPreview): void {
    const { clock } = this.match;
    const shape = this.match.hazardShape(kind, planet, up);
    const hazard = { ...shape, id: -1, slot: 0, from: clock - 1, until: clock + 1 };
    this.place(view, hazard);
    this.animate(view, hazard);
    if (kind === 'METEOR') {
      view.rock.visible = true;
      view.rock.position.y = 3.5 + Math.sin(clock * 5) * 0.6;
    }
    view.beam.visible = true;
    view.rock.material.color.set(ROCK_COLOR);
    view.lava.forEach(({ color }, i) => color.set(LAVA_COLORS[i]));
    for (const material of view.materials) {
      material.opacity = 0.55;
      if (!allowed) material.color.set(REFUSED);
    }
    view.beam.material.opacity = 0.25;
  }

  dispose(): void {
    for (const { materials } of [...this.views, ...this.ghosts])
      for (const material of materials) material.dispose();
  }

  private place(view: View, hazard: HazardSetup): void {
    const { center, radius } = this.match.arena.planets[hazard.planet];
    const { color, radius: size } = hazardInfo(hazard);
    const { root, patch, rim, beam, spike, arrow, crack } = view;
    view.id = hazard.id;
    up.fromArray(hazard.up);
    root.position.copy(center).addScaledVector(up, radius + LIFT);
    root.quaternion.setFromUnitVectors(Y_AXIS, up);
    patch.scale.set(size, size ** 2 / radius, size);
    rim.scale.set(size, 1, size);
    rim.position.y = -(size ** 2) / radius / 2;
    for (const { material } of [patch, rim, beam, spike, arrow]) material.color.set(color);

    if (hazard.kind !== 'LAVA') return;
    // The crack is laid out in the root's own directions, so turn the arena's back first.
    turn.copy(root.quaternion).invert();
    along.fromArray(hazard.along).applyQuaternion(turn);
    crack.children.forEach((part, i) => {
      const angle = ((i / (CRACK_PARTS - 1)) * 2 - 1) * (LAVA_HALF_LENGTH / radius);
      middle.copy(Y_AXIS).multiplyScalar(Math.cos(angle)).addScaledVector(along, Math.sin(angle));
      part.quaternion.setFromUnitVectors(Y_AXIS, middle);
      part.position.copy(middle).multiplyScalar(radius).addScaledVector(Y_AXIS, -radius);
      part.scale.set(size * (i % 2 ? 1.15 : 0.9), 0.16, size * (i % 2 ? 0.95 : 1.2));
    });
  }

  private animate(view: View, hazard: HazardSetup): void {
    const { kind, from, until } = hazard;
    const { clock } = this.match;
    const { patch, rim, beam, spike, arrow, rock, crack } = view;
    const warning = clock < from;
    const pulse = 0.5 + 0.5 * Math.sin(clock * 16);
    const shown = clamp(Math.min(clock - from, until - clock) / MOVE_SECONDS, 0, 1);
    const on = (which: HazardKind) => kind === which && !warning;

    beam.visible = warning;
    rim.visible = kind !== 'LAVA';
    patch.visible = kind !== 'LAVA' && kind !== 'SPIKE' ? true : warning && kind === 'SPIKE';
    patch.material.opacity = warning ? 0.2 + pulse * 0.35 : PATCH_OPACITY[kind] * shown;
    if (kind === 'HOLE') patch.material.color.set(warning ? hazardInfo(hazard).color : 0x020108);

    spike.visible = on('SPIKE');
    spike.position.y = (shown - 1) * SPIKE_HEIGHT;
    arrow.visible = on('PAD');
    arrow.position.y = 0.7 + ((clock * 2.4) % 1) * 1.1;
    crack.visible = kind === 'LAVA';
    crack.scale.y = 1;
    for (const part of crack.children) part.visible = warning ? pulse > 0.45 : shown > 0.2;

    const left = clamp((from - clock) / HAZARD_WARNING_SECONDS, 0, 1);
    rock.visible = kind === 'METEOR' && warning;
    rock.position.y = left * METEOR_START;
    rock.rotation.set(clock * 5, clock * 3, 0);
  }
}

/** How solid the ground looks once a hazard works. */
const PATCH_OPACITY: Readonly<Record<HazardKind, number>> = {
  SPIKE: 0,
  HOLE: 0.96,
  LAVA: 0,
  ICE: 0.72,
  PAD: 0.7,
  METEOR: 0.6,
};

function createView(): View {
  const root = new Group();
  root.visible = false;
  const glow = (opacity: number) =>
    new MeshBasicMaterial({ transparent: true, opacity, depthWrite: false });
  const patch = new Mesh(PATCH, glow(0.5));
  const rim = new Mesh(RIM, new MeshBasicMaterial());
  const beam = new Mesh(BEAM, glow(0.4));
  const spike = new Mesh(SPIKE, new MeshLambertMaterial({ flatShading: true }));
  const arrow = new Mesh(ARROW, new MeshBasicMaterial());
  const rock = new Mesh(ROCK, new MeshLambertMaterial({ color: ROCK_COLOR, flatShading: true }));
  const crack = new Group();
  const lava = LAVA_COLORS.map((color) => new MeshBasicMaterial({ color }));
  for (let i = 0; i < CRACK_PARTS; i++) crack.add(new Mesh(EMBER, lava[i % 2]));
  root.add(patch, rim, beam, spike, arrow, rock, crack);
  const materials = [patch, rim, beam, spike, arrow, rock].map(({ material }) => material);
  return {
    root,
    patch,
    rim,
    beam,
    spike,
    arrow,
    rock,
    crack,
    lava,
    materials: [...materials, ...lava],
    id: 0,
  };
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
