import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { CameraFlight } from '../src/render/cameraFlight';
import type { Viewport } from '../src/render/stage';

function viewAt(x: number, y: number, z: number, fov: number): Viewport {
  const camera = new PerspectiveCamera();
  camera.position.set(x, y, z);
  camera.lookAt(0, 0, 0);
  return { camera, fov, area: [0, 0, 1, 1] };
}

describe('CameraFlight', () => {
  const near = viewAt(0, 30, 1, 62);
  const far = viewAt(0, -80, 0, 45);

  it('starts where the last camera was, goes around the planet and ends at the new one', () => {
    const flight = new CameraFlight();
    expect(flight.follow(near, 0.016)).toBe(near);
    const first = flight.follow(far, 0.001);
    expect(first.camera.position.distanceTo(near.camera.position)).toBeLessThan(0.1);
    let last = near.camera.position.clone();
    for (let i = 0; i < 60; i++) {
      const { camera } = flight.follow(far, 1 / 60);
      expect(camera.position.length()).toBeGreaterThan(29.9);
      expect(camera.position.distanceTo(last)).toBeLessThan(10);
      last = camera.position.clone();
    }
    expect(flight.follow(far, 0.016)).toBe(far);
  });

  it('turns back halfway without a jump', () => {
    const flight = new CameraFlight();
    flight.follow(near, 0.016);
    const halfway = flight.follow(far, 0.4).camera.position.clone();
    const back = flight.follow(near, 0.001).camera.position;
    expect(back.distanceTo(halfway)).toBeLessThan(0.1);
  });

  it('also flies when the same camera is about to jump', () => {
    const flight = new CameraFlight();
    const view = viewAt(0, 30, 1, 62);
    flight.follow(view, 0.016);
    view.camera.position.set(0, -80, 0);
    flight.restart();
    expect(flight.follow(view, 0.001).camera.position.y).toBeGreaterThan(29);
    expect(flight.follow(view, 1)).toBe(view);
  });

  it('jumps after a cut', () => {
    const flight = new CameraFlight();
    flight.follow(near, 0.016);
    flight.cut();
    expect(flight.follow(far, 0.016)).toBe(far);
  });
});
