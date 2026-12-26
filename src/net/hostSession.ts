import { MAX_PLAYERS } from '../config/players';
import { captainOf, cleanName, type Lobby } from '../lobby/lobby';
import { BotController } from '../sim/bot';
import type { Controller, LocalMatch } from '../sim/localMatch';
import type { MatchEvent } from '../sim/match';
import { InputQueue } from './inputQueue';
import type { Lane, Link } from './link';
import {
  decodeGuestMessage,
  encode,
  isShared,
  packRider,
  packTrailPoint,
  PROTOCOL_VERSION,
  trailKey,
  unpackInputs,
  type GuestMessage,
  type HostMessage,
} from './protocol';
import { randomId } from './randomId';

const SNAPSHOT_SECONDS = 1 / 30;
/** For phones that are only a controller, and show no more than their fuel. */
const PARTY_SNAPSHOT_SECONDS = 1 / 15;
const HEARTBEAT_MS = 1_000;
const HELLO_TIMEOUT_MS = 8_000;
const SILENCE_TIMEOUT_MS = 6_000;
/** How long a guest who lost the connection keeps their place in the lobby. */
const HOLD_SEAT_MS = 30_000;
/** Numbers per trail message: 150 points of 6, comfortably below WebRTC's message limit. */
const TRAIL_CHUNK = 900;
/** After this many ticks without input, a bot steers until the guest is back. */
const BOT_TAKEOVER_TICKS = 45;

interface Seat {
  slot: number;
  /** Secret chosen by the guest's page, which lets it return to the same seat. */
  token: string;
  link: Link | null;
  inputs: InputQueue;
  lastHeard: number;
  /** When to give the seat away, once the guest is gone. */
  releaseAt: number;
}

/** The host's side of a LAN room: who sits where, and what everyone gets to know. */
export class HostSession {
  /** The captain of a party wants to start, or go on. */
  onGo: () => void = () => undefined;
  private readonly seats = new Map<string, Seat>();
  private readonly heartbeat: ReturnType<typeof setInterval>;
  private match: LocalMatch | null = null;
  private paused = false;
  private sinceSnapshot = 0;
  private trailPoints: number[] = [];

  constructor(private readonly lobby: Lobby) {
    lobby.onChange(this.shareLobby);
    this.heartbeat = setInterval(this.checkSeats, HEARTBEAT_MS);
  }

  /** Takes a new connection. It becomes a guest once it has introduced itself. */
  readonly accept = (link: Link): void => {
    const timeout = setTimeout(() => {
      link.close();
    }, HELLO_TIMEOUT_MS);
    link.onMessage = (raw) => {
      const message = decodeGuestMessage(raw);
      if (message?.t !== 'hello') return;
      clearTimeout(timeout);
      this.welcome(link, message);
    };
  };

  controllerFor(slot: number): Controller {
    const bot = new BotController(slot);
    return {
      sample: (entrant, match) => {
        const inputs = this.seatAt(slot)?.inputs;
        const input = inputs?.next();
        const missing = !inputs || inputs.starvedTicks > BOT_TAKEOVER_TICKS;
        return !input || missing ? bot.sample(entrant, match) : input;
      },
    };
  }

  startMatch(match: LocalMatch): void {
    this.match = match;
    this.paused = false;
    this.trailPoints = [];
    this.sinceSnapshot = 0;
    match.onTrailPoint = (slot, path, point) => {
      if (this.lobby.party) return;
      this.trailPoints.push(...packTrailPoint(trailKey(slot, path), point));
    };
    for (const seat of this.seats.values()) seat.inputs.reset();
    this.broadcast({ t: 'start', setup: match.setup, resume: null });
  }

  endMatch(): void {
    if (!this.match) return;
    this.match = null;
    this.paused = false;
    this.broadcast({ t: 'end' });
    this.checkSeats();
  }

  relay(event: MatchEvent): void {
    if (!this.match || !isShared(event)) return;
    const { clock, setup } = this.match;
    this.broadcast({ t: 'event', round: setup.round, time: clock, event });
  }

  /** Call once per frame while a match is running. */
  update(dt: number): void {
    const { match } = this;
    if (!match || (match.phase !== 'PLAYING' && match.phase !== 'SLOW_MOTION')) return;
    this.sinceSnapshot += dt;
    const interval = this.lobby.party ? PARTY_SNAPSHOT_SECONDS : SNAPSHOT_SECONDS;
    if (this.sinceSnapshot < interval) return;
    this.sinceSnapshot %= interval;

    const { round } = match.setup;
    if (this.trailPoints.length > 0) {
      this.broadcast({ t: 'trail', round, points: this.trailPoints });
      this.trailPoints = [];
    }
    const acks = Array.from({ length: MAX_PLAYERS }, () => 0);
    for (const { slot, inputs } of this.seats.values()) acks[slot] = inputs.confirmed;
    const riders = match.entrants
      .filter(({ riding }) => riding)
      .map(({ slot, state }) => packRider(slot, state));
    const snapshot = { round, time: Math.round(match.clock * 1000) / 1000, acks, riders };
    this.broadcast({ t: 'snapshot', snapshot }, 'fast');
  }

  /** Between rounds, frees the places of people who are not coming back. */
  releaseGone(): void {
    for (const seat of [...this.seats.values()]) {
      if (!seat.link && Date.now() >= seat.releaseAt) this.release(seat);
    }
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    this.broadcast({ t: 'pause', paused });
  }

  kick(slot: number): void {
    const seat = this.seatAt(slot);
    if (!seat) return;
    this.send(seat, { t: 'reject', reason: 'kicked' });
    this.removeGuest(seat);
  }

  close(): void {
    clearInterval(this.heartbeat);
    this.lobby.offChange(this.shareLobby);
    this.broadcast({ t: 'reject', reason: 'closed' });
    for (const seat of this.seats.values()) this.detach(seat);
    this.seats.clear();
  }

  // --- Seats ---

  private welcome(link: Link, hello: Extract<GuestMessage, { t: 'hello' }>): void {
    const refuse = (reason: 'version' | 'full') => {
      link.send(encode({ t: 'reject', reason }));
      link.close();
    };
    if (hello.version !== PROTOCOL_VERSION) {
      refuse('version');
      return;
    }
    let seat = this.seats.get(hello.token);
    if (seat) {
      // The same page again, after a lost connection or in a duplicated tab.
      this.send(seat, { t: 'reject', reason: 'replaced' });
      this.detach(seat);
    } else {
      const slot = this.lobby.slots.findIndex((s) => s.role === 'OPEN');
      if (slot < 0) {
        refuse('full');
        return;
      }
      seat = {
        slot,
        token: hello.token,
        link: null,
        inputs: new InputQueue(),
        lastHeard: 0,
        releaseAt: Infinity,
      };
      this.seats.set(hello.token, seat);
    }

    this.attach(seat, link);
    this.send(seat, { t: 'welcome', slot: seat.slot });
    this.lobby.update(({ slots }) => {
      Object.assign(slots[seat.slot], {
        role: 'REMOTE',
        online: true,
        name: cleanName(hello.name, `P${seat.slot + 1}`),
        fighter: hello.fighter,
      });
    });
    this.catchUp(seat);
  }

  private attach(seat: Seat, link: Link): void {
    seat.link = link;
    seat.lastHeard = Date.now();
    seat.releaseAt = Infinity;
    seat.inputs.reset();
    link.onMessage = (raw) => {
      const message = decodeGuestMessage(raw);
      if (message) this.receive(seat, message);
    };
    link.onClose = () => {
      this.lose(seat);
    };
  }

  private detach(seat: Seat): void {
    const { link } = seat;
    seat.link = null;
    if (!link) return;
    link.onMessage = () => undefined;
    link.onClose = () => undefined;
    link.close();
  }

  /** Brings a guest who arrives during a round up to date. */
  private catchUp(seat: Seat): void {
    const { match } = this;
    // After the start, which always begins unpaused.
    const sharePause = () => {
      if (this.paused) this.send(seat, { t: 'pause', paused: true });
    };
    if (match?.phase === 'COUNTDOWN') {
      this.send(seat, { t: 'start', setup: match.setup, resume: null });
      sharePause();
    } else if (match?.phase === 'PLAYING') {
      const { setup, clock, entrants } = match;
      const items = [...match.items.values()];
      const hazards = [...match.hazards.values()];
      const chaos = [...match.chaos.values()];
      const statuses = entrants.map(({ status }) => status);
      const resume = { clock, entrants: statuses, items, hazards, chaos };
      this.send(seat, { t: 'start', setup, resume });
      sharePause();
      if (this.lobby.party) return;
      // Points still waiting in `trailPoints` go to everyone later, so leave them out here.
      const waiting = countByTrail(this.trailPoints);
      const history = entrants.flatMap(({ slot, paths }) =>
        paths.flatMap(({ points }, path) => {
          const key = trailKey(slot, path);
          const known = Math.max(0, points.length - (waiting.get(key) ?? 0));
          return points.slice(0, known).flatMap((point) => packTrailPoint(key, point));
        }),
      );
      for (let i = 0; i < history.length; i += TRAIL_CHUNK) {
        const points = history.slice(i, i + TRAIL_CHUNK);
        this.send(seat, { t: 'trail', round: setup.round, points });
      }
    }
  }

  private receive(seat: Seat, message: GuestMessage): void {
    seat.lastHeard = Date.now();
    switch (message.t) {
      case 'input':
        if (message.round === this.match?.setup.round) {
          seat.inputs.push(message.seq, unpackInputs(message.inputs));
        }
        break;
      case 'profile':
        this.lobby.update(({ slots }) => {
          const slot = slots[seat.slot];
          slot.name = cleanName(message.name, `P${seat.slot + 1}`);
          slot.fighter = message.fighter;
          slot.ready = message.ready;
        });
        break;
      case 'ping':
        this.send(seat, { t: 'pong', at: message.at });
        break;
      case 'pong': {
        const ping = Math.max(1, Math.round(performance.now() - message.at));
        this.lobby.update(({ slots }) => {
          slots[seat.slot].ping = ping;
        });
        break;
      }
      case 'choose':
        if (seat.slot !== captainOf(this.lobby.slots) || !this.lobby.party) break;
        this.lobby.update((lobby) => {
          lobby.arena = message.choice.arena;
          lobby.rules.target = message.choice.target;
        });
        break;
      case 'go':
        if (seat.slot === captainOf(this.lobby.slots) && this.lobby.party) this.onGo();
        break;
      case 'bye':
        this.removeGuest(seat);
        break;
      case 'hello':
        break;
    }
  }

  private readonly checkSeats = (): void => {
    const now = Date.now();
    for (const seat of [...this.seats.values()]) {
      if (seat.link && now - seat.lastHeard > SILENCE_TIMEOUT_MS) this.lose(seat);
      if (seat.link) this.send(seat, { t: 'ping', at: performance.now() });
      else if (!this.match && now >= seat.releaseAt) this.release(seat);
    }
  };

  /** The connection broke; the guest may come back. */
  private lose(seat: Seat): void {
    this.detach(seat);
    seat.releaseAt = Date.now() + HOLD_SEAT_MS;
    this.lobby.update(({ slots }) => {
      slots[seat.slot].online = false;
      slots[seat.slot].ready = false;
    });
  }

  /** The guest left for good. During a round a bot finishes it for them. */
  private removeGuest(seat: Seat): void {
    this.lose(seat);
    this.seats.delete(seat.token);
    seat.token = randomId();
    seat.releaseAt = 0;
    if (this.match) this.seats.set(seat.token, seat);
    else this.release(seat);
  }

  private release(seat: Seat): void {
    this.seats.delete(seat.token);
    this.lobby.update(({ slots }) => {
      Object.assign(slots[seat.slot], {
        role: 'OPEN',
        online: true,
        ready: false,
        ping: 0,
        wins: 0,
        kos: 0,
        points: 0,
        roundPoints: 0,
        name: `OPEN P${seat.slot + 1}`,
      });
    });
  }

  private seatAt(slot: number): Seat | undefined {
    return [...this.seats.values()].find((seat) => seat.slot === slot);
  }

  private readonly shareLobby = (): void => {
    this.broadcast({ t: 'lobby', lobby: this.lobby.snapshot() });
  };

  private send(seat: Seat, message: HostMessage): void {
    seat.link?.send(encode(message));
  }

  private broadcast(message: HostMessage, lane?: Lane): void {
    if (this.seats.size === 0) return;
    const raw = encode(message);
    for (const { link } of this.seats.values()) link?.send(raw, lane);
  }
}

function countByTrail(packedTrail: readonly number[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (let i = 0; i < packedTrail.length; i += 6) {
    counts.set(packedTrail[i], (counts.get(packedTrail[i]) ?? 0) + 1);
  }
  return counts;
}
