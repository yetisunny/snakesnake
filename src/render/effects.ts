import {
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  Quaternion,
  RingGeometry,
  Euler,
  Vector3,
} from 'three';
import type { Quality } from './quality';

const MAX_SPARKS = 160;
const MAX_RINGS = 18;
const RING_SECONDS = 0.35;
const Y_AXIS = new Vector3(0, 1, 0);
const HIDDEN = new Matrix4().makeScale(0, 0, 0);

interface Spark {
  pos: Vector3;
  vel: Vector3;
  spin: Euler;
  life: number;
  lifetime: number;
}

export interface Burst {
  count: number;
  speed: readonly [min: number, max: number];
  lifetime: number;
}

const matrix = new Matrix4();
const rotation = new Quaternion();
const scale = new Vector3();
const tint = new Color();

/** Sparks and landing rings, from fixed pools so that nothing is created during play. */
export class Effects {
  readonly object = new Group();
  quality: Quality = 'HIGH';
  private readonly sparks: Spark[] = Array.from({ length: MAX_SPARKS }, () => ({
    pos: new Vector3(),
    vel: new Vector3(),
    spin: new Euler(),
    life: 0,
    lifetime: 1,
  }));
  private readonly sparkMesh = new InstancedMesh(
    new OctahedronGeometry(0.16),
    new MeshBasicMaterial(),
    MAX_SPARKS,
  );
  private readonly rings: {
    mesh: Mesh<RingGeometry, MeshBasicMaterial>;
    life: number;
    size: number;
  }[];

  constructor() {
    this.sparkMesh.frustumCulled = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparkMesh.setMatrixAt(i, HIDDEN);
      this.sparkMesh.setColorAt(i, tint);
    }
    const shape = new RingGeometry(0.35, 0.55, 12).rotateX(-Math.PI / 2);
    this.rings = Array.from({ length: MAX_RINGS }, () => {
      const material = new MeshBasicMaterial({
        transparent: true,
        side: DoubleSide,
        depthWrite: false,
      });
      const mesh = new Mesh(shape, material);
      mesh.visible = false;
      return { mesh, life: 0, size: 1 };
    });
    this.object.add(this.sparkMesh, ...this.rings.map(({ mesh }) => mesh));
  }

  /** Throws sparks in all directions, with a push along `direction`. */
  burst(pos: Vector3, direction: Vector3, color: number, burst: Burst): void {
    let left = this.quality === 'LOW' ? Math.ceil(burst.count * 0.45) : burst.count;
    const [min, max] = burst.speed;
    tint.set(color);
    for (let i = 0; i < MAX_SPARKS && left > 0; i++) {
      const spark = this.sparks[i];
      if (spark.life > 0) continue;
      left--;
      spark.pos.copy(pos);
      spark.vel
        .randomDirection()
        .multiplyScalar(min + Math.random() * (max - min))
        .addScaledVector(direction, 2 + Math.random() * 3);
      spark.lifetime = burst.lifetime + Math.random() * 0.22;
      spark.life = spark.lifetime;
      this.sparkMesh.setColorAt(i, tint);
      if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    }
  }

  ring(pos: Vector3, up: Vector3, color: number, size = 1): void {
    const free = this.rings.find((ring) => ring.life <= 0);
    if (!free) return;
    free.life = RING_SECONDS;
    free.size = size;
    free.mesh.visible = true;
    free.mesh.material.color.set(color);
    free.mesh.position.copy(pos).addScaledVector(up, 0.05);
    free.mesh.quaternion.setFromUnitVectors(Y_AXIS, up);
  }

  update(dt: number): void {
    this.sparks.forEach((spark, i) => {
      if (spark.life <= 0) return;
      spark.life -= dt;
      if (spark.life <= 0) {
        this.sparkMesh.setMatrixAt(i, HIDDEN);
        return;
      }
      spark.pos.addScaledVector(spark.vel, dt);
      spark.vel.multiplyScalar(0.93 ** (dt * 60));
      spark.spin.x += dt * 7;
      spark.spin.y += dt * 6;
      scale.setScalar(spark.life / spark.lifetime);
      matrix.compose(spark.pos, rotation.setFromEuler(spark.spin), scale);
      this.sparkMesh.setMatrixAt(i, matrix);
    });
    this.sparkMesh.instanceMatrix.needsUpdate = true;

    for (const ring of this.rings) {
      if (ring.life <= 0) continue;
      ring.life -= dt;
      ring.mesh.visible = ring.life > 0;
      const progress = 1 - ring.life / RING_SECONDS;
      ring.mesh.scale.setScalar((0.5 + progress * 2.5) * ring.size);
      ring.mesh.material.opacity = (1 - progress) * 0.75;
    }
  }
}
