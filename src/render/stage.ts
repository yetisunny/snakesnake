import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  ColorManagement,
  DirectionalLight,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Points,
  PointsMaterial,
  RingGeometry,
  Scene,
  Vector3,
  WebGLRenderer,
  type Object3D,
  type PerspectiveCamera,
  type WebGLRendererParameters,
} from 'three';
import { clamp } from '../sim/math';
import type { Quality } from './quality';

// The palette was picked by eye for plain RGB, so keep Three.js from converting any colours.
ColorManagement.enabled = false;

/** Three.js divides surface light by pi; multiplying here lets the lights below read as 0 to 1. */
export const LIGHT_UNIT = Math.PI;

/** Part of a picture, in pixels from the top left. */
export interface Tile {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Viewport {
  camera: PerspectiveCamera;
  /** Position and size as fractions of the screen, from the bottom left. */
  area: readonly [x: number, y: number, width: number, height: number];
  fov: number;
}

export function createRenderer(options: WebGLRendererParameters): WebGLRenderer {
  const renderer = new WebGLRenderer(options);
  renderer.outputColorSpace = LinearSRGBColorSpace;
  return renderer;
}

/** The canvas, the lights and the sky: everything that is there in the lobby and in a match. */
export class Stage {
  readonly scene = new Scene();
  private renderer: WebGLRenderer;
  private readonly stars = createStars();
  private readonly orbitals = createOrbitals();
  private quality: Quality = 'HIGH';

  constructor(private readonly container: HTMLElement) {
    this.renderer = this.openRenderer();
    this.scene.add(createSky(), this.stars, this.orbitals, ...createLights());

    window.addEventListener('resize', this.fit);
    window.visualViewport?.addEventListener('resize', this.fit);
    window.addEventListener('orientationchange', () => setTimeout(this.fit, 120));
    this.fit();
  }

  setQuality(quality: Quality): void {
    if (quality !== this.quality) {
      this.quality = quality;
      // Smooth edges can only be switched off by starting over with a new canvas.
      this.renderer.domElement.remove();
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      this.renderer = this.openRenderer();
    }
    this.stars.geometry.setDrawRange(0, quality === 'HIGH' ? STARS : LOW_STARS);
    this.orbitals.visible = quality === 'HIGH';
    this.fit();
  }

  /** Sizes the ring of rocks to the arena. */
  setArenaScale(scale: number): void {
    this.orbitals.scale.setScalar(scale);
  }

  render(dt: number, viewports: readonly Viewport[]): void {
    this.orbitals.rotation.y += dt * 0.04;
    const { innerWidth: width, innerHeight: height } = window;
    this.renderer.setScissorTest(viewports.length > 1);
    for (const { camera, area, fov } of viewports) {
      const [x, y, w, h] = [
        area[0] * width,
        area[1] * height,
        area[2] * width,
        area[3] * height,
      ].map(Math.round);
      this.renderer.setViewport(x, y, w, h);
      this.renderer.setScissor(x, y, w, h);
      fitCamera(camera, fov, w / Math.max(1, h));
      this.renderer.render(this.scene, camera);
    }
  }

  /**
   * Paints what each camera sees into `target`, side by side, and returns where each picture is.
   * Everything is copied at once, as each copy is slow without a graphics card.
   * Call it before `render`, which covers them up.
   */
  renderTiles(
    target: CanvasRenderingContext2D,
    cameras: readonly PerspectiveCamera[],
    fov: number,
    columns: number,
    size: { width: number; height: number },
  ): Tile[] {
    const { renderer } = this;
    const { domElement } = renderer;
    const ratio = renderer.getPixelRatio();
    const rows = Math.ceil(cameras.length / columns);
    // On a phone with low quality, the whole picture can be smaller than all of them together.
    const shrink = Math.min(
      1,
      domElement.width / (size.width * columns),
      domElement.height / (size.height * rows),
    );
    const width = Math.floor(size.width * shrink);
    const height = Math.floor(size.height * shrink);
    renderer.setScissorTest(true);
    const tiles = cameras.map((camera, i) => {
      const x = (i % columns) * width;
      const row = Math.floor(i / columns);
      const area = [x, (rows - 1 - row) * height, width, height].map((value) => value / ratio);
      const [left, bottom, across, tall] = area;
      renderer.setViewport(left, bottom, across, tall);
      renderer.setScissor(left, bottom, across, tall);
      fitCamera(camera, fov, width / height);
      renderer.render(this.scene, camera);
      return { x, y: row * height, width, height };
    });
    const [w, h] = [width * columns, height * rows];
    target.drawImage(domElement, 0, domElement.height - h, w, h, 0, 0, w, h);
    return tiles;
  }

  private openRenderer(): WebGLRenderer {
    const renderer = createRenderer({
      antialias: this.quality === 'HIGH',
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x080c15);
    this.container.append(renderer.domElement);
    return renderer;
  }

  private readonly fit = (): void => {
    this.renderer.setPixelRatio(
      this.quality === 'LOW' ? 1 : Math.min(window.devicePixelRatio || 1, 1.5),
    );
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };
}

/** Widens the view on portrait screens, where a normal angle would show too little to the sides. */
function fitCamera(camera: PerspectiveCamera, fov: number, aspect: number): void {
  const fitted = aspect < 1 ? Math.min(fov + 18, fov / clamp(aspect, 0.48, 1) ** 0.36) : fov;
  if (Math.abs(camera.fov - fitted) < 0.1 && Math.abs(camera.aspect - aspect) < 0.001) return;
  camera.fov = fitted;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
}

function createLights(): Object3D[] {
  const directional = (color: number, strength: number, x: number, y: number, z: number) => {
    const light = new DirectionalLight(color, strength * LIGHT_UNIT);
    light.position.set(x, y, z);
    return light;
  };
  return [
    new HemisphereLight(0xf1f5f9, 0x1e293b, 0.75 * LIGHT_UNIT),
    directional(0xffffff, 0.95, 60, 75, 50),
    directional(0x94a3b8, 0.45, -55, 20, 40),
    directional(0x7dd3fc, 0.5, -45, -40, -60),
  ];
}

const NEBULAE = [
  { at: new Vector3(0.7, 0.35, -0.62), size: 1.05, hex: 0x4c1d95 },
  { at: new Vector3(-0.75, 0.1, 0.65), size: 1.0, hex: 0x0e5a6e },
  { at: new Vector3(-0.35, -0.6, -0.7), size: 0.95, hex: 0x7a1f5c },
  { at: new Vector3(0.3, 0.85, 0.45), size: 0.7, hex: 0x1e3a8a },
].map((nebula) => ({ ...nebula, at: nebula.at.normalize() }));
const cloud = new Color();

function createSky(): Mesh {
  const radius = 280;
  const geometry = new IcosahedronGeometry(radius, 12);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const top = new Color(0x060a13);
  const middle = new Color(0x111a2e);
  const bottom = new Color(0x090d18);
  const color = new Color();
  const direction = new Vector3();
  for (let i = 0; i < position.count; i++) {
    direction.fromBufferAttribute(position, i).normalize();
    const height = direction.y;
    color.lerpColors(middle, height >= 0 ? top : bottom, Math.abs(height));
    // Painted into the corners once, so the clouds cost nothing per frame.
    for (const { at, size, hex } of NEBULAE) {
      const wobble = 0.12 * Math.sin(direction.x * 9 + direction.z * 7) * Math.sin(height * 8);
      const strength = Math.max(0, 1 - direction.distanceTo(at) / size + wobble);
      color.add(cloud.set(hex).multiplyScalar(strength * strength));
    }
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return new Mesh(
    geometry,
    new MeshBasicMaterial({ vertexColors: true, side: BackSide, depthWrite: false }),
  );
}

const STARS = 900;
const LOW_STARS = 260;

function createStars(): Points {
  const count = STARS;
  const palette = [0xffffff, 0xbae6fd, 0xfde68a, 0xfecdd3].map((hex) => new Color(hex));
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const radius = 165 + Math.random() * 90;
    const height = Math.random() * 2 - 1;
    const angle = Math.random() * Math.PI * 2;
    const ring = radius * Math.sqrt(1 - height * height);
    positions.set([ring * Math.cos(angle), radius * height, ring * Math.sin(angle)], i * 3);
    palette[i % palette.length].toArray(colors, i * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return new Points(
    geometry,
    new PointsMaterial({ size: 1.15, vertexColors: true, transparent: true, opacity: 0.85 }),
  );
}

/** A faint ring with a few rocks, built around a planet of radius 1. */
function createOrbitals(): Group {
  const group = new Group();
  const ring = new Mesh(
    new RingGeometry(1.75, 1.88, 48),
    new MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.14,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.set(Math.PI * 0.42, 0.25, 0);
  group.add(ring);

  const rock = new DodecahedronGeometry(0.055);
  const stone = new MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, flatShading: true });
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + 0.2;
    const distance = 1.68 + (i % 3) * 0.12;
    const mesh = new Mesh(rock, stone);
    mesh.position.set(Math.cos(angle) * distance, i % 2 ? 0.12 : -0.12, Math.sin(angle) * distance);
    mesh.scale.setScalar(0.75 + (i % 3) * 0.25);
    group.add(mesh);
  }
  return group;
}
