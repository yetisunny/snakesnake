import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshLambertMaterial,
  OctahedronGeometry,
  type Object3D,
} from 'three';
import type { FighterId } from '../config/fighters';
import type { Hat } from '../sim/rules';

const paint = (color: number, glow = 0.35) =>
  new MeshLambertMaterial({
    color,
    emissive: color,
    emissiveIntensity: glow,
    flatShading: true,
    side: DoubleSide,
  });
/** Shared by all hats, like the shapes, so there is nothing to clean up after a round. */
const GOLD = paint(0xffc928);
const RUBY = paint(0xff3b6b);
const ORANGE = paint(0xff6a1a);
const WHITE = paint(0xffffff, 0.2);

const BAND = new CylinderGeometry(0.27, 0.23, 0.17, 10, 1, true);
const SPIKE = new ConeGeometry(0.085, 0.22, 4);
const JEWEL = new OctahedronGeometry(0.055);
const SPIKES = 5;

const BASE = new BoxGeometry(0.52, 0.05, 0.52);
const CONE = new CylinderGeometry(0.045, 0.19, 0.56, 9);
/** Just outside the cone, at a third and two thirds of its height. */
const STRIPES = [
  { shape: new CylinderGeometry(0.125, 0.154, 0.1, 9), y: 0.24 },
  { shape: new CylinderGeometry(0.078, 0.1, 0.08, 9), y: 0.4 },
];

/** Where the top of each fighter's head is: height, and distance behind the middle. */
export const HEAD_TOPS: Readonly<Record<FighterId, readonly [y: number, z: number]>> = {
  strider: [1.58, 0],
  viper: [1.12, -0.1],
  hopper: [1.17, 0],
  titan: [1.53, 0],
  mantis: [1.44, 0],
  astro: [1.6, 0],
};

/** A hat that stands on Y = 0. */
export function buildHat(hat: Hat): Object3D {
  const object = new Group();
  const add = (mesh: Mesh, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z);
    object.add(mesh);
  };
  if (hat === 'CROWN') {
    add(new Mesh(BAND, GOLD), 0, 0.085, 0);
    for (let i = 0; i < SPIKES; i++) {
      const angle = (i / SPIKES) * Math.PI * 2;
      const [x, z] = [Math.sin(angle), -Math.cos(angle)];
      add(new Mesh(SPIKE, GOLD), x * 0.255, 0.26, z * 0.255);
      add(new Mesh(JEWEL, RUBY), x * 0.265, 0.09, z * 0.265);
    }
  } else {
    add(new Mesh(BASE, ORANGE), 0, 0.025, 0);
    add(new Mesh(CONE, ORANGE), 0, 0.32, 0);
    for (const { shape, y } of STRIPES) add(new Mesh(shape, WHITE), 0, y, 0);
    // Nobody wears one of these straight.
    object.rotation.set(0.1, 0.3, 0.14);
  }
  return object;
}
