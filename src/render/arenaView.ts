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
  Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { ARENAS, type ArenaKey, type PlanetConfig } from '../config/arenas';
import type { Quality } from './quality';

/** Radius of a crater floor, relative to the planet's. */
const CRATER_DEPTH = 0.985;
const ATMOSPHERE_HEIGHT = 3.2;
/**
 * A glow fades out for a camera this close to it, or it would fill the screen from the inside.
 * Less than the space above the glow of the planet someone runs on.
 */
const ATMOSPHERE_FADE = 5;
/** Lines of a gravity shell fade in between these distances from the camera. */
const SHELL_FADE = [4, 12] as const;

type Overlay = Mesh<BufferGeometry, Material>;
type Grid = Mesh<BufferGeometry, MeshBasicMaterial>;

const GRID_OPACITY = 0.2;
const tinted = new Color();

/** Lets trails and riders on the far side shine through a little. */
const GLASS = { transparent: true, opacity: 0.84 };

const SURFACES: Readonly<Record<Quality, Material>> = {
  HIGH: new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.06,
    flatShading: true,
    ...GLASS,
  }),
  LOW: new MeshLambertMaterial({ vertexColors: true, flatShading: true, ...GLASS }),
};

/** The planets of one arena. */
export class ArenaView {
  readonly object = new Group();
  /** Atmosphere and gravity shells, which low quality leaves out. */
  private readonly shells: Overlay[] = [];
  private readonly surfaces: Mesh[] = [];
  private readonly grids: { grid: Grid; normal: Color }[] = [];
  /** Everything with a material of its own, to clean up afterwards. */
  private readonly overlays: Overlay[] = [];

  constructor(key: ArenaKey, quality: Quality) {
    const { planets } = ARENAS[key];
    for (const planet of planets) {
      const group = new Group();
      group.position.set(...planet.center);
      const surface = createSurface(planet);
      const grid = createGrid(surface, planet);
      this.grids.push({ grid, normal: new Color(...planet.atmosphere) });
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

  /** Lights up the lines on the ground in this colour, or puts them back to normal. */
  tint(color: number | null, strength = 1): void {
    for (const { grid, normal } of this.grids) {
      const { material } = grid;
      material.color.copy(normal);
      if (color !== null) material.color.lerp(tinted.setHex(color), strength);
      material.opacity = GRID_OPACITY + (color === null ? 0 : 0.6 * strength);
    }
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
    planet.radius >= 18 ? 4 : 3,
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
    const shade = inCrater(middle.normalize()) ? 0.2 + noise * 0.03 : 0.27 + noise * 0.06;
    const [red, green, blue] = planet.tint;
    // Raised to a power, which turns the slight tints into clear colours.
    color.setRGB(shade * red ** 3, shade * green ** 2, shade * blue ** 4);
    for (let k = 0; k < 3; k++) color.toArray(colors, (i + k) * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const surface = new Mesh(geometry);
  // Before everything else that is see-through, so that it still hides glows behind it.
  surface.renderOrder = -1;
  return surface;
}

/** Neon lines along the edges of the surface, in the colour of the planet's sky. */
function createGrid(surface: Mesh, { atmosphere }: PlanetConfig): Grid {
  const grid = new Mesh(
    surface.geometry,
    new MeshBasicMaterial({
      color: new Color(...atmosphere),
      wireframe: true,
      transparent: true,
      opacity: GRID_OPACITY,
    }),
  );
  grid.scale.setScalar(1.0015);
  return grid;
}

/** Shows how far a planet's pull reaches, in arenas where that matters. */
function createGravityShell({ radius }: PlanetConfig): Overlay {
  return new Mesh(
    new IcosahedronGeometry(radius + 8, 2),
    new ShaderMaterial({
      wireframe: true,
      transparent: true,
      depthWrite: false,
      uniforms: {
        tint: { value: new Color(0x7dd3fc) },
        fade: { value: new Vector2(...SHELL_FADE) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vToCamera;
        void main() {
          vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
          vToCamera = -viewPosition.xyz;
          gl_Position = projectionMatrix * viewPosition;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 tint;
        uniform vec2 fade;
        varying vec3 vToCamera;
        void main() {
          gl_FragColor = vec4(tint, 0.065 * smoothstep(fade.x, fade.y, length(vToCamera)));
          #include <colorspace_fragment>
        }`,
    }),
  );
}

/** A glow that is brightest at the planet's edge and fades out into space. */
function createAtmosphere({ radius, atmosphere }: PlanetConfig): Overlay {
  const outer = radius + ATMOSPHERE_HEIGHT;
  // How much the shell faces the camera right where the planet's edge covers it.
  const edge = Math.sqrt(1 - (radius / outer) ** 2);
  return new Mesh(
    new IcosahedronGeometry(outer, 10),
    new ShaderMaterial({
      transparent: true,
      side: BackSide,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        tint: { value: new Vector3(...atmosphere) },
        edge: { value: edge },
        fade: { value: new Vector2(outer, outer + ATMOSPHERE_FADE) },
      },
      vertexShader: /* glsl */ `
        uniform vec2 fade;
        varying vec3 vNormal;
        varying vec3 vToCamera;
        varying float vStrength;
        void main() {
          // Worked out per camera, as each part of a split screen has its own.
          vStrength = smoothstep(fade.x, fade.y, distance(cameraPosition, modelMatrix[3].xyz));
          vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normalize(position));
          vToCamera = -viewPosition.xyz;
          gl_Position = projectionMatrix * viewPosition;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 tint;
        uniform float edge;
        varying vec3 vNormal;
        varying vec3 vToCamera;
        varying float vStrength;
        void main() {
          float depth = max(dot(normalize(vNormal), -normalize(vToCamera)), 0.0) / edge;
          float glow = min(depth, 1.0);
          gl_FragColor = vec4(tint, glow * glow * glow * 0.8 * vStrength);
        }`,
    }),
  );
}
