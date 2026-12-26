import {
  BoxGeometry,
  CanvasTexture,
  CustomBlending,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';
import type { Planet } from '../sim/arena';
import { safeNormalize } from '../sim/math';
import { pop } from './crashes/timing';

const POP_SECONDS = 0.25;
/** Tall enough to stick out above the trail that ends here. */
const SIZE = 1.35;

/** Shared by everyone, like the shapes. */
const STONE = new MeshLambertMaterial({
  color: 0xaab4cc,
  flatShading: true,
  blending: CustomBlending,
});
const SOIL = new MeshLambertMaterial({
  color: 0x4a4f78,
  flatShading: true,
  blending: CustomBlending,
});
const SLAB = new BoxGeometry(0.72, 0.8, 0.2).translate(0, 0.3, 0);
const ROUND = new CylinderGeometry(0.36, 0.36, 0.2, 12).rotateX(Math.PI / 2).translate(0, 0.7, 0);
const MOUND = new IcosahedronGeometry(0.62, 1).scale(1, 0.3, 0.8);
const CROSS = [
  new BoxGeometry(0.1, 0.5, 0.26).translate(0, 0.62, 0),
  new BoxGeometry(0.34, 0.1, 0.26).translate(0, 0.7, 0),
];

const LABEL = { width: 256, height: 56 };
const LABEL_SIZE = 3;

const up = new Vector3();
const right = new Vector3();
const back = new Vector3();
const matrix = new Matrix4();

/** A tiny gravestone with a name, for where somebody crashed. Only for show. */
export class Grave {
  readonly object = new Group();
  private readonly paint: MeshBasicMaterial;
  private readonly label: SpriteMaterial;
  /** Seconds since it came up. Below 0, it is still waiting. */
  private age = 0;

  constructor(name: string, color: string) {
    this.paint = new MeshBasicMaterial({ color, blending: CustomBlending });
    this.label = new SpriteMaterial({ map: drawName(name, color), depthWrite: false });
    const sign = new Sprite(this.label);
    sign.position.y = 1.55;
    sign.scale.set(LABEL_SIZE, (LABEL_SIZE * LABEL.height) / LABEL.width, 1);
    this.object.add(
      new Mesh(SLAB, STONE),
      new Mesh(ROUND, STONE),
      new Mesh(MOUND, SOIL),
      ...CROSS.map((shape) => new Mesh(shape, this.paint)),
      sign,
    );
    this.object.visible = false;
  }

  get used(): boolean {
    return this.object.visible || this.age < 0;
  }

  /** Comes up on the ground below `pos`, after so many seconds. */
  place(planet: Planet, pos: Vector3, forward: Vector3, delay: number): void {
    safeNormalize(up.subVectors(pos, planet.center));
    this.object.position.copy(planet.center).addScaledVector(up, planet.radius);
    safeNormalize(right.crossVectors(forward, up));
    back.crossVectors(right, up);
    this.object.quaternion.setFromRotationMatrix(matrix.makeBasis(right, up, back));
    this.age = -Math.max(delay, 0.01);
  }

  update(dt: number): void {
    if (!this.used || this.age >= POP_SECONDS) return;
    this.age += dt;
    this.object.visible = this.age >= 0;
    this.object.scale.setScalar(Math.max(0.01, SIZE * pop(this.age, 0, POP_SECONDS)));
  }

  dispose(): void {
    this.paint.dispose();
    this.label.map?.dispose();
    this.label.dispose();
  }
}

function drawName(name: string, color: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = LABEL.width;
  canvas.height = LABEL.height;
  const context = canvas.getContext('2d');
  if (context) {
    context.font = '38px "Lilita One", system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    context.lineWidth = 9;
    context.strokeStyle = 'rgba(7, 11, 20, 0.85)';
    context.fillStyle = color;
    const spot = [LABEL.width / 2, LABEL.height / 2, LABEL.width - 16] as const;
    context.strokeText(name, ...spot);
    context.fillText(name, ...spot);
  }
  return new CanvasTexture(canvas);
}
