import {
  AdditiveBlending,
  BoxGeometry,
  ConeGeometry,
  CustomBlending,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';

// Paints are made like those of the riders and the power-ups, so that no crash needs new shaders.
export const matt = (color: number, opacity = 1) =>
  new MeshLambertMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.25,
    flatShading: true,
    blending: CustomBlending,
    transparent: opacity < 1,
    opacity,
  });
export const flat = (color: number, opacity = 1) =>
  new MeshBasicMaterial({
    color,
    blending: CustomBlending,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
  });
export const beamOf = (color: number) =>
  new MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.3,
    side: DoubleSide,
    depthWrite: false,
    blending: AdditiveBlending,
  });

export const STEEL = matt(0x7f8db8);
export const IRON = matt(0x3b4460);
export const GREEN = matt(0x58d63c);
export const BELLY_GREEN = matt(0xc8f06a);
export const RED = matt(0xe8344e);
export const GOLD = matt(0xffc928);
export const WOOD = matt(0xa8652f);
export const GREY = matt(0x64748b);
export const STORM = matt(0x4b5578);
export const PURPLE = matt(0x8b46e8);
export const SNOW = matt(0xf4f7ff);
export const ICE = matt(0x9fe4ff, 0.5);
export const SOAP = flat(0xbfe9ff, 0.28);
export const WATER = flat(0x5cc8ff, 0.7);
export const WIND = flat(0xc9d4ee, 0.32);
export const JELLY = matt(0x7dff6a, 0.5);
export const SEAWEED = matt(0x1f4a3a);
export const BLUE = matt(0x3f8cff);
export const PINK = matt(0xff8fc0);
export const ORANGE = matt(0xff8a2a);
export const BREAD = matt(0xe0a050);
export const CREAM = matt(0xfff0c4);
export const MEAT = matt(0x7a4226);
export const BLACK = flat(0x05050d);
export const WHITE = flat(0xffffff);
export const LAMP = flat(0xffe14d);
export const SKY = flat(0x5cc8ff);
export const LAVA = flat(0xff6a1a);

/** Seen from the inside as well, unlike the other iron. */
export const INSIDE_IRON = new MeshBasicMaterial({
  color: 0x3b4460,
  side: DoubleSide,
  transparent: true,
  blending: CustomBlending,
});

export const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
export const tube = (top: number, bottom: number, h: number, sides = 10) =>
  new CylinderGeometry(top, bottom, h, sides);
export const openTube = (top: number, bottom: number, h: number) =>
  new CylinderGeometry(top, bottom, h, 12, 1, true);
export const cone = (r: number, h: number, sides = 6) => new ConeGeometry(r, h, sides);
export const ball = (r: number, detail = 1) => new IcosahedronGeometry(r, detail);
export const EYE = ball(0.2);
export const PUPIL = ball(0.11);

export type Triple = readonly [number, number, number];
export const ORIGIN: Triple = [0, 0, 0];
export type Part = readonly [shape: BufferGeometry, paint: Material, at?: Triple, turn?: Triple];

export function build(...parts: Part[]): Group {
  const group = new Group();
  for (const [shape, paint, at = ORIGIN, turn = ORIGIN] of parts) {
    const mesh = new Mesh(shape, paint);
    mesh.position.set(...at);
    mesh.rotation.set(...turn);
    group.add(mesh);
  }
  return group;
}

/** The same thing a few times in a circle. */
export function around(count: number, radius: number, make: () => Object3D): Group {
  const circle = new Group();
  for (let i = 0; i < count; i++) {
    const arm = new Group();
    const object = make();
    object.position.z += radius;
    arm.rotation.y = (i / count) * Math.PI * 2;
    arm.add(object);
    circle.add(arm);
  }
  return circle;
}

export function together<T extends Record<string, Object3D | Object3D[]>>(parts: T) {
  const object = new Group();
  for (const part of Object.values(parts)) object.add(...(Array.isArray(part) ? part : [part]));
  return { object, ...parts };
}

/** Two eyes that look towards +X, where the camera ends up. */
export const eyes = (x: number, y: number, apart: number): Part[] =>
  [-1, 1].flatMap((side): Part[] => [
    [EYE, WHITE, [x, y, side * apart]],
    [PUPIL, BLACK, [x + 0.13, y, side * apart]],
  ]);

/** The same part on both sides. */
export const pair = (make: (side: number) => Part): Part[] => [-1, 1].map(make);
