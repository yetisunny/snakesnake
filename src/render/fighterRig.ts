import {
  BoxGeometry,
  ConeGeometry,
  CustomBlending,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  OctahedronGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import type { FighterId } from '../config/fighters';
import { LOW_FUEL } from '../config/tuning';
import { HEAD_TOPS } from './hats';

type Triple = readonly [number, number, number];
const NO_TURN: Triple = [0, 0, 0];
const FULL_SIZE: Triple = [1, 1, 1];

type Paint = 'accent' | 'glow' | 'white' | 'dark';

interface Part {
  shape: BufferGeometry;
  paint: Paint;
  at: Triple;
  turn?: Triple;
  scale?: Triple;
  /** Adds the same part on the left side. `at` is the right one. */
  mirrored?: boolean;
  /** Turns along when the fighter looks around. */
  head?: boolean;
}

/** A pair of arms or legs, swinging from `at` and its mirror image. */
interface Limbs {
  radius: number;
  length: number;
  paint: Paint;
  at: Triple;
}

interface Blueprint {
  parts: readonly Part[];
  legs: Limbs;
  arms: Limbs;
  /** Centre of the jetpack, which is the same for everyone. */
  pack: Triple;
}

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const tube = (top: number, bottom: number, h: number, sides: number) =>
  new CylinderGeometry(top, bottom, h, sides);
const cone = (r: number, h: number, sides: number) => new ConeGeometry(r, h, sides);

/** Fighters face towards -Z and stand on Y = 0. Shapes are shared by all riders. */
const BLUEPRINTS: Readonly<Record<FighterId, Blueprint>> = {
  strider: {
    parts: [
      { shape: box(0.46, 0.58, 0.3), paint: 'white', at: [0, 0.88, 0] },
      { shape: box(0.49, 0.15, 0.32), paint: 'accent', at: [0, 0.92, 0] },
      { shape: new OctahedronGeometry(0.24, 1), paint: 'white', at: [0, 1.4, 0], head: true },
      { shape: box(0.3, 0.11, 0.14), paint: 'glow', at: [0, 1.41, -0.17], head: true },
    ],
    legs: { radius: 0.085, length: 0.56, paint: 'dark', at: [0.14, 0.58, 0] },
    arms: { radius: 0.065, length: 0.46, paint: 'accent', at: [0.31, 1.08, 0] },
    pack: [0, 1.04, 0.28],
  },
  viper: {
    parts: [
      {
        shape: cone(0.42, 0.95, 4),
        paint: 'white',
        at: [0, 0.82, -0.05],
        turn: [-Math.PI / 2, 0, Math.PI / 4],
      },
      { shape: box(0.26, 0.16, 0.36), paint: 'glow', at: [0, 1.04, -0.1], head: true },
      {
        shape: box(0.06, 0.28, 0.46),
        paint: 'accent',
        at: [0.36, 0.92, 0.18],
        turn: [0, 0, -0.35],
        mirrored: true,
      },
    ],
    legs: { radius: 0.075, length: 0.5, paint: 'dark', at: [0.18, 0.54, 0] },
    arms: { radius: 0.05, length: 0.34, paint: 'accent', at: [0.34, 0.88, -0.05] },
    pack: [0, 1.02, 0.45],
  },
  hopper: {
    parts: [
      { shape: new IcosahedronGeometry(0.34), paint: 'white', at: [0, 0.86, 0] },
      { shape: box(0.34, 0.13, 0.14), paint: 'glow', at: [0, 0.94, -0.28] },
      {
        shape: cone(0.07, 0.48, 5),
        paint: 'accent',
        at: [0.14, 1.36, 0.04],
        turn: [-0.2, 0, -0.18],
        mirrored: true,
        head: true,
      },
    ],
    legs: { radius: 0.1, length: 0.62, paint: 'accent', at: [0.22, 0.62, 0] },
    arms: { radius: 0.06, length: 0.38, paint: 'dark', at: [0.34, 0.92, -0.06] },
    pack: [0, 1.0, 0.41],
  },
  titan: {
    parts: [
      { shape: box(0.68, 0.66, 0.44), paint: 'dark', at: [0, 0.92, 0] },
      { shape: box(0.56, 0.28, 0.48), paint: 'accent', at: [0, 0.98, 0] },
      { shape: box(0.34, 0.28, 0.32), paint: 'white', at: [0, 1.4, 0], head: true },
      { shape: box(0.26, 0.09, 0.1), paint: 'glow', at: [0, 1.41, -0.14], head: true },
    ],
    legs: { radius: 0.12, length: 0.56, paint: 'dark', at: [0.2, 0.58, 0] },
    arms: { radius: 0.1, length: 0.52, paint: 'white', at: [0.44, 1.12, 0] },
    pack: [0, 1.08, 0.36],
  },
  mantis: {
    parts: [
      {
        shape: new OctahedronGeometry(0.32),
        paint: 'dark',
        at: [0, 0.9, 0],
        scale: [0.9, 1.3, 0.75],
      },
      {
        shape: cone(0.22, 0.42, 4),
        paint: 'white',
        at: [0, 1.38, -0.04],
        turn: [-0.35, 0, 0],
        head: true,
      },
      { shape: box(0.28, 0.08, 0.14), paint: 'glow', at: [0, 1.36, -0.16], head: true },
      {
        shape: box(0.05, 0.58, 0.2),
        paint: 'accent',
        at: [0.28, 1.16, 0.22],
        turn: [-0.3, 0, -0.45],
        mirrored: true,
      },
    ],
    legs: { radius: 0.07, length: 0.58, paint: 'dark', at: [0.14, 0.58, 0] },
    arms: { radius: 0.055, length: 0.48, paint: 'accent', at: [0.29, 1.06, 0] },
    pack: [0, 1.04, 0.3],
  },
  astro: {
    parts: [
      { shape: tube(0.26, 0.24, 0.56, 7), paint: 'white', at: [0, 0.86, 0] },
      { shape: new IcosahedronGeometry(0.28, 1), paint: 'white', at: [0, 1.38, 0], head: true },
      { shape: new IcosahedronGeometry(0.22, 1), paint: 'glow', at: [0, 1.38, -0.12], head: true },
      { shape: box(1.18, 0.06, 0.34), paint: 'accent', at: [0, 1.02, 0.24] },
    ],
    legs: { radius: 0.085, length: 0.54, paint: 'white', at: [0.14, 0.56, 0] },
    arms: { radius: 0.065, length: 0.44, paint: 'accent', at: [0.32, 1.04, 0] },
    pack: [0, 1.02, 0.38],
  },
};

/** Height of the neck. */
const NECK = 1.18;
const FLAME = cone(0.07, 0.44, 6).rotateX(Math.PI);

/** The tank is a dark core with the fuel around it, so its level shows without any glass. */
const TANK_HEIGHT = 0.46;
const TANK = tube(0.115, 0.115, TANK_HEIGHT, 8);
/** Stands on Y = 0, so that it empties from the top. */
const FUEL = tube(0.14, 0.14, TANK_HEIGHT, 8).translate(0, TANK_HEIGHT / 2, 0);
const TANK_CAP = tube(0.11, 0.155, 0.07, 8);
const THRUSTER = tube(0.05, 0.075, 0.26, 6);
const THRUSTER_AT: Triple = [0.19, -0.13, 0];
const FUEL_COLOR = 0xffc02e;
const LOW_FUEL_COLOR = 0xff3b4e;

type Pair<T> = [left: T, right: T];

/** An arm or leg: `joint` is the shoulder or hip, `middle` the elbow or knee. */
export interface Limb {
  joint: Group;
  middle: Group;
}

export interface FighterRig {
  root: Group;
  /** Holds the body, so it can lean and squash without moving the rider. */
  body: Group;
  head: Group;
  /** On top of the head. */
  hatStand: Group;
  /** Visors, which can blink. */
  eyes: Mesh[];
  legs: Pair<Limb>;
  arms: Pair<Limb>;
  flames: Mesh[];
  /** Fills the tank on the back up to this percentage. */
  setFuel: (percent: number) => void;
  /** 1 is solid. */
  setOpacity: (opacity: number) => void;
  dispose: () => void;
}

export function buildFighterRig(id: FighterId, color: number): FighterRig {
  const paints: Record<Paint, Material> = {
    accent: new MeshPhongMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.42,
      shininess: 65,
      flatShading: true,
    }),
    glow: new MeshBasicMaterial({ color }),
    white: new MeshLambertMaterial({ color: 0xe2e8f0, flatShading: true }),
    dark: new MeshLambertMaterial({ color: 0x263142, flatShading: true }),
  };
  const fire = new MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.92 });
  const fuelPaint = new MeshBasicMaterial({ color: FUEL_COLOR });
  const materials: Material[] = [...Object.values(paints), fire, fuelPaint];
  // Looks like normal blending, but with that, three.js would need new shaders for a ghost.
  for (const material of materials) material.blending = CustomBlending;
  const { parts, legs, arms, pack } = BLUEPRINTS[id];
  const root = new Group();
  const body = new Group();
  const head = new Group();
  head.position.y = NECK;
  const eyes: Mesh[] = [];
  body.add(head);
  const hatStand = new Group();
  const [top, behind] = HEAD_TOPS[id];
  hatStand.position.set(0, top - NECK, behind);
  head.add(hatStand);
  root.add(body);

  for (const {
    shape,
    paint,
    at,
    turn = NO_TURN,
    scale = FULL_SIZE,
    mirrored,
    head: onHead,
  } of parts) {
    for (const side of mirrored ? [1, -1] : [1]) {
      const mesh = new Mesh(shape, paints[paint]);
      mesh.position.set(at[0] * side, at[1] - (onHead ? NECK : 0), at[2]);
      mesh.rotation.set(turn[0], turn[1] * side, turn[2] * side);
      mesh.scale.set(...scale);
      (onHead ? head : body).add(mesh);
      if (paint === 'glow' && shape instanceof BoxGeometry) eyes.push(mesh);
    }
  }

  const limbShapes: BufferGeometry[] = [];
  const addLimbs = ({ radius, length, paint, at }: Limbs, end: 'foot' | 'hand'): Pair<Limb> => {
    const half = length / 2;
    const upper = tube(radius, radius * 0.9, half, 6);
    const lower = tube(radius * 0.9, radius * 0.75, half, 6);
    const tip =
      end === 'foot'
        ? box(radius * 2.1, radius * 1.1, radius * 3.4).translate(0, 0, -radius * 0.8)
        : new OctahedronGeometry(radius * 1.35);
    limbShapes.push(upper, lower, tip);
    const limb = (side: number): Limb => {
      const joint = new Group();
      const middle = new Group();
      const thigh = new Mesh(upper, paints[paint]);
      const shin = new Mesh(lower, paints[paint]);
      const tipMesh = new Mesh(tip, paints[end === 'foot' ? 'accent' : 'white']);
      thigh.position.y = -half / 2;
      shin.position.y = -half / 2;
      tipMesh.position.y = -half;
      middle.position.y = -half;
      middle.add(shin, tipMesh);
      joint.add(thigh, middle);
      joint.position.set(at[0] * side, at[1], at[2]);
      body.add(joint);
      return { joint, middle };
    };
    return [limb(-1), limb(1)];
  };

  const jetpack = new Group();
  jetpack.position.set(...pack);
  body.add(jetpack);
  const attach = (shape: BufferGeometry, paint: Material, [x, y, z]: Triple): Mesh => {
    const mesh = new Mesh(shape, paint);
    mesh.position.set(x, y, z);
    jetpack.add(mesh);
    return mesh;
  };
  attach(TANK, paints.dark, [0, 0, 0]);
  attach(TANK_CAP, paints.white, [0, TANK_HEIGHT / 2 + 0.03, 0]);
  attach(TANK_CAP, paints.white, [0, -TANK_HEIGHT / 2 - 0.03, 0]).rotation.x = Math.PI;
  const fuel = attach(FUEL, fuelPaint, [0, -TANK_HEIGHT / 2, 0]);
  const flames = [1, -1].map((side) => {
    const [x, y, z] = THRUSTER_AT;
    attach(THRUSTER, paints.accent, [x * side, y, z]);
    const flame = attach(FLAME, fire, [x * side, y - 0.33, z]);
    flame.visible = false;
    return flame;
  });

  return {
    root,
    body,
    head,
    hatStand,
    eyes,
    legs: addLimbs(legs, 'foot'),
    arms: addLimbs(arms, 'hand'),
    flames,
    setFuel: (percent) => {
      fuel.visible = percent > 0;
      fuel.scale.y = Math.max(0.01, percent / 100);
      fuelPaint.color.setHex(percent <= LOW_FUEL ? LOW_FUEL_COLOR : FUEL_COLOR);
    },
    setOpacity: (opacity) => {
      for (const material of materials) {
        material.opacity = opacity;
        material.transparent = opacity < 1;
      }
    },
    dispose: () => {
      for (const item of [...materials, ...limbShapes]) item.dispose();
    },
  };
}
