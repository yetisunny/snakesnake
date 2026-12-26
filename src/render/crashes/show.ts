import { Vector3, type Object3D } from 'three';
import { nearestPlanet, type Arena } from '../../sim/arena';
import { clamp } from '../../sim/math';
import type { CrashSound } from '../../audio/crashSounds';
import type { Effects } from '../effects';
import type { FighterRig } from '../fighterRig';
import { ADVENTURE_ACTS } from './adventureActs';
import { ANIMAL_ACTS } from './animalActs';
import { BODY_ACTS } from './bodyActs';
import { FAIR_ACTS } from './fairActs';
import { FOOD_ACTS } from './foodActs';
import { GADGET_ACTS } from './gadgetActs';
import { GARDEN_ACTS } from './gardenActs';
import { GROUND_ACTS } from './groundActs';
import { HOUSE_ACTS } from './houseActs';
import { KITCHEN_ACTS } from './kitchenActs';
import { MAGIC_ACTS } from './magicActs';
import { OFFICE_ACTS } from './officeActs';
import { PARTY_ACTS } from './partyActs';
import { PROGRAM } from './program';
import { giveBack, stockShelf, takeProp, type PropName, type Props } from './props';
import { MIDDLE, pose, type CrashAct, type Scenery, type Story } from './scenery';
import { SKY_ACTS } from './skyActs';
import { SPORT_ACTS } from './sportActs';
import { HIT_SECONDS, pulse, storyAt } from './timing';
import { TOY_ACTS } from './toyActs';
import { ZOO_ACTS } from './zooActs';

export const ACTS: readonly CrashAct[] = [
  ...BODY_ACTS,
  ...GROUND_ACTS,
  ...SKY_ACTS,
  ...FOOD_ACTS,
  ...TOY_ACTS,
  ...HOUSE_ACTS,
  ...ANIMAL_ACTS,
  ...FAIR_ACTS,
  ...GADGET_ACTS,
  ...KITCHEN_ACTS,
  ...MAGIC_ACTS,
  ...SPORT_ACTS,
  ...ZOO_ACTS,
  ...OFFICE_ACTS,
  ...ADVENTURE_ACTS,
  ...GARDEN_ACTS,
  ...PARTY_ACTS,
];

const world = new Vector3();
const up = new Vector3();

/** What happens to a body after a crash. Only for show: the rider is already out. */
export class CrashShow {
  private readonly scenery: Scenery;
  /** Where everything that can move belongs. */
  private readonly rest: { object: Object3D; parent: Object3D | null; copy: Object3D }[];
  private readonly props: (() => void)[] = [];
  private act: CrashAct | null = null;
  private story: Story | null = null;
  private time = 0;
  private told = 0;
  /** How many of its sounds have played. They are in order. */
  private heard = 0;
  private planetRadius = 1;

  constructor(
    private readonly rig: FighterRig,
    private readonly arena: Arena,
    effects: Effects,
    color: number,
    /** Runs at the moment on which something should be heard. */
    private readonly onSound: (sound: CrashSound) => void = () => undefined,
  ) {
    stockShelf();
    this.rest = [rig.body, ...rig.body.children, rig.hatStand].map((object) => ({
      object,
      parent: object.parent,
      copy: object.clone(false),
    }));
    this.scenery = {
      rig,
      focus: new Vector3(),
      floor: 0,
      ground: (x, z) => {
        const { planetRadius: radius } = this;
        const drop = radius - Math.sqrt(Math.max(0, radius ** 2 - x ** 2 - z ** 2));
        return this.scenery.floor - drop;
      },
      prop: (name) => this.borrow(name),
      sparks: (x, y, z, { count, speed, color: paint = color }) => {
        rig.root.localToWorld(world.set(x, y, z));
        up.set(0, 1, 0).applyQuaternion(rig.root.quaternion);
        effects.burst(world, up, paint, { count, speed: [speed / 3, speed], lifetime: 0.6 });
      },
    };
  }

  get playing(): boolean {
    return this.act !== null;
  }

  /** How long all of it takes, in seconds. */
  get duration(): number {
    return HIT_SECONDS + (this.act?.seconds ?? 0);
  }

  /** What to write below it, and after how many seconds. */
  get text(): { word: string; delay: number } {
    const { act } = this;
    if (!act) return { word: '', delay: 0 };
    const { word, at } = PROGRAM[act.name];
    return { word, delay: HIT_SECONDS + at * act.seconds };
  }

  /** From 0 to 1. */
  get progress(): number {
    return clamp(this.time / this.duration, 0, 1);
  }

  /** What the camera should look at, in the world. */
  focus(target: Vector3): Vector3 {
    return this.rig.root.localToWorld(target.copy(this.scenery.focus));
  }

  /** The rig has to stand where the crash was. */
  start(act: CrashAct): void {
    this.stop();
    const { root, body } = this.rig;
    const planet = nearestPlanet(this.arena, root.position);
    this.planetRadius = planet.radius;
    const height = root.position.distanceTo(planet.center) - planet.radius;
    this.scenery.floor = -Math.max(0, height);
    this.scenery.focus.set(0, MIDDLE, 0);
    body.visible = true;
    this.act = act;
    this.time = 0;
    this.told = 0;
    this.heard = 0;
  }

  update(dt: number): void {
    const { act } = this;
    if (!act) return;
    this.time += dt;
    if (this.time >= this.duration) {
      this.stop();
      return;
    }
    if (this.time < HIT_SECONDS) {
      // Against something hard, and back. The same for everyone.
      const hit = pulse(this.time, 0, HIT_SECONDS);
      pose(this.rig, 0, MIDDLE, -0.25 * hit, {
        turn: [0.35 * hit, 0, 0],
        size: [1 + 0.25 * hit, 1 + 0.12 * hit, 1 - 0.5 * hit],
      });
      return;
    }
    if (!this.story) {
      pose(this.rig, 0, MIDDLE, 0);
      this.story = act.play(this.scenery);
    }
    const now = storyAt((this.time - HIT_SECONDS) / act.seconds);
    this.story(now, (now - this.told) * act.seconds);
    const { sounds } = PROGRAM[act.name];
    while (this.heard < sounds.length && sounds[this.heard][0] <= now) {
      this.onSound(sounds[this.heard++][1]);
    }
    this.told = now;
  }

  /** Puts the body back together, and everything else away. */
  stop(): void {
    this.act = null;
    this.story = null;
    for (const putAway of this.props.splice(0)) putAway();
    for (const { object, parent, copy } of this.rest) {
      if (object.parent !== parent) parent?.add(object);
      object.position.copy(copy.position);
      object.quaternion.copy(copy.quaternion);
      object.scale.copy(copy.scale);
    }
    for (const flame of this.rig.flames) {
      flame.visible = false;
      flame.scale.set(1, 1, 1);
    }
  }

  private borrow<K extends PropName>(name: K): Props[K] {
    const prop = takeProp(name);
    this.rig.root.add(prop.object);
    this.props.push(() => {
      giveBack(name, prop);
    });
    return prop;
  }
}
