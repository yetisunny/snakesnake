import { answerInvite, createInvite } from '../net/directLink';
import { isDirectCode } from '../net/directCode';
import {
  GuestSession,
  type GuestStatus,
  type LeaveReason,
  type Profile,
} from '../net/guestSession';
import { HostSession } from '../net/hostSession';
import type { Link } from '../net/link';
import type { Choice } from '../net/protocol';
import { hostOnline, joinOnline, type RoomStatus } from '../net/onlineLink';
import { randomId } from '../net/randomId';
import type { RemoteMatch } from '../net/remoteMatch';
import { hostTabs, joinTab } from '../net/tabLink';
import type { RiderInput } from '../sim/rider';
import { captainOf, cleanName, type Lobby } from './lobby';

/** No I, O, 0 or 1, which are easy to mix up when read aloud. */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 4;
const TOKEN_KEY = 'orbital-trail-token';

export type LanState =
  | { view: 'idle'; problem?: LeaveReason }
  | { view: 'hosting'; code: string; status: RoomStatus }
  | { view: 'connecting'; code: string | null; again: boolean }
  | { view: 'joined'; ping: number };

/** What the rest of the game does when someone else decides something. */
export interface RoomEvents {
  /** Only for the big screen of a party: its captain wants to start, or go on. */
  onGo: () => void;
  onStart: (match: RemoteMatch) => void;
  onEnd: () => void;
  onPause: (paused: boolean) => void;
  readInput: () => RiderInput;
}

/** Hosting and joining LAN rooms. The LAN panel shows `state`; the game uses `host` and `guest`. */
export class Lan {
  state: LanState = { view: 'idle' };
  host: HostSession | null = null;
  guest: GuestSession | null = null;
  /** Whether someone without a room is here to join a big screen, or to become one. */
  wantsParty = false;
  private stopHosting: () => void = () => undefined;
  private acceptReply: ((code: string) => Promise<void>) | null = null;
  /** Empty until the person fills it in; then they are simply called P1, P2 and so on. */
  private name = '';
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly lobby: Lobby,
    private readonly events: RoomEvents,
  ) {}

  onChange(listener: () => void): void {
    this.listeners.add(listener);
  }

  /** The slot of the person at this device. It is the first one until a host assigns another. */
  get mySlot(): number {
    return Math.max(0, this.guest?.mySlot ?? 0);
  }

  /** Whether this device decides the arena, the rules and when to start. */
  get isInCharge(): boolean {
    return this.lobby.mode !== 'LAN' || this.host !== null;
  }

  /** Whether this device is only the screen, and phones are the controllers. */
  get isScreen(): boolean {
    return this.host !== null && this.lobby.party;
  }

  /** Whether this device is only a controller, for a game on another screen. */
  get isController(): boolean {
    return this.guest !== null && this.lobby.party;
  }

  get isCaptain(): boolean {
    return this.isController && captainOf(this.lobby.slots) === this.mySlot;
  }

  /** Whether this device picks the arena and the length, and when to start. */
  get canStart(): boolean {
    return this.isInCharge || this.isCaptain;
  }

  choose(change: Partial<Choice>): void {
    const { arena, rules } = this.lobby;
    const choice = { arena, target: rules.target, ...change };
    if (this.guest) this.guest.choose(choice);
    else {
      this.lobby.update((lobby) => {
        lobby.arena = choice.arena;
        lobby.rules.target = choice.target;
      });
    }
  }

  canEditFighter(slot: number): boolean {
    if (this.lobby.mode !== 'LAN') return true;
    if (this.guest) return slot === this.mySlot;
    return (
      (slot === 0 && !this.lobby.party) ||
      (this.host !== null && this.lobby.slots[slot].role === 'AI')
    );
  }

  setName(raw: string): void {
    this.name = cleanName(raw, '');
    if (this.guest) this.guest.updateProfile({ name: this.name });
    else if (this.lobby.mode === 'LAN' && !this.isScreen) {
      this.lobby.update(({ slots }) => {
        slots[0].name = this.name || 'P1';
      });
    }
  }

  cycleFighter(slot: number, direction: 1 | -1): void {
    if (!this.canEditFighter(slot)) return;
    this.lobby.cycleFighter(slot, direction);
    this.guest?.updateProfile({ fighter: this.lobby.slots[slot].fighter });
  }

  toggleReady(): void {
    this.guest?.updateProfile({ ready: !this.lobby.slots[this.mySlot].ready });
  }

  // --- Hosting ---

  /** For a `party`, this device is only the screen. */
  openRoom({ party = false } = {}): void {
    this.leave();
    this.lobby.setMode('LAN', party ? null : this.name || 'P1');
    this.host = new HostSession(this.lobby);
    this.host.onGo = this.events.onGo;
    this.announce(createCode());
  }

  /** Makes the room reachable under `code`, or under another one if that is taken. */
  private announce(code: string): void {
    const { host } = this;
    if (!host) return;
    this.stopHosting();
    const stopTabs = hostTabs(code, host.accept);
    const stopOnline = hostOnline(code, {
      onLink: host.accept,
      onStatus: (status) => {
        this.setState({ view: 'hosting', code, status });
      },
      onCodeTaken: () => {
        this.announce(createCode());
      },
    });
    this.stopHosting = () => {
      stopTabs();
      stopOnline();
    };
  }

  // --- Joining ---

  joinRoom(rawCode: string): void {
    const code = rawCode.trim().toUpperCase();
    if (!isRoomCode(code)) return;
    rememberRoom(code);
    // Another window of this browser answers at once; otherwise go through the internet.
    this.join(() => joinTab(code).catch(() => joinOnline(code)), code);
  }

  private join(connect: () => Promise<Link>, code: string | null): void {
    const { fighter } = this.lobby.slots[this.mySlot];
    this.leave({ keepAddress: true });
    this.lobby.setMode('LAN', this.name || 'P1');
    const profile: Profile = { name: this.name, fighter, ready: false };
    const session: GuestSession = new GuestSession({
      ...this.events,
      connect,
      canReconnect: code !== null,
      token: sessionToken(),
      profile,
      onStatus: (status) => {
        this.showStatus(status, code);
      },
      onLobby: (snapshot) => {
        this.lobby.restore(snapshot);
      },
      onPing: (ping) => {
        if (this.state.view === 'joined') this.setState({ view: 'joined', ping });
      },
    });
    this.guest = session;
  }

  private showStatus(status: GuestStatus, code: string | null): void {
    switch (status.state) {
      case 'connecting':
      case 'reconnecting':
        this.setState({ view: 'connecting', code, again: status.state === 'reconnecting' });
        break;
      case 'joined':
        this.setState({ view: 'joined', ping: 0 });
        break;
      case 'closed':
        this.leave();
        this.setState({ view: 'idle', problem: status.reason });
        break;
    }
  }

  // --- Connecting without internet ---

  /** Opens a room if needed and returns an invite code for one guest. */
  async createInvite(): Promise<string> {
    if (!this.host) this.openRoom();
    const { host } = this;
    const invite = await createInvite();
    void invite.link.then((link) => host?.accept(link));
    this.acceptReply = invite.accept;
    return invite.code;
  }

  /**
   * Handles any text that was scanned or pasted: a room code, an invite link, an invite code or a
   * reply code. Returns a reply code for the host if there is one to show.
   */
  async useCode(raw: string): Promise<{ reply: string | null }> {
    const text = raw.trim();
    if (!isDirectCode(text)) {
      const code = roomCodeIn(text);
      if (!code) throw new Error('Unknown code');
      this.joinRoom(code);
      return { reply: null };
    }
    if (text.startsWith('O')) {
      const { code, link } = await answerInvite(text);
      this.join(() => link, null);
      return { reply: code };
    }
    if (!this.acceptReply) throw new Error('Reply without an invite');
    await this.acceptReply(text);
    this.acceptReply = null;
    return { reply: null };
  }

  leave({ keepAddress = false } = {}): void {
    const { guest, host } = this;
    if (!guest && !host) return;
    const fighter = this.lobby.slots[this.mySlot].fighter;
    this.guest = null;
    this.host = null;
    guest?.leave();
    host?.close();
    this.stopHosting();
    this.stopHosting = () => undefined;
    this.acceptReply = null;
    if (guest) {
      this.lobby.slots[0].fighter = fighter;
      this.events.onEnd();
    }
    if (!keepAddress) rememberRoom(null);
    this.lobby.setMode('LAN', this.name || 'P1');
    this.setState({ view: 'idle' });
  }

  private setState(state: LanState): void {
    this.state = state;
    for (const listener of this.listeners) listener();
  }
}

export function isRoomCode(text: string): boolean {
  return /^[A-Z0-9]{4}$/.test(text);
}

/** Finds a room code in an invite link, or takes the text itself. */
export function roomCodeIn(text: string): string | null {
  const code = (/[?&]join=([a-z0-9]{4})\b/i.exec(text)?.[1] ?? text).toUpperCase();
  return isRoomCode(code) ? code : null;
}

export function inviteUrl(code: string): string {
  const url = new URL(location.href);
  url.search = `?join=${code}`;
  url.hash = '';
  return url.href;
}

function createCode(): string {
  const random = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(random, (n) => CODE_ALPHABET[n % CODE_ALPHABET.length]).join('');
}

/** Keeps the room in the address, so that reloading the page rejoins it. */
function rememberRoom(code: string | null): void {
  const url = new URL(location.href);
  if (code) url.searchParams.set('join', code);
  else url.searchParams.delete('join');
  try {
    history.replaceState(null, '', url);
  } catch {
    // Not allowed where the page is embedded in another one. Reloading just won't rejoin then.
  }
}

/** Identifies this tab to the host, so that it gets its seat back after a reload. */
function sessionToken(): string {
  const fresh = randomId();
  try {
    const token = sessionStorage.getItem(TOKEN_KEY) ?? fresh;
    sessionStorage.setItem(TOKEN_KEY, token);
    return token;
  } catch {
    return fresh;
  }
}
