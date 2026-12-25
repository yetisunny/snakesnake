import {
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  RingGeometry,
  Scene,
} from 'three';
import { FIGHTERS, type FighterId } from '../config/fighters';
import { FighterAnimation, type Motion } from './fighterAnimation';
import { buildFighterRig, type FighterRig } from './fighterRig';
import type { Quality } from './quality';
import { createRenderer, LIGHT_UNIT } from './stage';

/** Pixels of the big picture, and of the small ones in the list. */
const SIZE = 320;
const SMALL_SIZE = 96;
/** The small ones stand still, turned a little to the side. */
const SMALL_ANGLE = 0.45;
const SMALL_PER_FRAME = 2;
const STANDING: Motion = {
  speed: 0,
  steer: 0,
  climb: null,
  thrusting: false,
  boosted: false,
  cheering: false,
};

interface Preview {
  slot: number;
  size: number;
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D | null;
  color: number;
  angle: number;
  spin: number;
  dragging: boolean;
  shown: FighterId | null;
  rig: FighterRig | null;
  animation: FighterAnimation | null;
  /** Time since this card was last drawn. */
  waited: number;
}

/** The fighters in the lobby. One small renderer draws all of them in turn. */
export class FighterPreviews {
  private readonly renderer = createRenderer({ alpha: true, antialias: true });
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(36, 1, 0.1, 30);
  private readonly rimLight = new DirectionalLight(0xffffff, 0.85 * LIGHT_UNIT);
  private readonly pedestalEdge = new MeshBasicMaterial({ side: DoubleSide });
  private readonly previews: Preview[] = [];
  private turn = 0;

  constructor() {
    this.renderer.setSize(SIZE, SIZE, false);
    this.renderer.setScissorTest(true);
    this.camera.position.set(0, 1.45, 4.3);
    this.camera.lookAt(0, 0.85, 0);

    const keyLight = new DirectionalLight(0xfff1e0, 1.05 * LIGHT_UNIT);
    keyLight.position.set(3.2, 5, 4.2);
    this.rimLight.position.set(-3.5, 2.4, -3.5);
    const pedestal = new Mesh(
      new CylinderGeometry(0.76, 0.86, 0.14, 8),
      new MeshLambertMaterial({ color: 0x1e293b, flatShading: true }),
    );
    pedestal.position.y = -0.07;
    const edge = new Mesh(new RingGeometry(0.75, 0.83, 8), this.pedestalEdge);
    edge.rotation.x = -Math.PI / 2;
    edge.position.y = 0.01;
    this.scene.add(
      new HemisphereLight(0xf8fafc, 0x1e293b, 0.85 * LIGHT_UNIT),
      keyLight,
      this.rimLight,
      pedestal,
      edge,
    );
  }

  /** Draws a slot's fighter from now on. With a `handle` it is big, and turns when dragged. */
  add(slot: number, color: number, canvas: HTMLCanvasElement, handle?: HTMLElement): void {
    const size = handle ? SIZE : SMALL_SIZE;
    canvas.width = size;
    canvas.height = size;
    const preview: Preview = {
      slot,
      size,
      canvas,
      context: canvas.getContext('2d'),
      color,
      angle: SMALL_ANGLE,
      spin: handle ? 0.9 : 0,
      dragging: false,
      shown: null,
      rig: null,
      animation: null,
      waited: 0,
    };
    this.previews.push(preview);
    if (!handle) return;
    handle.addEventListener('pointerdown', (event) => {
      preview.dragging = true;
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove', (event) => {
      if (preview.dragging) preview.angle += event.movementX * 0.018;
    });
    const release = () => (preview.dragging = false);
    handle.addEventListener('pointerup', release);
    handle.addEventListener('pointercancel', release);
  }

  /** The small pictures take turns. On LOW quality, they also take turns with the big one. */
  render(dt: number, fighters: readonly number[], quality: Quality): void {
    this.turn++;
    // Only one big picture is on screen, and phones don't show the small ones.
    const visible = this.previews.filter(({ canvas }) => canvas.offsetParent !== null);
    for (const preview of visible) {
      if (!preview.dragging) preview.angle += dt * preview.spin;
      preview.waited += dt;
    }
    const big = visible.filter(({ size }) => size === SIZE);
    const small = visible.filter(({ size }) => size !== SIZE);
    const low = quality === 'LOW';
    if (!low || small.length === 0 || this.turn % 2 === 0) {
      for (const preview of big) this.draw(preview, fighters[preview.slot]);
      if (low) return;
    }
    if (small.length === 0) return;
    const count = low ? 1 : SMALL_PER_FRAME;
    const first = low ? (this.turn - 1) / 2 : this.turn * count;
    for (let i = 0; i < count; i++) {
      const preview = small[(first + i) % small.length];
      this.draw(preview, fighters[preview.slot]);
    }
  }

  private draw(preview: Preview, fighter: number): void {
    const { context, size, color } = preview;
    if (!context) return;
    const { id } = FIGHTERS[fighter];
    if (!preview.rig || preview.shown !== id) {
      preview.rig?.dispose();
      preview.rig = buildFighterRig(id, color);
      preview.shown = id;
      preview.animation = new FighterAnimation(preview.rig);
    }
    const { root } = preview.rig;
    root.rotation.y = preview.angle;
    preview.animation?.update(preview.waited, STANDING);
    preview.waited = 0;
    this.rimLight.color.set(color);
    this.pedestalEdge.color.set(color);
    this.scene.add(root);
    this.renderer.setViewport(0, 0, size, size);
    this.renderer.setScissor(0, 0, size, size);
    this.renderer.render(this.scene, this.camera);
    this.scene.remove(root);
    context.clearRect(0, 0, size, size);
    // WebGL counts from the bottom of the picture, and a canvas from the top.
    const { domElement } = this.renderer;
    context.drawImage(domElement, 0, SIZE - size, size, size, 0, 0, size, size);
  }
}
