import { Vector3 } from 'three';
import type { HazardKind } from '../config/hazards';
import { TICK, TRAIL_FADE_SECONDS } from '../config/tuning';
import { altitudeOver, nearestPlanet } from '../sim/arena';
import { easing, orthonormalize, safeNormalize } from '../sim/math';
import { Match, type Entrant } from '../sim/match';
import { RiderState, stepRider, type RiderInput } from '../sim/rider';
import type { RoundSetup } from '../sim/rules';
import {
  unpackRider,
  type Resume,
  type SharedEvent,
  type Snapshot,
  type TrailUpdate,
} from './protocol';
import { Timeline } from './timeline';

/** Stop predicting when the host hasn't confirmed anything for this many ticks (1.5 seconds). */
const MAX_UNCONFIRMED = 90;
/** Each message repeats recent inputs, so a lost message costs nothing. */
const INPUTS_PER_MESSAGE = 10;
const MAX_SNAPSHOTS = 40;
/** A correction larger than this is shown at once instead of being smoothed out. */
const MAX_SMOOTHED_ERROR = 5;

interface NumberedInput {
  seq: number;
  input: RiderInput;
}

export interface RemoteMatchOptions {
  setup: RoundSetup;
  mySlot: number;
  readInput: () => RiderInput;
  sendInputs: (seq: number, inputs: RiderInput[]) => void;
  sendHazard: (kind: HazardKind, planet: number, up: [number, number, number]) => void;
  /** Set when joining a round that is already running. */
  resume?: Resume | null;
  /** Seconds. Replaceable for tests. */
  now?: () => number;
}

/**
 * Shows a round that runs on the host. The guest's own rider reacts to input immediately: it is
 * predicted with the same rules the host uses, then corrected when the host's answer arrives. The
 * other riders are drawn a moment in the past, moving smoothly between the host's snapshots.
 */
export class RemoteMatch extends Match {
  private readonly me: Entrant | undefined;
  private readonly timeline: Timeline;
  private readonly snapshots: Snapshot[] = [];
  private readonly trailQueue: TrailUpdate[] = [];
  private readonly eventQueue: { time: number; event: SharedEvent }[] = [];

  private readonly unconfirmed: NumberedInput[] = [];
  private lastSeq = 0;
  private accumulator = 0;
  private readonly previous = new RiderState();
  /** Difference between where the rider is drawn and where it really is. Shrinks to zero. */
  private readonly correction = new Vector3();
  private predicting = true;

  constructor(private readonly options: RemoteMatchOptions) {
    super(options.setup);
    const { resume } = options;
    this.me = this.entrant(options.mySlot);
    this.timeline = new Timeline(options.now ?? (() => performance.now() / 1000), resume?.clock);
    if (this.me) copyMotion(this.me.state, this.previous);

    if (resume) {
      this.phase = 'PLAYING';
      this.clock = resume.clock;
      for (const item of resume.items) this.items.set(item.id, item);
      for (const hazard of resume.hazards) super.applyEvent({ kind: 'hazard', hazard });
      for (const entrant of this.entrants) entrant.alive = resume.alive.includes(entrant.slot);
    } else {
      this.startTrails();
    }
  }

  /** The host decides, and answers with an event if it agrees. */
  override placeHazard(slot: number, kind: HazardKind, planet: number, up: Vector3): void {
    if (this.canPlaceHazard(slot)) this.options.sendHazard(kind, planet, up.toArray());
  }

  protected override onErupt(): void {
    // The host moves the riders that a hazard hits.
  }

  receiveSnapshot(snapshot: Snapshot): void {
    const newest = this.snapshots.at(-1);
    if (newest && snapshot.time <= newest.time) return;
    this.snapshots.push(snapshot);
    if (this.snapshots.length > MAX_SNAPSHOTS) this.snapshots.shift();
    this.timeline.observe(snapshot.time);
    // The host's countdown ends first by the time a message takes; don't lag behind it.
    if (this.phase === 'COUNTDOWN') this.go();
    if (this.phase === 'PLAYING') this.reconcile(snapshot);
  }

  receiveTrail(updates: TrailUpdate[]): void {
    for (const update of updates) {
      if (update.slot === this.me?.slot) this.addTrailPoint(update);
      else this.trailQueue.push(update);
    }
  }

  receiveEvent(time: number, event: SharedEvent): void {
    const mine = 'slot' in event && event.slot === this.me?.slot;
    // My own jumps and landings were already shown when I predicted them.
    if (mine && (event.kind === 'jump' || event.kind === 'land' || event.kind === 'capture'))
      return;
    if (mine) this.applyEvent(event);
    else this.eventQueue.push({ time, event });
  }

  protected override play(dt: number): void {
    this.follow(dt);
    if (this.me?.alive) this.predict(this.me, dt);
  }

  protected override coast(dt: number): void {
    if (this.predicting && this.me?.alive) {
      // Hand my rider over from prediction to the host's version without a visible jump.
      this.predicting = false;
      const shown = this.me.pose.pos.clone();
      this.correction.set(0, 0, 0);
      this.follow(dt);
      this.correction.subVectors(shown, this.me.pose.pos);
    }
    this.predicting = false;
    this.follow(dt);
    this.correction.multiplyScalar(1 - easing(10, dt));
    this.me?.pose.pos.add(this.correction);
  }

  // --- Other riders: play back what the host sent ---

  private follow(dt: number): void {
    const newest = this.snapshots.at(-1);
    this.clock = this.timeline.advance(dt, newest?.time ?? 0);
    while (this.trailQueue.length > 0 && this.trailQueue[0].time <= this.clock) {
      this.addTrailPoint(this.trailQueue.shift());
    }
    while (this.eventQueue.length > 0 && this.eventQueue[0].time <= this.clock) {
      const next = this.eventQueue.shift();
      if (next) this.applyEvent(next.event);
    }
    if (this.setup.rules.trails === 'FADING') {
      for (const { trail } of this.entrants) trail.prune(this.clock - TRAIL_FADE_SECONDS);
    }

    while (this.snapshots.length > 2 && this.snapshots[1].time <= this.clock) {
      this.snapshots.shift();
    }
    if (this.snapshots.length === 0) return;
    const [from, to = from] = this.snapshots;
    const span = to.time - from.time;
    const blend = span > 0 ? Math.min(1, Math.max(0, (this.clock - from.time) / span)) : 1;
    for (const entrant of this.entrants) {
      if (entrant.alive && !(entrant === this.me && this.predicting)) {
        this.place(entrant, from, to, blend);
      }
    }
  }

  private place(entrant: Entrant, from: Snapshot, to: Snapshot, blend: number): void {
    const a = from.riders.find(([slot]) => slot === entrant.slot);
    const b = to.riders.find(([slot]) => slot === entrant.slot) ?? a;
    if (!a || !b) return;
    const { state, pose } = entrant;
    unpackRider(a, before);
    unpackRider(b, state);
    pose.pos.lerpVectors(before.pos, state.pos, blend);
    pose.up.lerpVectors(before.up, state.up, blend).normalize();
    pose.forward.lerpVectors(before.forward, state.forward, blend).normalize();
    state.altitude = this.altitudeAt(pose.pos);
  }

  private addTrailPoint(update: TrailUpdate | undefined): void {
    const entrant = update && this.entrant(update.slot);
    if (!entrant) return;
    point.fromArray(update.pos);
    safeNormalize(up.subVectors(point, nearestPlanet(this.arena, point).center));
    entrant.trail.append(point, up, update.altitude, update.time);
  }

  protected override applyEvent(event: SharedEvent): void {
    super.applyEvent(event);
    if (event.kind === 'finish') {
      this.finish(event.winner, event.text);
      return;
    }
    if (event.kind === 'crash') {
      const entrant = this.entrant(event.slot);
      if (entrant) entrant.alive = false;
    }
    this.onEvent(event);
  }

  // --- My rider: predict, then correct ---

  private predict(me: Entrant, dt: number): void {
    this.accumulator += dt;
    let sampled = false;
    while (this.accumulator >= TICK) {
      this.accumulator -= TICK;
      if (this.unconfirmed.length >= MAX_UNCONFIRMED) continue;
      const input = this.options.readInput();
      this.unconfirmed.push({ seq: ++this.lastSeq, input });
      sampled = true;
      copyMotion(me.state, this.previous);
      stepRider(me.state, input, TICK, this.worldFor(me), ({ kind }) => {
        this.onEvent({ kind, slot: me.slot });
      });
    }
    if (sampled) {
      const recent = this.unconfirmed.slice(-INPUTS_PER_MESSAGE).map(({ input }) => input);
      this.options.sendInputs(this.lastSeq, recent);
    }

    const blend = this.accumulator / TICK;
    this.correction.multiplyScalar(1 - easing(10, dt));
    me.pose.pos.lerpVectors(this.previous.pos, me.state.pos, blend).add(this.correction);
    me.pose.up.lerpVectors(this.previous.up, me.state.up, blend).normalize();
    me.pose.forward.lerpVectors(this.previous.forward, me.state.forward, blend).normalize();
  }

  /** Takes the host's state for my rider and replays the inputs it hadn't seen yet. */
  private reconcile(snapshot: Snapshot): void {
    const { me } = this;
    const packed = me?.alive && snapshot.riders.find(([slot]) => slot === me.slot);
    if (!packed) return;
    const confirmed = snapshot.acks[me.slot] ?? 0;
    while (this.unconfirmed.length > 0 && this.unconfirmed[0].seq <= confirmed) {
      this.unconfirmed.shift();
    }

    const { state } = me;
    const expected = predicted.copy(state.pos);
    unpackRider(packed, state);
    orthonormalize(state.up, state.forward, state.right);
    state.altitude = this.altitudeAt(state.pos);
    const world = this.worldFor(me);
    for (const { input } of this.unconfirmed) stepRider(state, input, TICK, world);

    const error = expected.sub(state.pos);
    this.previous.pos.sub(error);
    this.correction.add(error);
    if (this.correction.length() > MAX_SMOOTHED_ERROR) this.correction.set(0, 0, 0);
  }

  private altitudeAt(pos: Vector3): number {
    return Math.max(0, altitudeOver(nearestPlanet(this.arena, pos), pos));
  }
}

const before = new RiderState();
const point = new Vector3();
const up = new Vector3();
const predicted = new Vector3();

function copyMotion(from: RiderState, to: RiderState): void {
  to.pos.copy(from.pos);
  to.up.copy(from.up);
  to.forward.copy(from.forward);
}
