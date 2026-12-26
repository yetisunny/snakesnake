import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Group,
  Line,
  LineBasicMaterial,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Vector3,
} from 'three';
import { nearestPlanet, type Arena } from '../sim/arena';
import { easing, safeNormalize } from '../sim/math';
import type { Entrant } from '../sim/entrant';
import type { CrashSound } from '../audio/crashSounds';
import { ACTS, CrashShow } from './crashes/show';
import { smooth } from './crashes/timing';
import type { Effects } from './effects';
import { FighterAnimation } from './fighterAnimation';
import { buildFighterRig, type FighterRig } from './fighterRig';
import { buildGhostRig, type GhostRig } from './ghostRig';
import { buildHat } from './hats';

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
/**
 * FILM shows what happens to the body from close by, and STILL without moving the camera.
 * FLAT is a simple tumble, for behind a death screen.
 */
export type CrashStyle = 'FILM' | 'STILL' | 'FLAT';
/** While filming, the camera starts close by, backs off, and swings around by this angle. */
const FILM_HEIGHT = [2.2, 4.2] as const;
const FILM_DISTANCE = [4.4, 7.4] as const;
const FILM_TURN = 2.1;
/** The share of a crash in which the camera gets there. */
const FILM_ENTER = 0.35;

/** While nothing can happen to someone who just came back to life. */
const FLICKER_OPACITY = 0.42;
const FULL_TURN = Math.PI * 2;

/** Draws one rider, their shadow, and the camera that follows them. */
export class RiderView {
  readonly object = new Group();
  readonly camera = new PerspectiveCamera(62, 1, 0.1, 460);
  private readonly rig: FighterRig;
  /** Takes the place of the body, and moves along with it. */
  private readonly ghost: GhostRig;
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
  private readonly show: CrashShow;
  private filming = false;
  /** Where the camera was when the filming began. */
  private readonly filmStart = { position: new Vector3(), target: new Vector3() };
  private readonly focus = new Vector3();
  /** Set for the winner of a round. */
  cheering = false;

  constructor(
    private readonly entrant: Entrant,
    private readonly arena: Arena,
    color: number,
    effects: Effects,
    onCrashSound: (sound: CrashSound) => void,
  ) {
    this.rig = buildFighterRig(entrant.fighter.id, color);
    this.ghost = buildGhostRig(entrant.fighter.id, color);
    this.ghost.object.visible = false;
    this.rig.root.add(this.ghost.object);
    if (entrant.hat) {
      this.rig.hatStand.add(buildHat(entrant.hat));
      this.ghost.hatStand.add(buildHat(entrant.hat));
    }
    this.show = new CrashShow(this.rig, arena, effects, color, onCrashSound);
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

  /** Only for show: the rider is already out. `act` is one of ACTS. */
  crash(style: CrashStyle, act: number): void {
    if (style === 'FLAT') {
      this.fall = { style: FALLS[Math.floor(Math.random() * FALLS.length)], seconds: 0 };
    } else {
      this.standUp();
      this.rig.setOpacity(1);
      this.ghost.object.visible = false;
      this.show.start(ACTS[act]);
      this.filming = style === 'FILM';
      this.filmStart.position.copy(this.cameraPosition);
      this.filmStart.target.copy(this.cameraTarget);
      this.show.focus(this.focus);
    }
    this.shadow.visible = false;
    this.tether.visible = false;
    for (const flame of this.rig.flames) flame.visible = false;
  }

  /** Puts the body back together, as a ghost or alive again. */
  rise(): void {
    this.fall = null;
    this.show.stop();
    this.rig.root.scale.setScalar(1);
    this.bounce(1.5);
  }

  update(dt: number, shake: number, clock: number): void {
    const { riding, ghost } = this.entrant;
    if (riding) {
      const flicker = this.entrant.isSafe(clock) && Math.sin(clock * 30) > 0;
      this.rig.setOpacity(flicker ? FLICKER_OPACITY : 1);
      this.rig.body.visible = !ghost;
      this.ghost.object.visible = ghost;
      if (ghost) this.ghost.update(dt, this.entrant.state.steer, this.entrant.state.snag > 0);
      this.placeRig(dt);
      this.placeShadow();
    } else if (this.fall) {
      this.placeFall(dt, this.fall);
    } else {
      this.show.update(dt);
    }
    this.object.visible = riding || this.fall !== null || this.show.playing;
    if (this.show.playing && this.filming) this.film(dt, shake);
    else if (riding || !this.filming) this.moveCamera(dt, shake);
  }

  /** How long a crash takes to watch. */
  get crashSeconds(): number {
    return this.show.duration;
  }

  /** What to write below it, and after how many seconds. */
  get crashText() {
    return this.show.text;
  }

  dispose(): void {
    this.show.stop();
    this.rig.dispose();
    this.ghost.dispose();
    this.shadow.material.dispose();
    this.tether.geometry.dispose();
    this.tether.material.dispose();
  }

  /** Puts the body where the rider is. */
  private standUp(): void {
    const { pos, up, forward } = this.entrant.pose;
    const { root } = this.rig;
    right.crossVectors(forward, up).normalize();
    back.copy(forward).negate();
    root.position.copy(pos);
    root.quaternion.setFromRotationMatrix(matrix.makeBasis(right, up, back));
  }

  private placeRig(dt: number): void {
    const { state, fighter } = this.entrant;
    const { flames } = this.rig;
    this.standUp();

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

  /** Swings around the crash, and keeps looking at whatever happens to the body. */
  private film(dt: number, shake: number): void {
    const { pos, up, forward } = this.entrant.pose;
    const { progress } = this.show;
    // All of it moves along the same curve as the crash itself.
    const way = smooth(progress);
    const near = smooth(progress, 0, FILM_ENTER);
    const angle = FILM_TURN * way;
    const distance = MathUtils.lerp(...FILM_DISTANCE, way);
    right.crossVectors(forward, up).normalize();
    target
      .copy(pos)
      .addScaledVector(up, MathUtils.lerp(...FILM_HEIGHT, way))
      .addScaledVector(forward, -Math.cos(angle) * distance)
      .addScaledVector(right, Math.sin(angle) * distance);
    this.cameraPosition.lerpVectors(this.filmStart.position, target, near);
    this.focus.lerp(this.show.focus(target), easing(9, dt));
    this.cameraTarget.lerpVectors(this.filmStart.target, this.focus, near);
    safeNormalize(this.camera.up.lerp(up, easing(5.5, dt)));
    this.camera.position.copy(this.cameraPosition);
    shakeCamera(this.camera, shake * 0.5);
    this.camera.lookAt(this.cameraTarget);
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
