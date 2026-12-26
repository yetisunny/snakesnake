import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { Viewport } from './stage';

const FLIGHT_SECONDS = 0.8;

const direction = new Vector3();
const turn = new Quaternion();
const whole = new Quaternion();

/** Flies from one camera to the next, for one part of the screen, instead of jumping there. */
export class CameraFlight {
  private readonly camera = new PerspectiveCamera(45, 1, 0.1, 520);
  private target: PerspectiveCamera | null = null;
  private restarted = false;
  /** From 0 to 1. */
  private progress = 1;
  /** What was on screen last, and where the flight began. */
  private readonly shown = { position: new Vector3(), quaternion: new Quaternion(), fov: 45 };
  private readonly from = { position: new Vector3(), quaternion: new Quaternion(), fov: 45 };

  /** The next picture jumps straight to its camera. */
  cut(): void {
    this.target = null;
  }

  /** The camera is about to jump: fly to its new place as well. */
  restart(): void {
    this.restarted = true;
  }

  /** What to show in this frame, on the way to what `goal` shows. */
  follow(goal: Viewport, dt: number): Viewport {
    const { shown, from } = this;
    if (goal.camera !== this.target || this.restarted) {
      this.restarted = false;
      this.progress = this.target ? 0 : 1;
      this.target = goal.camera;
      from.position.copy(shown.position);
      from.quaternion.copy(shown.quaternion);
      from.fov = shown.fov;
    }
    this.progress = Math.min(1, this.progress + dt / FLIGHT_SECONDS);
    const view = this.progress < 1 ? this.between(goal) : goal;
    shown.position.copy(view.camera.position);
    shown.quaternion.copy(view.camera.quaternion);
    shown.fov = view.fov;
    return view;
  }

  private between(goal: Viewport): Viewport {
    const { camera, from } = this;
    const amount = this.progress ** 2 * (3 - 2 * this.progress);
    // Around the middle of the arena, as a straight line could go through the planet.
    const [start, end] = [from.position.length(), goal.camera.position.length()];
    direction.copy(from.position).normalize();
    whole.setFromUnitVectors(direction, camera.position.copy(goal.camera.position).normalize());
    camera.position
      .copy(direction)
      .applyQuaternion(turn.identity().slerp(whole, amount))
      .multiplyScalar(start + (end - start) * amount);
    camera.quaternion.slerpQuaternions(from.quaternion, goal.camera.quaternion, amount);
    return { ...goal, camera, fov: from.fov + (goal.fov - from.fov) * amount };
  }
}
