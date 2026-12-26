import { PerspectiveCamera, Vector3 } from 'three';
import { clamp, easing } from '../sim/math';
import type { Overhead } from './overhead';
import { shakeCamera } from './riderView';

const MIN_DISTANCE = 30;
const MAX_DISTANCE = 260;

/** How fast it moves away from a rider, once someone turns or zooms. */
const LEAVE_SPEED = 4;
const look = new Vector3();
const up = new Vector3();

/** A camera around the whole arena, or above one rider until someone takes over. Drag to turn it, scroll or pinch to zoom. */
export class OrbitCamera {
  readonly camera = new PerspectiveCamera(45, 1, 0.1, 520);
  /** Set to false while a rider's camera is on screen, so that touches steer instead. */
  enabled = true;
  /** 1 is right above a rider, and 0 is around the whole arena. */
  private near = 0;
  /** Whether someone turned or zoomed since `watch`. */
  private taken = false;
  /** The last view above a rider. */
  private readonly above = { position: new Vector3(), focus: new Vector3(), top: new Vector3() };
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
        if (!this.enabled) return;
        this.taken = true;
        this.zoomBy(event.deltaY * 0.05);
      },
      { passive: true },
    );
  }

  setDistance(distance: number): void {
    this.distance = distance;
  }

  /** Starts out above a rider again. */
  watch(): void {
    this.taken = false;
  }

  get isTaken(): boolean {
    return this.taken;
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

  /** `overhead` is null when there is nobody to watch. */
  update(dt: number, shake: number, overhead: Overhead | null): void {
    const { camera } = this;
    const watching = overhead !== null && !this.taken;
    if (watching) {
      this.near = 1;
      this.faceFrom(overhead.position);
    } else {
      this.near *= 1 - easing(LEAVE_SPEED, dt);
      if (this.near < 0.001) this.near = 0;
    }
    if (watching) {
      this.above.position.copy(overhead.position);
      this.above.focus.copy(overhead.focus);
      this.above.top.copy(overhead.top);
    }
    camera.position
      .setFromSphericalCoords(this.distance, this.phi, this.theta)
      .lerp(this.above.position, this.near);
    shakeCamera(camera, shake);
    camera.up.copy(up.set(0, 1, 0).lerp(this.above.top, this.near).normalize());
    camera.lookAt(look.copy(this.above.focus).multiplyScalar(this.near));
  }

  private readonly drag = (event: PointerEvent): void => {
    const pointer = this.pointers.get(event.pointerId);
    if (!pointer) return;
    const before = this.spread();
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (dx !== 0 || dy !== 0) this.taken = true;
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
