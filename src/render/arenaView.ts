import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  Color,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { ARENAS, type ArenaKey, type PlanetConfig } from '../config/arenas';
import type { Quality } from './quality';

/** Radius of a crater floor, relative to the planet's. */
const CRATER_DEPTH = 0.985;

type Overlay = Mesh<BufferGeometry, Material>;

const SURFACES: Readonly<Record<Quality, Material>> = {
  HIGH: new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.06,
    flatShading: true,
  }),
  LOW: new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
};

/** The planets of one arena. */
export class ArenaView {
  readonly object = new Group();
  /** Atmosphere and gravity shells, which low quality leaves out. */
  private readonly shells: Overlay[] = [];
  private readonly surfaces: Mesh[] = [];
  /** Everything with a material of its own, to clean up afterwards. */
  private readonly overlays: Overlay[] = [];

  constructor(key: ArenaKey, quality: Quality) {
    const { planets } = ARENAS[key];
    for (const planet of planets) {
      const group = new Group();
      group.position.set(...planet.center);
      const surface = createSurface(planet);
      const grid = createGrid(planet);
      const shells = [createAtmosphere(planet)];
      if (planets.length > 1) shells.push(createGravityShell(planet));
      group.add(surface, grid, ...shells);
      this.surfaces.push(surface);
      this.shells.push(...shells);
      this.overlays.push(grid, ...shells);
      this.object.add(group);
    }
    this.setQuality(quality);
  }

  setQuality(quality: Quality): void {
    for (const shell of this.shells) shell.visible = quality === 'HIGH';
    for (const surface of this.surfaces) surface.material = SURFACES[quality];
  }

  dispose(): void {
    for (const { geometry } of this.surfaces) geometry.dispose();
    for (const { geometry, material } of this.overlays) {
      geometry.dispose();
      material.dispose();
    }
  }
}

/** A closed, faceted ball with a few craters. Exported for tests. */
export function createSurface(planet: PlanetConfig): Mesh {
  const geometry: BufferGeometry = new IcosahedronGeometry(
    planet.radius,
    planet.radius >= 24 ? 4 : 3,
  );
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const craters = Array.from({ length: 12 }, (_, i) => {
    const height = ((i * 0.37 + planet.radius * 0.11) % 1.8) - 0.9;
    const angle = i * 2.39996 + planet.center[0] * 0.1;
    const ring = Math.sqrt(1 - height * height);
    return {
      direction: new Vector3(ring * Math.cos(angle), height, ring * Math.sin(angle)),
      size: 0.17 + (i % 3) * 0.04,
    };
  });

  const inCrater = (direction: Vector3) =>
    craters.some((crater) => direction.distanceTo(crater.direction) < crater.size);

  // Corners sink, not whole triangles, so that neighbours stay attached to each other.
  const corner = new Vector3();
  const middle = new Vector3();
  for (let i = 0; i < position.count; i++) {
    corner.fromBufferAttribute(position, i);
    if (!inCrater(middle.copy(corner).normalize())) continue;
    corner.multiplyScalar(CRATER_DEPTH);
    position.setXYZ(i, corner.x, corner.y, corner.z);
  }

  const color = new Color();
  for (let i = 0; i < position.count; i += 3) {
    middle.set(0, 0, 0);
    for (let k = 0; k < 3; k++) middle.add(corner.fromBufferAttribute(position, i + k));
    const noise = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const shade = inCrater(middle.normalize()) ? 0.31 + noise * 0.04 : 0.39 + noise * 0.08;
    const [red, green, blue] = planet.tint;
    color.setRGB(shade * red, shade * green, shade * blue);
    for (let k = 0; k < 3; k++) color.toArray(colors, (i + k) * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new Mesh(geometry);
}

function createGrid({ radius }: PlanetConfig): Overlay {
  return new Mesh(
    new SphereGeometry(radius * 1.003, 22, 12),
    new MeshBasicMaterial({ color: 0xcbd5e1, wireframe: true, transparent: true, opacity: 0.12 }),
  );
}

/** Shows how far a planet's pull reaches, in arenas where that matters. */
function createGravityShell({ radius }: PlanetConfig): Overlay {
  return new Mesh(
    new IcosahedronGeometry(radius + 8, 2),
    new MeshBasicMaterial({
      color: 0x7dd3fc,
      wireframe: true,
      transparent: true,
      opacity: 0.065,
      depthWrite: false,
    }),
  );
}

function createAtmosphere({ radius, atmosphere }: PlanetConfig): Overlay {
  return new Mesh(
    new IcosahedronGeometry(radius * 1.065, 3),
    new ShaderMaterial({
      transparent: true,
      side: BackSide,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { tint: { value: new Vector3(...atmosphere) } },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vToCamera;
        void main() {
          vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vToCamera = normalize(-viewPosition.xyz);
          gl_Position = projectionMatrix * viewPosition;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 tint;
        varying vec3 vNormal;
        varying vec3 vToCamera;
        void main() {
          float rim = clamp(1.0 - max(dot(vNormal, -vToCamera), 0.0), 0.0, 1.0);
          gl_FragColor = vec4(tint, pow(rim, 3.2) * 0.62);
        }`,
    }),
  );
}
