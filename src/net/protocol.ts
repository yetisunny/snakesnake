import { isArenaKey } from '../config/arenas';
import { FIGHTERS } from '../config/fighters';
import { HAZARD_KINDS, MAX_HAZARDS, type HazardKind } from '../config/hazards';
import { MAX_PLAYERS } from '../config/players';
import { MAX_ITEMS } from '../config/powerUps';
import type { LobbySnapshot, Slot } from '../lobby/lobby';
import type { HazardSetup } from '../sim/hazards';
import type { ItemSetup, MatchEvent } from '../sim/match';
import type { RiderInput, RiderState } from '../sim/rider';
import { TARGETS, type EntrantSetup, type RoundSetup, type Rules } from '../sim/rules';
import type { TrailPoint } from '../sim/trail';
import {
  isBoolean,
  isIndex,
  isListOf,
  isNullOr,
  isNumber,
  isObject,
  isOneOf,
  isString,
  isTagged,
  type Check,
} from './checks';

/**
 * Raise this whenever a message or the movement of riders changes, so that old and new pages don't
 * try to play together.
 */
export const PROTOCOL_VERSION = 6;

export type RejectReason = 'full' | 'version' | 'kicked' | 'closed' | 'replaced';

/** Events a host passes on. Each device runs the countdown and such by itself. */
export type SharedEvent = Exclude<MatchEvent, { kind: (typeof OWN_EVENTS)[number] }>;
const OWN_EVENTS = ['count', 'go', 'erupt', 'over'] as const;

export function isShared(event: MatchEvent): event is SharedEvent {
  return !OWN_EVENTS.some((kind) => kind === event.kind);
}

export interface Snapshot {
  round: number;
  /** The host's match clock. */
  time: number;
  /** For each slot, the last input the host has used. */
  acks: number[];
  /** One entry per rider still in the round; see `packRider`. */
  riders: number[][];
}

/** Sent to someone who joins a round that is already running. */
export interface Resume {
  clock: number;
  alive: number[];
  items: ItemSetup[];
  hazards: HazardSetup[];
}

type Heartbeat = { t: 'ping'; at: number } | { t: 'pong'; at: number };

export type GuestMessage =
  | { t: 'hello'; version: number; token: string; name: string; fighter: number }
  | { t: 'profile'; name: string; fighter: number; ready: boolean }
  /** `inputs` holds the newest inputs, packed; `seq` numbers the last of them. */
  | { t: 'input'; round: number; seq: number; inputs: number[] }
  /** Sent by someone who is out. `up` points from the planet's centre to the chosen spot. */
  | { t: 'hazard'; round: number; kind: HazardKind; planet: number; up: HazardSetup['up'] }
  | { t: 'bye' }
  | Heartbeat;

export type HostMessage =
  | { t: 'welcome'; slot: number }
  | { t: 'reject'; reason: RejectReason }
  | { t: 'lobby'; lobby: LobbySnapshot }
  | { t: 'start'; setup: RoundSetup; resume: Resume | null }
  | { t: 'snapshot'; snapshot: Snapshot }
  | { t: 'trail'; round: number; points: number[] }
  | { t: 'event'; round: number; time: number; event: SharedEvent }
  | { t: 'pause'; paused: boolean }
  | { t: 'end' }
  | Heartbeat;

/** Numbers in a packed rider before the capture cooldowns, of which there is one per planet. */
const RIDER_FIELDS = 20;

const isSlot = isIndex(MAX_PLAYERS);
const isFighter = isIndex(FIGHTERS.length);

const isRules = isObject<Rules>({
  ownTrail: isOneOf('FATAL', 'SAFE'),
  fuel: isOneOf('RECHARGE', 'FINITE'),
  trails: isOneOf('INFINITE', 'FADING'),
  powerUps: isOneOf('ON', 'OFF'),
  target: isOneOf(...TARGETS),
});

const isPowerUp = isOneOf('BOOST');

const isTriple = (v: unknown): v is [number, number, number] =>
  isListOf(isNumber, 3)(v) && v.length === 3;

const isHazardKind = isOneOf(...HAZARD_KINDS);
/** More planets than any arena has. */
const isPlanet = isIndex(16);

const isHazard = isObject<HazardSetup>({
  id: isNumber,
  kind: isHazardKind,
  slot: isSlot,
  planet: isPlanet,
  up: isTriple,
  along: isTriple,
  from: isNumber,
  until: isNumber,
});

const isItem = isObject<ItemSetup>({
  id: isNumber,
  power: isPowerUp,
  pos: isTriple,
  until: isNumber,
});

const isSlots = isListOf(
  isObject<Slot>({
    role: isOneOf('HUMAN', 'AI', 'OFF', 'OPEN', 'REMOTE'),
    fighter: isFighter,
    name: isString,
    ready: isBoolean,
    online: isBoolean,
    ping: isNumber,
    wins: isNumber,
    kos: isNumber,
    points: isNumber,
    roundPoints: isNumber,
  }),
  MAX_PLAYERS,
);

const isLobby = isObject<LobbySnapshot>({
  arena: isArenaKey,
  rules: isRules,
  slots: (v): v is Slot[] => isSlots(v) && v.length === MAX_PLAYERS,
});

const isSetup = isObject<RoundSetup>({
  round: isNumber,
  arena: isArenaKey,
  rules: isRules,
  entrants: isListOf(
    isObject<EntrantSetup>({ slot: isSlot, name: isString, fighter: isFighter }),
    MAX_PLAYERS,
  ),
});

const isSnapshot = isObject<Snapshot>({
  round: isNumber,
  time: isNumber,
  acks: isListOf(isNumber, MAX_PLAYERS),
  riders: isListOf(
    (v): v is number[] => isListOf(isNumber, 32)(v) && v.length > RIDER_FIELDS && isSlot(v[0]),
    MAX_PLAYERS,
  ),
});

const isSharedEvent = isTagged<'kind', SharedEvent>('kind', {
  jump: { slot: isSlot },
  land: { slot: isSlot },
  capture: { slot: isSlot },
  callout: { slot: isSlot, text: isString, under: isBoolean },
  spawn: { item: isItem },
  pickup: { slot: isSlot, id: isNumber, power: isPowerUp },
  hazard: { hazard: isHazard },
  crash: { slot: isSlot, by: isNullOr(isSlot), text: isString },
  finish: { winner: isNullOr(isSlot), text: isString },
});

const isGuestMessage = isTagged<'t', GuestMessage>('t', {
  hello: { version: isNumber, token: isString, name: isString, fighter: isFighter },
  profile: { name: isString, fighter: isFighter, ready: isBoolean },
  input: { round: isNumber, seq: isNumber, inputs: isListOf(isNumber, 64) },
  hazard: { round: isNumber, kind: isHazardKind, planet: isPlanet, up: isTriple },
  bye: {},
  ping: { at: isNumber },
  pong: { at: isNumber },
});

const isHostMessage = isTagged<'t', HostMessage>('t', {
  welcome: { slot: isSlot },
  reject: { reason: isOneOf('full', 'version', 'kicked', 'closed', 'replaced') },
  lobby: { lobby: isLobby },
  start: {
    setup: isSetup,
    resume: isNullOr(
      isObject<Resume>({
        clock: isNumber,
        alive: isListOf(isSlot, MAX_PLAYERS),
        items: isListOf(isItem, MAX_ITEMS),
        hazards: isListOf(isHazard, MAX_HAZARDS),
      }),
    ),
  },
  snapshot: { snapshot: isSnapshot },
  trail: { round: isNumber, points: isListOf(isNumber, 4096) },
  event: { round: isNumber, time: isNumber, event: isSharedEvent },
  pause: { paused: isBoolean },
  end: {},
  ping: { at: isNumber },
  pong: { at: isNumber },
});

export function encode(message: GuestMessage | HostMessage): string {
  return JSON.stringify(message);
}

/** Null for anything that isn't a valid message, so callers can simply ignore it. */
export function decodeGuestMessage(raw: string): GuestMessage | null {
  return decode(raw, isGuestMessage);
}

export function decodeHostMessage(raw: string): HostMessage | null {
  return decode(raw, isHostMessage);
}

function decode<T>(raw: string, check: Check<T>): T | null {
  try {
    const value: unknown = JSON.parse(raw);
    return check(value) ? value : null;
  } catch {
    return null;
  }
}

// --- Packing: the messages sent 30 to 60 times a second are plain lists of numbers. ---

export function packInputs(inputs: readonly RiderInput[]): number[] {
  return inputs.flatMap((input) => [
    round(input.steer, 2),
    (input.jumpHeld ? 1 : 0) | (input.jetHeld ? 2 : 0) | (input.jumpPressed ? 4 : 0),
  ]);
}

export function unpackInputs(packed: readonly number[]): RiderInput[] {
  const inputs: RiderInput[] = [];
  for (let i = 0; i + 1 < packed.length; i += 2) {
    const flags = packed[i + 1];
    inputs.push({
      steer: Math.max(-1, Math.min(1, packed[i])),
      jumpHeld: (flags & 1) !== 0,
      jetHeld: (flags & 2) !== 0,
      jumpPressed: (flags & 4) !== 0,
    });
  }
  return inputs;
}

export function packRider(slot: number, rider: RiderState): number[] {
  const flags = (rider.grounded ? 1 : 0) | (rider.thrusting ? 2 : 0) | (rider.jetPrimed ? 4 : 0);
  return [
    slot,
    flags,
    rider.planet,
    round(rider.fuel, 2),
    round(rider.steer, 2),
    ...rider.pos.toArray().map((n) => round(n, 3)),
    ...rider.vel.toArray().map((n) => round(n, 3)),
    ...rider.up.toArray().map((n) => round(n, 5)),
    ...rider.forward.toArray().map((n) => round(n, 5)),
    round(rider.airTime, 3),
    round(rider.groundTime, 3),
    round(rider.boost, 2),
    ...rider.captureCooldown.map((n) => round(n, 2)),
  ];
}

export function unpackRider(packed: readonly number[], rider: RiderState): void {
  const [, flags, planet, fuel, steer] = packed;
  rider.grounded = (flags & 1) !== 0;
  rider.thrusting = (flags & 2) !== 0;
  rider.jetPrimed = (flags & 4) !== 0;
  // One cooldown per planet, so their number bounds the planet index.
  const cooldowns = packed.slice(RIDER_FIELDS, RIDER_FIELDS + rider.captureCooldown.length);
  rider.planet = Math.max(0, Math.min(rider.captureCooldown.length - 1, Math.trunc(planet)));
  rider.fuel = fuel;
  rider.steer = steer;
  rider.pos.fromArray(packed, 5);
  rider.vel.fromArray(packed, 8);
  rider.up.fromArray(packed, 11);
  rider.forward.fromArray(packed, 14);
  rider.airTime = packed[17];
  rider.groundTime = packed[18];
  rider.boost = packed[19];
  cooldowns.forEach((cooldown, i) => (rider.captureCooldown[i] = cooldown));
}

export interface TrailUpdate {
  slot: number;
  time: number;
  pos: [number, number, number];
  altitude: number;
}

export function packTrailPoint(slot: number, { time, pos, altitude }: TrailPoint): number[] {
  return [
    slot,
    round(time, 3),
    round(pos.x, 3),
    round(pos.y, 3),
    round(pos.z, 3),
    round(altitude, 2),
  ];
}

export function unpackTrail(packed: readonly number[]): TrailUpdate[] {
  const updates: TrailUpdate[] = [];
  for (let i = 0; i + 5 < packed.length; i += 6) {
    const [slot, time, x, y, z, altitude] = packed.slice(i, i + 6);
    updates.push({ slot, time, pos: [x, y, z], altitude });
  }
  return updates;
}

function round(value: number, digits: number): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}
