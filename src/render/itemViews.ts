import {
  AdditiveBlending,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Sprite,
  SpriteMaterial,
  Vector3,
  type BufferGeometry,
} from 'three';
import { MAX_ITEMS, POWER_UPS, type PowerUp } from '../config/powerUps';
import { nearestPlanet } from '../sim/arena';
import { safeNormalize } from '../sim/math';
import type { Match } from '../sim/match';
import type { Quality } from './quality';

/** Each kind has its own shape as well as its own colour, so colour isn't needed to tell. */
const SHAPES: Readonly<Record<PowerUp, BufferGeometry>> = {
  BOOST: new ConeGeometry(0.5, 1.15, 5),
};
const CAGE = new IcosahedronGeometry(1.05);
const BEAM_HEIGHT = 9;
/** A pillar of light that is visible from beyond the horizon. */
export const BEAM = new CylinderGeometry(0.07, 0.4, BEAM_HEIGHT, 8, 1, true).translate(
  0,
  BEAM_HEIGHT / 2,
  0,
);
/** Outlines on a 24 by 24 grid, drawn on the signs above the items. */
const ICONS: Readonly<Record<PowerUp, string>> = {
  BOOST: 'M13 2 4 14h6l-1 8 9-12h-6z',
};
const SIGN_WIDTH = 256;
const SIGN_HEIGHT = 72;

/** Made once and shared by all rounds. */
const signs = new Map<PowerUp, SpriteMaterial>();

/** An icon with a name, always facing the camera. */
function signFor(power: PowerUp): SpriteMaterial {
  let sign = signs.get(power);
  if (sign) return sign;
  const { name, color } = POWER_UPS[power];
  const canvas = document.createElement('canvas');
  canvas.width = SIGN_WIDTH;
  canvas.height = SIGN_HEIGHT;
  const context = canvas.getContext('2d');
  if (context) {
    const css = `#${color.toString(16).padStart(6, '0')}`;
    context.fillStyle = 'rgba(7, 11, 20, 0.78)';
    context.beginPath();
    context.roundRect(2, 2, SIGN_WIDTH - 4, SIGN_HEIGHT - 4, 34);
    context.fill();
    context.strokeStyle = css;
    context.lineWidth = 4;
    context.stroke();
    context.fillStyle = css;
    context.font = '38px "Lilita One", system-ui, sans-serif';
    context.textBaseline = 'middle';
    context.fillText(name, 76, SIGN_HEIGHT / 2 + 2);
    context.translate(22, 14);
    context.scale(1.85, 1.85);
    context.lineWidth = 2.2;
    context.lineJoin = 'round';
    context.stroke(new Path2D(ICONS[power]));
  }
  sign = new SpriteMaterial({ map: new CanvasTexture(canvas), depthWrite: false });
  signs.set(power, sign);
  return sign;
}

const Y_AXIS = new Vector3(0, 1, 0);
/** Items flash during their last seconds. */
const WARNING_SECONDS = 4;
const APPEAR_SECONDS = 0.7;

const up = new Vector3();
const turn = new Quaternion();

interface View {
  root: Group;
  gem: Mesh<BufferGeometry, MeshBasicMaterial>;
  cage: Mesh<BufferGeometry, MeshBasicMaterial>;
  beam: Mesh<BufferGeometry, MeshBasicMaterial>;
  sign: Sprite;
  id: number;
  /** Seconds since it appeared. */
  age: number;
}

/** The power-ups on the ground. A fixed number of views, shown when there is something to show. */
export class ItemViews {
  readonly object = new Group();
  private readonly views: View[];
  private time = 0;

  constructor(
    private readonly match: Match,
    quality: Quality,
  ) {
    this.views = Array.from({ length: MAX_ITEMS }, () => {
      const root = new Group();
      const gem = new Mesh(SHAPES.BOOST, new MeshBasicMaterial());
      const cage = new Mesh(
        CAGE,
        new MeshBasicMaterial({ wireframe: true, transparent: true, opacity: 0.45 }),
      );
      const beam = new Mesh(
        BEAM,
        new MeshBasicMaterial({
          transparent: true,
          opacity: 0.3,
          side: DoubleSide,
          depthWrite: false,
          blending: AdditiveBlending,
        }),
      );
      const sign = new Sprite(signFor('BOOST'));
      sign.position.y = 2.1;
      sign.scale.set(3.2, (3.2 * SIGN_HEIGHT) / SIGN_WIDTH, 1);
      root.add(gem, cage, beam, sign);
      root.visible = false;
      this.object.add(root);
      return { root, gem, cage, beam, sign, id: 0, age: 0 };
    });
    this.setQuality(quality);
  }

  setQuality(quality: Quality): void {
    for (const { cage } of this.views) cage.visible = quality === 'HIGH';
  }

  update(dt: number): void {
    this.time += dt;
    const items = [...this.match.items.values()];
    this.views.forEach((view, i) => {
      const item = items.at(i);
      view.root.visible = item !== undefined;
      if (!item) return;
      if (view.id !== item.id) {
        view.id = item.id;
        view.age = 0;
        view.root.position.fromArray(item.pos);
        const { center } = nearestPlanet(this.match.arena, view.root.position);
        safeNormalize(up.subVectors(view.root.position, center));
        view.root.quaternion.setFromUnitVectors(Y_AXIS, up);
        view.gem.geometry = SHAPES[item.power];
        view.sign.material = signFor(item.power);
        for (const { material } of [view.gem, view.cage, view.beam]) {
          material.color.set(POWER_UPS[item.power].color);
        }
      }
      // The light comes down first, and then the item pops out of the ground.
      view.age += dt;
      const progress = Math.min(1, view.age / APPEAR_SECONDS);
      view.beam.scale.set(
        1 + (1 - progress) * 4,
        Math.min(1, progress * 2.5),
        1 + (1 - progress) * 4,
      );
      const size = overshoot(Math.max(0, progress * 1.5 - 0.5));
      for (const part of [view.gem, view.cage]) part.scale.setScalar(size);
      view.sign.scale.set(3.2 * size, (3.2 * size * SIGN_HEIGHT) / SIGN_WIDTH, 1);
      const left = item.until - this.match.clock;
      view.gem.visible = left > WARNING_SECONDS || Math.floor(this.time * 6) % 2 === 0;
      view.gem.quaternion.setFromAxisAngle(Y_AXIS, this.time * 2.2);
      const spin = (1 - progress) * 9;
      view.gem.rotateY(spin);
      view.gem.position.y = Math.sin(this.time * 3 + i) * 0.14 - (1 - size) * 1.2;
      view.cage.quaternion.copy(turn.setFromAxisAngle(Y_AXIS, -this.time * 0.9));
    });
  }

  dispose(): void {
    for (const { gem, cage, beam } of this.views) {
      for (const { material } of [gem, cage, beam]) material.dispose();
    }
  }
}

/** From 0 to 1, going a little too far on the way. */
function overshoot(progress: number): number {
  const rest = progress - 1;
  return 1 + 2.7 * rest ** 3 + 1.7 * rest ** 2;
}
