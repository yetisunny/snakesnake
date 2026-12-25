import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Group,
  Line,
  LineBasicMaterial,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Vector3,
} from 'three';
import { nearestPlanet, type Arena } from '../sim/arena';
import { easing, safeNormalize } from '../sim/math';
import type { Entrant } from '../sim/match';
import { buildFighterRig, type FighterRig } from './fighterRig';

/** The ground shadow fades out towards this altitude. */
const SHADOW_ALTITUDE = 14;
const SHADOW_SHAPE = new CylinderGeometry(0.56, 0.56, 0.02, 12);
const Y_AXIS = new Vector3(0, 1, 0);

const matrix = new Matrix4();
const right = new Vector3();
const back = new Vector3();
const groundUp = new Vector3();
const ground = new Vector3();
const target = new Vector3();

/** Draws one rider, their shadow, and the camera that follows them. */
export class RiderView {
  readonly object = new Group();
  readonly camera = new PerspectiveCamera(62, 1, 0.1, 460);
  private readonly rig: FighterRig;
  private readonly shadow = new Mesh(
    SHADOW_SHAPE,
    new MeshBasicMaterial({ color: 0x050810, transparent: true, depthWrite: false }),
  );
  /** Line from the rider down to the ground, to help judge height. */
  private readonly tether: Line<BufferGeometry, LineBasicMaterial>;
  private readonly cameraPosition = new Vector3();
  private readonly cameraTarget = new Vector3();
  private lean = 0;
  private pitch = 0;
  private stride = 0;
  private squash = 1;

  constructor(
    private readonly entrant: Entrant,
    private readonly arena: Arena,
    color: number,
  ) {
    this.rig = buildFighterRig(entrant.fighter.id, color);
    const line = new BufferGeometry().setAttribute(
      'position',
      new BufferAttribute(new Float32Array(6), 3),
    );
    this.tether = new Line(
      line,
      new LineBasicMaterial({ color, transparent: true, opacity: 0.35 }),
    );
    this.tether.frustumCulled = false;
    this.object.add(this.rig.root, this.shadow, this.tether);

    const { pos, up, forward } = entrant.pose;
    this.cameraPosition.copy(pos).addScaledVector(up, 6.8).addScaledVector(forward, -12.4);
    this.cameraTarget.copy(pos).addScaledVector(forward, 5.4);
    this.camera.up.copy(up);
  }

  /** Stretches (above 1) or flattens (below 1) the body for a moment. */
  bounce(amount: number): void {
    this.squash = amount;
  }

  update(dt: number, shake: number): void {
    this.object.visible = this.entrant.alive;
    if (this.entrant.alive) {
      this.placeRig(dt);
      this.placeShadow();
    }
    this.moveCamera(dt, shake);
  }

  dispose(): void {
    this.rig.dispose();
    this.shadow.material.dispose();
    this.tether.geometry.dispose();
    this.tether.material.dispose();
  }

  private placeRig(dt: number): void {
    const { pose, state, fighter } = this.entrant;
    const { root, body, legs, arms, flames } = this.rig;
    right.crossVectors(pose.forward, pose.up).normalize();
    back.copy(pose.forward).negate();
    root.position.copy(pose.pos);
    root.quaternion.setFromRotationMatrix(matrix.makeBasis(right, pose.up, back));

    let pitch = 0;
    if (state.thrusting) pitch = 0.28;
    else if (!state.grounded) pitch = state.vel.dot(state.up) > 0 ? 0.16 : -0.16;
    this.lean += (-state.steer * 0.36 - this.lean) * easing(10, dt);
    this.pitch += (pitch - this.pitch) * easing(10, dt);
    this.squash += (1 - this.squash) * easing(12, dt);
    const width = 1 / Math.sqrt(Math.max(0.25, this.squash));
    body.rotation.set(this.pitch, 0, this.lean);
    body.scale.set(width, this.squash, width);

    if (state.grounded) {
      this.stride += dt * fighter.runSpeed * 1.35;
      const swing = Math.sin(this.stride) * 0.72;
      legs[0].rotation.x = swing;
      legs[1].rotation.x = -swing;
      arms[0].rotation.x = -swing * 0.85;
      arms[1].rotation.x = swing * 0.85;
    } else {
      legs[0].rotation.x = 0.52;
      legs[1].rotation.x = 0.34;
      for (const arm of arms) arm.rotation.x = -0.62;
    }
    for (const flame of flames) {
      flame.visible = state.thrusting;
      flame.scale.y = 0.75 + Math.random() * 0.65;
    }
  }

  private placeShadow(): void {
    const { pose, state } = this.entrant;
    const planet = nearestPlanet(this.arena, pose.pos);
    safeNormalize(groundUp.subVectors(pose.pos, planet.center));
    ground.copy(planet.center).addScaledVector(groundUp, planet.radius);

    this.shadow.visible = state.altitude < SHADOW_ALTITUDE;
    const strength = Math.max(0.2, 1 - state.altitude / SHADOW_ALTITUDE);
    this.shadow.position.copy(ground).addScaledVector(groundUp, 0.035);
    this.shadow.quaternion.setFromUnitVectors(Y_AXIS, groundUp);
    this.shadow.scale.setScalar(strength);
    this.shadow.material.opacity = 0.48 * strength;

    this.tether.visible = state.altitude > 0.35 && state.altitude < SHADOW_ALTITUDE;
    const ends = this.tether.geometry.getAttribute('position');
    ends.setXYZ(0, ground.x, ground.y, ground.z);
    ends.setXYZ(1, pose.pos.x, pose.pos.y, pose.pos.z);
    ends.needsUpdate = true;
  }

  private moveCamera(dt: number, shake: number): void {
    const { pos, up, forward } = this.entrant.pose;
    const follow = easing(7.5, dt);
    target.copy(pos).addScaledVector(up, 6.8).addScaledVector(forward, -12.4);
    this.cameraPosition.lerp(target, follow);
    this.cameraTarget.lerp(target.copy(pos).addScaledVector(forward, 5.6), follow);
    safeNormalize(this.camera.up.lerp(up, easing(5.5, dt)));
    this.camera.position.copy(this.cameraPosition);
    shakeCamera(this.camera, shake);
    this.camera.lookAt(this.cameraTarget);
  }
}

export function shakeCamera(camera: PerspectiveCamera, amount: number): void {
  if (amount < 0.001) return;
  camera.position.x += (Math.random() - 0.5) * amount;
  camera.position.y += (Math.random() - 0.5) * amount;
  camera.position.z += (Math.random() - 0.5) * amount;
}
