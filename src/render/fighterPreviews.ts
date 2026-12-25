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
import { buildFighterRig, type FighterRig } from './fighterRig';
import type { Quality } from './quality';
import { createRenderer, LIGHT_UNIT } from './stage';

const SIZE = 160;

interface Preview {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D | null;
  color: number;
  angle: number;
  spin: number;
  dragging: boolean;
  shown: FighterId | null;
  rig: FighterRig | null;
}

/** The turning fighters on the lobby cards. One small renderer draws all of them in turn. */
export class FighterPreviews {
  private readonly renderer = createRenderer({ alpha: true, antialias: true });
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(36, 1, 0.1, 30);
  private readonly rimLight = new DirectionalLight(0xffffff, 0.85 * LIGHT_UNIT);
  private readonly pedestalEdge = new MeshBasicMaterial({ side: DoubleSide });
  private readonly previews: Preview[] = [];
  private time = 0;
  private turn = 0;

  constructor() {
    this.renderer.setSize(SIZE, SIZE, false);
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

  /** Draws a fighter into `canvas` from now on. Dragging `handle` turns it. */
  add(canvas: HTMLCanvasElement, handle: HTMLElement, color: number): void {
    canvas.width = SIZE;
    canvas.height = SIZE;
    const index = this.previews.length;
    const preview: Preview = {
      canvas,
      context: canvas.getContext('2d'),
      color,
      angle: index * 0.65,
      spin: index % 2 === 0 ? 0.9 : -0.9,
      dragging: false,
      shown: null,
      rig: null,
    };
    this.previews.push(preview);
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

  /** On LOW quality, each frame draws only one of the cards. */
  render(dt: number, fighters: readonly number[], quality: Quality): void {
    this.time += dt;
    this.turn = (this.turn + 1) % this.previews.length;
    this.previews.forEach((preview, i) => {
      if (!preview.dragging) preview.angle += dt * preview.spin;
      // Phones show one card at a time; skip the others.
      if (!preview.context || preview.canvas.offsetParent === null) return;
      if (quality === 'LOW' && i !== this.turn && preview.shown === FIGHTERS[fighters[i]].id)
        return;

      const { id } = FIGHTERS[fighters[i]];
      if (!preview.rig || preview.shown !== id) {
        preview.rig?.dispose();
        preview.rig = buildFighterRig(id, preview.color);
        preview.shown = id;
      }
      const { root, flames } = preview.rig;
      root.rotation.y = preview.angle;
      root.position.y = Math.sin(this.time * 3) * 0.035;
      for (const flame of flames) {
        flame.visible = true;
        flame.scale.y = 0.55 + Math.sin(this.time * 9) * 0.25;
      }
      this.rimLight.color.set(preview.color);
      this.pedestalEdge.color.set(preview.color);
      this.scene.add(root);
      this.renderer.render(this.scene, this.camera);
      this.scene.remove(root);
      preview.context.clearRect(0, 0, SIZE, SIZE);
      preview.context.drawImage(this.renderer.domElement, 0, 0, SIZE, SIZE);
    });
  }
}
