import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  Vector3,
  type ShaderMaterial,
} from 'three';
import { TRAIL_HEIGHT, TRAIL_RADIUS, TRAIL_STEP } from '../config/tuning';
import { altitudeOver, nearestPlanet, type Arena } from '../sim/arena';
import { easing, safeNormalize } from '../sim/math';
import type { TrailPath } from '../sim/trail';
import { createNeonHalo, createNeonTube, neonUniforms, type NeonUniforms } from './neon';
import type { Quality } from './quality';

const START_CAPACITY = 1024;
const CAP_SHAPE = new IcosahedronGeometry(TRAIL_RADIUS, 1);
/** Trail parts lower than this need no separate shadow. */
const SHADOW_MIN_ALTITUDE = 0.3;
const SHADOW_MAX_ALTITUDE = 14;
const SHADOW_HALF_WIDTH = TRAIL_RADIUS * 1.1;

interface Ring {
  pos: Vector3;
  tangent: Vector3;
  normal: Vector3;
  altitude: number;
}

const binormal = new Vector3();
const offset = new Vector3();
const fromUp = new Vector3();
const toUp = new Vector3();
const along = new Vector3();
const across = new Vector3();
const corner = new Vector3();

/**
 * Draws a trail as a tube of rings, one per trail point. Points never change, so each frame only
 * writes the rings that are new; the cost stays the same however long the trail gets.
 */
export class TrailMesh {
  readonly object = new Group();
  private readonly neon: NeonUniforms;
  private readonly tube: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly halo: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly shadow: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly tail: Mesh;
  private readonly tip: Mesh;
  /** Connects the newest point to the rider, who is usually a little ahead of it. */
  private readonly head: Ring = {
    pos: new Vector3(),
    tangent: new Vector3(),
    normal: new Vector3(),
    altitude: 0,
  };
  private sides = 8;
  private capacity = 0;
  /** `seq` of the trail point in the first ring of the buffers. */
  private firstSeq = 1;
  private writtenSeq = 0;

  constructor(
    private readonly trail: TrailPath,
    private readonly arena: Arena,
    color: number,
    quality: Quality,
  ) {
    this.neon = neonUniforms(color);
    this.tube = new Mesh(new BufferGeometry(), createNeonTube(this.neon));
    this.halo = new Mesh(this.tube.geometry, createNeonHalo(this.neon));
    this.shadow = new Mesh(
      new BufferGeometry(),
      new MeshBasicMaterial({
        color: 0x050810,
        transparent: true,
        opacity: 0.34,
        side: DoubleSide,
        depthWrite: false,
      }),
    );
    this.tail = new Mesh(CAP_SHAPE, this.tube.material);
    this.tip = new Mesh(CAP_SHAPE, this.tube.material);
    for (const mesh of [this.tube, this.halo, this.shadow]) mesh.frustumCulled = false;
    this.object.add(this.tube, this.halo, this.shadow, this.tail, this.tip);
    this.object.visible = false;
    this.setQuality(quality);
  }

  setQuality(quality: Quality): void {
    this.sides = quality === 'LOW' ? 6 : 8;
    this.halo.visible = quality === 'HIGH';
    this.shadow.visible = quality === 'HIGH';
    // Forces the next update to build everything again.
    this.capacity = 0;
  }

  /** `anchor` is where the trail leaves the rider, or null once the rider has crashed. */
  update(dt: number, anchor: Vector3 | null): void {
    this.neon.time.value += dt;
    this.neon.heat.value += (Number(anchor !== null) - this.neon.heat.value) * easing(3, dt);
    const { points } = this.trail;
    const newest = points.at(-1);
    this.object.visible = newest !== undefined;
    if (!newest) return;
    const oldestSeq = points[0].seq;

    // One ring for each point, plus one for the head.
    if (newest.seq + 1 - this.firstSeq >= this.capacity) {
      this.allocate(points.length);
      this.firstSeq = oldestSeq;
      this.writtenSeq = oldestSeq - 1;
    }
    // Points can be gone again before they were ever drawn.
    this.writtenSeq = Math.max(this.writtenSeq, oldestSeq - 1);
    const firstChanged = this.writtenSeq + 1 - this.firstSeq;
    for (let seq = this.writtenSeq + 1; seq <= newest.seq; seq++) {
      const i = seq - oldestSeq;
      this.writeRing(seq - this.firstSeq, seq, points[i], i > 0 ? points[i - 1] : null);
    }
    this.writtenSeq = newest.seq;

    if (anchor) {
      this.head.pos.copy(anchor);
      this.head.altitude = altitudeOver(nearestPlanet(this.arena, anchor), anchor) - TRAIL_HEIGHT;
    } else if (this.head.pos.distanceToSquared(newest.pos) > 1) {
      this.head.pos.copy(newest.pos);
    }
    this.head.tangent.copy(newest.tangent);
    this.head.normal.copy(newest.normal);
    const headRing = newest.seq + 1 - this.firstSeq;
    this.neon.head.value = newest.seq + this.head.pos.distanceTo(newest.pos) / TRAIL_STEP;
    this.writeRing(headRing, this.neon.head.value, this.head, newest);
    this.upload(firstChanged, headRing);

    const skipped = oldestSeq - this.firstSeq;
    this.tube.geometry.setDrawRange(skipped * this.sides * 6, points.length * this.sides * 6);
    this.shadow.geometry.setDrawRange((skipped + 1) * 6, points.length * 6);
    this.tail.position.copy(points[0].pos);
    this.tip.position.copy(this.head.pos);
  }

  dispose(): void {
    for (const mesh of [this.tube, this.shadow]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.halo.material.dispose();
  }

  private allocate(pointCount: number): void {
    while (this.capacity < Math.max(START_CAPACITY, pointCount * 2)) {
      this.capacity = Math.max(START_CAPACITY, this.capacity * 2);
    }
    const { capacity, sides } = this;
    const indices = new Uint32Array((capacity - 1) * sides * 6);
    let i = 0;
    for (let ring = 0; ring < capacity - 1; ring++) {
      const near = ring * sides;
      const far = near + sides;
      for (let k = 0; k < sides; k++) {
        const next = (k + 1) % sides;
        indices.set([near + k, near + next, far + next, near + k, far + next, far + k], i);
        i += 6;
      }
    }
    this.tube.geometry.dispose();
    this.tube.geometry = new BufferGeometry()
      .setAttribute('position', new BufferAttribute(new Float32Array(capacity * sides * 3), 3))
      .setAttribute('normal', new BufferAttribute(new Float32Array(capacity * sides * 3), 3))
      .setAttribute('along', new BufferAttribute(new Float32Array(capacity * sides), 1))
      .setIndex(new BufferAttribute(indices, 1));
    this.halo.geometry = this.tube.geometry;
    this.shadow.geometry.dispose();
    this.shadow.geometry = new BufferGeometry().setAttribute(
      'position',
      new BufferAttribute(new Float32Array(capacity * 6 * 3), 3),
    );
  }

  /** `along` counts trail points from the start of the round, and places the pulses of light. */
  private writeRing(ring: number, along: number, at: Ring, previous: Ring | null): void {
    const { sides } = this;
    const position = this.tube.geometry.getAttribute('position').array;
    const normal = this.tube.geometry.getAttribute('normal').array;
    this.tube.geometry.getAttribute('along').array.fill(along, ring * sides, (ring + 1) * sides);
    binormal.crossVectors(at.tangent, at.normal);
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * Math.PI * 2;
      offset
        .copy(at.normal)
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(binormal, Math.sin(angle));
      const i = (ring * sides + k) * 3;
      offset.toArray(normal, i);
      corner.copy(at.pos).addScaledVector(offset, TRAIL_RADIUS).toArray(position, i);
    }
    if (previous && this.shadow.visible) this.writeShadow(ring, previous, at);
  }

  /** The flat strip on the ground below one piece of trail, or nothing if it needs none. */
  private writeShadow(ring: number, from: Ring, to: Ring): void {
    const position = this.shadow.geometry.getAttribute('position').array;
    const start = ring * 18;
    const planet = nearestPlanet(this.arena, from.pos);
    const highest = Math.max(from.altitude, to.altitude);
    if (
      highest <= SHADOW_MIN_ALTITUDE ||
      highest > SHADOW_MAX_ALTITUDE ||
      nearestPlanet(this.arena, to.pos) !== planet
    ) {
      position.fill(0, start, start + 18);
      return;
    }
    safeNormalize(fromUp.subVectors(from.pos, planet.center));
    safeNormalize(toUp.subVectors(to.pos, planet.center));
    along.subVectors(toUp, fromUp);
    const place = (up: Vector3, side: number, vertices: readonly number[]) => {
      safeNormalize(across.crossVectors(along, up), 1, 0, 0);
      corner
        .copy(planet.center)
        .addScaledVector(up, planet.radius + 0.04)
        .addScaledVector(across, side * SHADOW_HALF_WIDTH);
      for (const vertex of vertices) corner.toArray(position, start + vertex * 3);
    };
    place(fromUp, -1, [0, 3]);
    place(fromUp, 1, [1]);
    place(toUp, 1, [2, 4]);
    place(toUp, -1, [5]);
  }

  private upload(firstRing: number, lastRing: number): void {
    const send = (geometry: BufferGeometry, name: string, numbersPerRing: number) => {
      const attribute = geometry.getAttribute(name) as BufferAttribute;
      attribute.addUpdateRange(
        firstRing * numbersPerRing,
        (lastRing - firstRing + 1) * numbersPerRing,
      );
      attribute.needsUpdate = true;
    };
    send(this.tube.geometry, 'position', this.sides * 3);
    send(this.tube.geometry, 'normal', this.sides * 3);
    send(this.tube.geometry, 'along', this.sides);
    if (this.shadow.visible) send(this.shadow.geometry, 'position', 18);
  }
}
