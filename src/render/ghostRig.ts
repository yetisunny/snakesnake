import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CustomBlending,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
} from 'three';
import type { FighterId } from '../config/fighters';
import { easing } from '../sim/math';

type Triple = readonly [number, number, number];

/** Something that shows whose ghost it is. */
interface Extra {
  shape: BufferGeometry;
  at: Triple;
  turn?: Triple;
  /** Adds the same part on the left side. `at` is the right one. */
  mirrored?: boolean;
}

interface GhostLook {
  /** Width, height and depth of the sheet. */
  size: Triple;
  /** Width and height of an eye, and how far it is tilted. */
  eye: readonly [width: number, height: number, tilt: number];
  extras: readonly Extra[];
}

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const cone = (r: number, h: number, sides: number) => new ConeGeometry(r, h, sides);

/** Ghosts face towards -Z and float a little above Y = 0. Shapes are shared by all riders. */
const LOOKS: Readonly<Record<FighterId, GhostLook>> = {
  // A headband that flutters behind.
  strider: {
    size: [1, 1, 1],
    eye: [0.09, 0.14, 0],
    extras: [
      { shape: new TorusGeometry(0.4, 0.055, 5, 14).rotateX(Math.PI / 2), at: [0, 1.62, 0] },
      { shape: box(0.09, 0.05, 0.5), at: [0.09, 1.58, 0.6], turn: [0.35, 0.25, 0], mirrored: true },
    ],
  },
  // Thin, with fins and angry eyes.
  viper: {
    size: [0.86, 1.02, 1.12],
    eye: [0.12, 0.08, 0.5],
    extras: [
      { shape: box(0.05, 0.36, 0.6), at: [0.42, 1.2, 0.24], turn: [0.3, 0, -0.5], mirrored: true },
      { shape: cone(0.12, 0.5, 4), at: [0, 1.84, 0.16], turn: [0.9, 0, 0] },
    ],
  },
  // Long ears.
  hopper: {
    size: [1.05, 0.9, 1.05],
    eye: [0.11, 0.15, 0],
    extras: [
      { shape: cone(0.11, 0.8, 6), at: [0.2, 1.95, 0.04], turn: [0.2, 0, -0.22], mirrored: true },
    ],
  },
  // Big, with horns.
  titan: {
    size: [1.35, 1.06, 1.2],
    eye: [0.13, 0.1, 0.25],
    extras: [
      { shape: cone(0.13, 0.5, 5), at: [0.42, 1.88, 0], turn: [0, 0, -0.7], mirrored: true },
    ],
  },
  // Feelers and folded wings.
  mantis: {
    size: [0.84, 1.1, 0.9],
    eye: [0.13, 0.17, -0.45],
    extras: [
      {
        shape: box(0.035, 0.62, 0.035),
        at: [0.2, 2.1, -0.1],
        turn: [-0.3, 0, -0.45],
        mirrored: true,
      },
      {
        shape: box(0.04, 0.8, 0.26),
        at: [0.34, 1.1, 0.34],
        turn: [0.35, 0, -0.35],
        mirrored: true,
      },
    ],
  },
  // A halo, for whoever was closest to heaven.
  astro: {
    size: [1.04, 0.96, 1.04],
    eye: [0.1, 0.13, 0],
    extras: [
      { shape: new TorusGeometry(0.32, 0.05, 5, 16).rotateX(Math.PI / 2), at: [0, 2.02, 0] },
    ],
  },
};

const SHEET = createSheet();
const ARM = cone(0.13, 0.42, 6);
const DOT = new IcosahedronGeometry(1, 1);
const OPACITY = 0.82;

export interface GhostRig {
  object: Group;
  hatStand: Group;
  /** Floats and sways. `steer` is from -1 to 1. */
  update: (dt: number, steer: number, stuck: boolean) => void;
  dispose: () => void;
}

/** A sheet with eyes, in a pale version of the rider's colour. */
export function buildGhostRig(id: FighterId, color: number): GhostRig {
  const { size, eye, extras } = LOOKS[id];
  const pale = new Color(0xffffff).lerp(new Color(color), 0.28);
  const seeThrough = { transparent: true, opacity: OPACITY, blending: CustomBlending };
  // These have the same settings as the fighter's own, so no new shaders are needed mid-round.
  const sheetPaint = new MeshLambertMaterial({
    color: pale,
    emissive: pale,
    emissiveIntensity: 0.35,
    flatShading: true,
    ...seeThrough,
  });
  const extraPaint = new MeshBasicMaterial({ color, ...seeThrough });
  const facePaint = new MeshBasicMaterial({ color: 0x120a2e, blending: CustomBlending });

  const object = new Group();
  const body = new Group();
  object.add(body);
  const sheet = new Mesh(SHEET, sheetPaint);
  sheet.scale.set(...size);
  body.add(sheet);

  const [width, height, depth] = size;
  const front = -0.39 * depth;
  const arms = [1, -1].map((side) => {
    const arm = new Mesh(ARM, sheetPaint);
    arm.position.set(0.44 * width * side, 1.08 * height, -0.24 * depth);
    body.add(arm);
    return { arm, side };
  });
  for (const side of [1, -1]) {
    const dot = new Mesh(DOT, facePaint);
    dot.position.set(0.16 * width * side, 1.46 * height, front);
    dot.rotation.z = eye[2] * side;
    dot.scale.set(eye[0], eye[1], 0.05);
    body.add(dot);
  }
  const mouth = new Mesh(DOT, facePaint);
  mouth.position.set(0, 1.18 * height, front - 0.04);
  mouth.scale.set(0.08, 0.12, 0.05);
  body.add(mouth);

  for (const { shape, at, turn = [0, 0, 0], mirrored } of extras) {
    for (const side of mirrored ? [1, -1] : [1]) {
      const extra = new Mesh(shape, extraPaint);
      extra.position.set(at[0] * side, at[1], at[2]);
      extra.rotation.set(turn[0], turn[1] * side, turn[2] * side);
      body.add(extra);
    }
  }

  const hatStand = new Group();
  hatStand.position.y = 1.76 * height;
  body.add(hatStand);

  /** From 0 to 1. */
  let stuck = 0;
  let time = Math.random() * 10;
  return {
    object,
    hatStand,
    update: (dt, steer, isStuck) => {
      time += dt;
      stuck += ((isStuck ? 1 : 0) - stuck) * easing(12, dt);
      const wave = Math.sin(time * 3.2);
      body.position.y = 0.16 + wave * 0.1;
      // Leans forward, and into its turns.
      body.rotation.set(-0.16 + wave * 0.04, 0, -steer * 0.3 + Math.sin(time * 2.1) * 0.06);
      // Pulled back by what it is stuck in, and shaking to get loose.
      body.rotation.x += stuck * 0.5;
      body.rotation.z += stuck * Math.sin(time * 38) * 0.1;
      const width = 1 - wave * 0.03 - stuck * 0.12;
      body.scale.set(width, 1 + wave * 0.045 - stuck * 0.2, width + stuck * 0.55);
      sheet.rotation.y = Math.sin(time * 1.7) * 0.25;
      for (const { arm, side } of arms) {
        arm.rotation.set(-1.25 + Math.sin(time * 4 + side) * 0.25, 0, -0.35 * side);
      }
    },
    dispose: () => {
      for (const paint of [sheetPaint, extraPaint, facePaint]) paint.dispose();
    },
  };
}

/** Round at the top and wider below, where it ends in waves. */
function createSheet(): BufferGeometry {
  const outline = [
    [0.5, 0.2],
    [0.46, 0.5],
    [0.42, 0.9],
    [0.41, 1.3],
    [0.37, 1.55],
    [0.24, 1.74],
    [0.001, 1.81],
  ].map(([x, y]) => new Vector2(x, y));
  const sheet = new LatheGeometry(outline, 20);
  const position = sheet.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) > 0.3) continue;
    const angle = Math.atan2(position.getZ(i), position.getX(i));
    position.setY(i, 0.2 + Math.sin(angle * 5) * 0.13);
  }
  sheet.computeVertexNormals();
  return sheet;
}
