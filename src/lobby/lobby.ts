import type { ArenaKey } from '../config/arenas';
import { FIGHTERS } from '../config/fighters';
import { MAX_PLAYERS } from '../config/players';
import { DEFAULT_RULES, type EntrantSetup, type RoundSetup, type Rules } from '../sim/rules';
import { hats } from './scores';

export type PlayMode = 'SOLO' | 'LOCAL' | 'LAN';

/** OPEN waits for a guest; REMOTE is taken by one. Both only occur in LAN mode. */
export type SlotRole = 'HUMAN' | 'AI' | 'OFF' | 'OPEN' | 'REMOTE';

export interface Slot {
  role: SlotRole;
  /** Index into FIGHTERS. */
  fighter: number;
  name: string;
  ready: boolean;
  /** False while a guest has lost the connection and may still come back. */
  online: boolean;
  /** Round-trip time to the host, in milliseconds. */
  ping: number;
  wins: number;
  kos: number;
  /** Points in this match, and the part of them from the current round. */
  points: number;
  roundPoints: number;
}

/** The part of the lobby that a host shares with guests. */
export interface LobbySnapshot {
  /** Whether the host is only a screen, for people who use their phone as the controller. */
  party: boolean;
  arena: ArenaKey;
  rules: Rules;
  slots: Slot[];
}

export const NAME_LENGTH = 10;

/** How many people can share one keyboard. */
export const MAX_LOCAL_HUMANS = 4;

/** Who plays, where, and by which rules. The screen redraws from this whenever it changes. */
export class Lobby {
  mode: PlayMode = 'SOLO';
  /** Only in LAN mode; see LobbySnapshot. */
  party = false;
  arena: ArenaKey = 'MEDIUM';
  rules: Rules = { ...DEFAULT_RULES };
  soloCount = 4;
  /** People who share this device in LOCAL mode. */
  localCount = 2;
  slots: Slot[] = Array.from({ length: MAX_PLAYERS }, (_, i) => ({
    role: 'OFF',
    fighter: i % FIGHTERS.length,
    name: `P${i + 1}`,
    ready: false,
    online: true,
    ping: 0,
    wins: 0,
    kos: 0,
    points: 0,
    roundPoints: 0,
  }));
  private readonly listeners = new Set<() => void>();

  constructor() {
    this.setMode('SOLO');
  }

  onChange(listener: () => void): void {
    this.listeners.add(listener);
  }

  offChange(listener: () => void): void {
    this.listeners.delete(listener);
  }

  /** Applies a change and tells everyone who draws or shares the lobby. */
  update(change: (lobby: this) => void): void {
    change(this);
    for (const listener of this.listeners) listener();
  }

  get activeCount(): number {
    return this.slots.filter(isPlaying).length;
  }

  /** `hostName` is null for a screen without a rider of its own. */
  setMode(mode: PlayMode, hostName: string | null = 'HOST'): void {
    this.update(() => {
      this.mode = mode;
      this.party = mode === 'LAN' && hostName === null;
      this.slots.forEach((slot, i) => {
        slot.ready = false;
        slot.online = true;
        if (mode === 'LAN') {
          const isHost = i === 0 && hostName !== null;
          slot.role = isHost ? 'HUMAN' : 'OPEN';
          slot.name = isHost ? hostName : `OPEN P${i + 1}`;
        } else {
          const humans = mode === 'SOLO' ? 1 : this.localCount;
          const players = mode === 'SOLO' ? this.soloCount : 4;
          if (i < humans) slot.role = 'HUMAN';
          else slot.role = i < players ? 'AI' : 'OFF';
          slot.name = i < humans ? `P${i + 1}` : `BOT ${i + 1}`;
        }
      });
    });
  }

  /** The slots of the people who share this device in LOCAL mode, in order. */
  get localSlots(): number[] {
    return this.slots.flatMap(({ role }, i) => (role === 'HUMAN' ? [i] : []));
  }

  /** One more person at this device takes the first slot that has no person yet. */
  addLocal(): void {
    if (this.localSlots.length >= MAX_LOCAL_HUMANS) return;
    this.update(({ slots }) => {
      const index = slots.findIndex(({ role }) => role !== 'HUMAN');
      Object.assign(slots[index], { role: 'HUMAN', name: `P${index + 1}` });
    });
  }

  /** A bot takes over from a person at this device. */
  removeLocal(index: number): void {
    this.update(({ slots }) => {
      Object.assign(slots[index], { role: 'AI', name: `BOT ${index + 1}` });
    });
  }

  /** Steps a slot through the roles it can have in the current mode. */
  cycleRole(index: number): void {
    const slot = this.slots[index];
    if ((index === 0 && !this.party) || slot.role === 'REMOTE') return;
    this.update(() => {
      switch (this.mode) {
        case 'SOLO':
          slot.role = slot.role === 'AI' ? 'OFF' : 'AI';
          break;
        case 'LOCAL': {
          const humans = this.slots.filter((s) => s.role === 'HUMAN').length;
          if (slot.role === 'HUMAN') slot.role = 'AI';
          else if (slot.role === 'AI') slot.role = 'OFF';
          else slot.role = humans < MAX_LOCAL_HUMANS ? 'HUMAN' : 'AI';
          slot.name = slot.role === 'HUMAN' ? `P${index + 1}` : `BOT ${index + 1}`;
          break;
        }
        case 'LAN':
          if (slot.role === 'OPEN') slot.role = 'AI';
          else if (slot.role === 'AI') slot.role = 'OFF';
          else slot.role = 'OPEN';
          slot.name = { AI: `BOT ${index + 1}`, OFF: 'CLOSED', OPEN: `OPEN P${index + 1}` }[
            slot.role
          ];
          break;
      }
    });
  }

  cycleFighter(index: number, direction: 1 | -1): void {
    this.update(() => {
      const slot = this.slots[index];
      slot.fighter = (slot.fighter + FIGHTERS.length + direction) % FIGHTERS.length;
    });
  }

  resetScores(): void {
    this.update(() => {
      for (const slot of this.slots) {
        slot.wins = 0;
        slot.kos = 0;
        slot.points = 0;
        slot.roundPoints = 0;
      }
    });
  }

  roundSetup(round: number): RoundSetup {
    const playing = this.slots.flatMap((slot, i) => (isPlaying(slot) ? [i] : []));
    const hatOf = hats(this.slots, playing);
    const entrants = playing.map((slot): EntrantSetup => {
      const { name, fighter } = this.slots[slot];
      return { slot, name, fighter, hat: hatOf.get(slot) ?? null };
    });
    return { round, arena: this.arena, rules: { ...this.rules }, entrants };
  }

  snapshot(): LobbySnapshot {
    const { party, arena, rules, slots } = this;
    return { party, arena, rules, slots };
  }

  restore(snapshot: LobbySnapshot): void {
    this.update(() => {
      Object.assign(this, snapshot);
    });
  }
}

/** Whoever joined a party first may start it from their phone. -1 if nobody is there. */
export function captainOf(slots: readonly Slot[]): number {
  return slots.findIndex(({ role, online }) => role === 'REMOTE' && online);
}

export function isPlaying(slot: Slot): boolean {
  return slot.role === 'HUMAN' || slot.role === 'AI' || slot.role === 'REMOTE';
}

export function cleanName(raw: string, fallback: string): string {
  return raw.trim().slice(0, NAME_LENGTH) || fallback;
}
