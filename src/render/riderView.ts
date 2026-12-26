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
import { FighterAnimation } from './fighterAnimation';
import { buildFighterRig, type FighterRig } from './fighterRig';

/** Where the camera hangs behind a rider, and how far in front of them it looks. */
const CAMERA_HEIGHT = 9.4;
const CAMERA_DISTANCE = 11;
const CAMERA_AHEAD = 5;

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

/** How a body leaves after a crash: speeds upwards and forwards, and turns per second. */
const FALLS = [
  { up: 7, forward: -11, flip: 2.2, spin: 0.4 },
  { up: 15, forward: 3, flip: 0.5, spin: 3 },
  { up: 9, forward: 12, flip: -2.6, spin: 0 },
];
const FALL_SECONDS = 1.3;
const FALL_GRAVITY = 9;
const FULL_TURN = Math.PI * 2;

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
  private readonly animation: FighterAnimation;
  private fall: { style: (typeof FALLS)[number]; seconds: number } | null = null;
  /** Set for the winner of a round. */
  cheering = false;

  constructor(
    private readonly entrant: Entrant,
    private readonly arena: Arena,
    color: number,
  ) {
    this.rig = buildFighterRig(entrant.fighter.id, color);
    this.animation = new FighterAnimation(this.rig);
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
    this.cameraPosition
      .copy(pos)
      .addScaledVector(up, CAMERA_HEIGHT)
      .addScaledVector(forward, -CAMERA_DISTANCE);
    this.cameraTarget.copy(pos).addScaledVector(forward, CAMERA_AHEAD);
    this.camera.up.copy(up);
  }

  /** Stretches (above 1) or flattens (below 1) the body for a moment. */
  bounce(amount: number): void {
    this.animation.squash = amount;
  }

  /** Sends the body tumbling off. Only for show: the rider is already out. */
  crash(): void {
    this.fall = { style: FALLS[Math.floor(Math.random() * FALLS.length)], seconds: 0 };
    this.shadow.visible = false;
    this.tether.visible = false;
    for (const flame of this.rig.flames) flame.visible = false;
  }

  update(dt: number, shake: number): void {
    this.object.visible = this.entrant.alive || this.fall !== null;
    if (this.entrant.alive) {
      this.placeRig(dt);
      this.placeShadow();
    } else if (this.fall) {
      this.placeFall(dt, this.fall);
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
    const { root, flames } = this.rig;
    right.crossVectors(pose.forward, pose.up).normalize();
    back.copy(pose.forward).negate();
    root.position.copy(pose.pos);
    root.quaternion.setFromRotationMatrix(matrix.makeBasis(right, pose.up, back));

    this.animation.update(dt, {
      speed: fighter.runSpeed,
      steer: state.steer,
      climb: state.grounded ? null : state.vel.dot(state.up),
      thrusting: state.thrusting,
      boosted: state.boost > 0,
      cheering: this.cheering,
    });
    this.rig.setFuel(state.fuel);
    for (const flame of flames) {
      flame.visible = state.thrusting;
      flame.scale.y = 0.75 + Math.random() * 0.65;
    }
  }

  private placeFall(dt: number, fall: NonNullable<RiderView['fall']>): void {
    fall.seconds += dt;
    const { style, seconds } = fall;
    if (seconds >= FALL_SECONDS) {
      this.fall = null;
      return;
    }
    const { pos, up, forward } = this.entrant.pose;
    const { root } = this.rig;
    root.position
      .copy(pos)
      .addScaledVector(up, style.up * seconds - (FALL_GRAVITY / 2) * seconds ** 2)
      .addScaledVector(forward, style.forward * seconds);
    root.rotateX(style.flip * FULL_TURN * dt);
    root.rotateY(style.spin * FULL_TURN * dt);
    // Shrinks away at the end.
    root.scale.setScalar(Math.min(1, (FALL_SECONDS - seconds) * 3));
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
    target.copy(pos).addScaledVector(up, CAMERA_HEIGHT).addScaledVector(forward, -CAMERA_DISTANCE);
    this.cameraPosition.lerp(target, follow);
    this.cameraTarget.lerp(target.copy(pos).addScaledVector(forward, CAMERA_AHEAD), follow);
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
