import type { LobbySnapshot } from '../lobby/lobby';
import type { RiderInput } from '../sim/rider';
import { JoinError, type JoinErrorCode, type Link } from './link';
import {
  decodeHostMessage,
  encode,
  packInputs,
  PROTOCOL_VERSION,
  unpackTrail,
  type Choice,
  type GuestMessage,
  type HostMessage,
  type RejectReason,
} from './protocol';
import { RemoteMatch } from './remoteMatch';

const HEARTBEAT_MS = 1_000;
const SILENCE_TIMEOUT_MS = 6_000;
const RECONNECT_FOR_MS = 30_000;
const RETRY_MS = 1_500;

export type LeaveReason = RejectReason | JoinErrorCode | 'lost';

export type GuestStatus =
  { state: 'connecting' | 'joined' | 'reconnecting' } | { state: 'closed'; reason: LeaveReason };

export interface Profile {
  name: string;
  fighter: number;
  ready: boolean;
}

export interface GuestHandlers {
  onStatus: (status: GuestStatus) => void;
  onLobby: (lobby: LobbySnapshot, mySlot: number) => void;
  onStart: (match: RemoteMatch) => void;
  /** The host went back to the lobby. */
  onEnd: () => void;
  onPause: (paused: boolean) => void;
  onPing: (ms: number) => void;
  readInput: () => RiderInput;
}

export interface GuestOptions extends GuestHandlers {
  connect: () => Promise<Link>;
  /** False for connections made by exchanging codes, which can't be repeated automatically. */
  canReconnect: boolean;
  token: string;
  profile: Profile;
}

/** A guest's side of a LAN room. Comes back by itself after a short loss of connection. */
export class GuestSession {
  mySlot = -1;
  private link: Link | null = null;
  private match: RemoteMatch | null = null;
  private lastHeard = 0;
  /** When the connection broke, or 0 while it works. */
  private lostAt = 0;
  private stopped = false;
  private readonly heartbeat: ReturnType<typeof setInterval>;

  constructor(private readonly options: GuestOptions) {
    this.heartbeat = setInterval(this.checkLink, HEARTBEAT_MS);
    options.onStatus({ state: 'connecting' });
    void this.connect();
  }

  updateProfile(change: Partial<Profile>): void {
    Object.assign(this.options.profile, change);
    this.send({ t: 'profile', ...this.options.profile });
  }

  choose(choice: Choice): void {
    this.send({ t: 'choose', choice });
  }

  go(): void {
    this.send({ t: 'go' });
  }

  leave(): void {
    if (this.stopped) return;
    this.send({ t: 'bye' });
    this.stop();
  }

  private async connect(): Promise<void> {
    let link: Link;
    try {
      link = await this.options.connect();
    } catch (error) {
      if (this.isStopped()) return;
      const code = error instanceof JoinError ? error.code : 'offline';
      if (this.lostAt === 0) this.close(code);
      else if (Date.now() - this.lostAt > RECONNECT_FOR_MS) this.close('lost');
      else setTimeout(() => void this.connect(), RETRY_MS);
      return;
    }
    if (this.isStopped()) {
      link.close();
      return;
    }
    this.link = link;
    this.lastHeard = Date.now();
    link.onMessage = (raw) => {
      const message = decodeHostMessage(raw);
      if (message) this.receive(message);
    };
    link.onClose = this.lose;
    const { token, profile } = this.options;
    this.send({
      t: 'hello',
      version: PROTOCOL_VERSION,
      token,
      name: profile.name,
      fighter: profile.fighter,
    });
  }

  private receive(message: HostMessage): void {
    this.lastHeard = Date.now();
    switch (message.t) {
      case 'welcome':
        this.mySlot = message.slot;
        this.lostAt = 0;
        this.options.onStatus({ state: 'joined' });
        // After a reconnect the old round is outdated. The host sends it again if it still runs.
        if (this.match) this.endMatch();
        break;
      case 'reject':
        this.close(message.reason);
        break;
      case 'lobby':
        this.options.onLobby(message.lobby, this.mySlot);
        break;
      case 'start': {
        const { round } = message.setup;
        this.match = new RemoteMatch({
          setup: message.setup,
          resume: message.resume,
          mySlot: this.mySlot,
          readInput: this.options.readInput,
          sendInputs: (seq, inputs) => {
            this.send({ t: 'input', round, seq, inputs: packInputs(inputs) }, 'fast');
          },
        });
        this.options.onStart(this.match);
        break;
      }
      case 'snapshot':
        if (this.isCurrent(message.snapshot.round)) this.match?.receiveSnapshot(message.snapshot);
        break;
      case 'trail':
        if (this.isCurrent(message.round)) this.match?.receiveTrail(unpackTrail(message.points));
        break;
      case 'event':
        if (this.isCurrent(message.round)) this.match?.receiveEvent(message.time, message.event);
        break;
      case 'pause':
        this.options.onPause(message.paused);
        break;
      case 'end':
        this.endMatch();
        break;
      case 'ping':
        this.send({ t: 'pong', at: message.at });
        break;
      case 'pong':
        this.options.onPing(Math.max(1, Math.round(performance.now() - message.at)));
        break;
    }
  }

  private endMatch(): void {
    this.match = null;
    this.options.onEnd();
  }

  private isCurrent(round: number): boolean {
    return this.match?.setup.round === round;
  }

  private readonly checkLink = (): void => {
    if (!this.link) return;
    if (Date.now() - this.lastHeard > SILENCE_TIMEOUT_MS) this.lose();
    else this.send({ t: 'ping', at: performance.now() });
  };

  private readonly lose = (): void => {
    if (this.stopped) return;
    this.dropLink();
    if (!this.options.canReconnect) {
      this.close('lost');
      return;
    }
    this.lostAt ||= Date.now();
    this.options.onStatus({ state: 'reconnecting' });
    void this.connect();
  };

  private close(reason: LeaveReason): void {
    this.stop();
    this.options.onStatus({ state: 'closed', reason });
  }

  private stop(): void {
    this.stopped = true;
    clearInterval(this.heartbeat);
    this.dropLink();
  }

  /** `stopped` can change while waiting for a connection, which TypeScript can't see. */
  private isStopped(): boolean {
    return this.stopped;
  }

  private dropLink(): void {
    const { link } = this;
    this.link = null;
    if (!link) return;
    link.onMessage = () => undefined;
    link.onClose = () => undefined;
    link.close();
  }

  private send(message: GuestMessage, lane?: 'fast'): void {
    this.link?.send(encode(message), lane);
  }
}
