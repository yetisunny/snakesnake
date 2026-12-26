import { PerspectiveCamera, type Vector3 } from 'three';
import { clamp, easing } from '../sim/math';
import { shakeCamera } from './riderView';

const MIN_DISTANCE = 30;
const MAX_DISTANCE = 260;

/** A camera around the whole arena. Drag to turn it, scroll or pinch to zoom. */
export class OrbitCamera {
  readonly camera = new PerspectiveCamera(45, 1, 0.1, 520);
  /** Set to false while a rider's camera is on screen, so that touches steer instead. */
  enabled = true;
  private theta = 0.6;
  private phi = 1.15;
  private distance = 78;
  private readonly pointers = new Map<number, { x: number; y: number }>();

  constructor(screen: HTMLElement) {
    screen.addEventListener('pointerdown', (event) => {
      if (!this.enabled) return;
      screen.setPointerCapture(event.pointerId);
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    });
    screen.addEventListener('pointermove', this.drag);
    const release = (event: PointerEvent) => this.pointers.delete(event.pointerId);
    screen.addEventListener('pointerup', release);
    screen.addEventListener('pointercancel', release);
    screen.addEventListener(
      'wheel',
      (event) => {
        if (this.enabled) this.zoomBy(event.deltaY * 0.05);
      },
      { passive: true },
    );
  }

  setDistance(distance: number): void {
    this.distance = distance;
  }

  /** Moves to the side of the arena that this position is on. */
  faceFrom({ x, y, z }: Vector3): void {
    this.theta = Math.atan2(x, z);
    this.phi = clamp(Math.acos(y / Math.max(1, Math.hypot(x, y, z))), 0.15, Math.PI - 0.15);
  }

  /** As if someone dragged this far. */
  turn(dx: number, dy: number): void {
    this.theta -= dx * 0.0075;
    this.phi = clamp(this.phi - dy * 0.0075, 0.15, Math.PI - 0.15);
  }

  /** The lobby's slow turn around the arena, which also undoes any zoom. */
  drift(dt: number, restDistance: number): void {
    if (this.pointers.size === 0) this.theta += dt * 0.22;
    this.distance += (restDistance - this.distance) * easing(6, dt);
  }

  update(shake: number): void {
    this.camera.position.setFromSphericalCoords(this.distance, this.phi, this.theta);
    shakeCamera(this.camera, shake);
    this.camera.lookAt(0, 0, 0);
  }

  private readonly drag = (event: PointerEvent): void => {
    const pointer = this.pointers.get(event.pointerId);
    if (!pointer) return;
    const before = this.spread();
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (this.pointers.size === 1) {
      this.turn(dx, dy);
    } else {
      this.zoomBy((before - this.spread()) * 0.32);
    }
  };

  /** Distance between the first two fingers. */
  private spread(): number {
    const [a, b = a] = this.pointers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  private zoomBy(amount: number): void {
    this.distance = clamp(this.distance + amount, MIN_DISTANCE, MAX_DISTANCE);
  }
}
