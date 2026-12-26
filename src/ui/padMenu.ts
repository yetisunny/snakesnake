import { ARENAS, type ArenaKey } from '../config/arenas';
import { MAX_PADS, type Gamepads, type Pad } from '../input/gamepads';
import type { Lan } from '../lobby/lan';
import type { Lobby } from '../lobby/lobby';
import { TARGETS } from '../sim/rules';
import { byId } from './dom';
import type { PadFocus } from './padFocus';

const ARENA_KEYS = Object.keys(ARENAS) as ArenaKey[];

export interface PadMenuActions {
  /** Goes to split screen on this device with this many people. */
  playTogether: (people: number) => void;
  start: () => void;
  /** Shows a slot's fighter large. */
  select: (slot: number) => void;
}

/** Works the lobby with controllers: the first one moves over it, the others pick a fighter. */
export class PadMenu {
  private readonly overlay = byId('lobby-overlay');

  constructor(
    private readonly pads: Gamepads,
    private readonly focus: PadFocus,
    private readonly lobby: Lobby,
    private readonly lan: Lan,
    private readonly actions: PadMenuActions,
  ) {}

  /** Call every frame while the lobby is open. */
  update(): void {
    const leader = this.pads.seats.find((pad) => pad !== null);
    if (!leader) return;
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    const wasEditing = this.focus.isEditing;
    this.focus.update(dialog ?? this.overlay, leader);
    if (dialog || wasEditing) return;
    this.pads.seats.forEach((pad, seat) => {
      if (pad === leader) this.lead(pad, seat);
      else if (pad) this.follow(pad, seat);
    });
  }

  /** Shortcuts, next to what the highlight can reach. */
  private lead(pad: Pad, seat: number): void {
    const { lobby, lan, actions } = this;
    if (pad.wasPressed('x')) this.nextFighter(this.slotOf(seat) ?? 0, 1);
    if (pad.wasPressed('start')) {
      if (lan.guest) lan.toggleReady();
      else actions.start();
    }
    if (!lan.isInCharge) return;
    const step = Number(pad.wasPressed('rb')) - Number(pad.wasPressed('lb'));
    if (step !== 0) {
      const next = ARENA_KEYS.indexOf(lobby.arena) + step + ARENA_KEYS.length;
      lobby.update(() => (lobby.arena = ARENA_KEYS[next % ARENA_KEYS.length]));
    }
    if (pad.wasPressed('y')) {
      lobby.update(({ rules }) => {
        rules.target = TARGETS[(TARGETS.indexOf(rules.target) + 1) % TARGETS.length];
      });
    }
  }

  private follow(pad: Pad, seat: number): void {
    const slot = this.slotOf(seat);
    if (slot === null) {
      if (pad.wasPressed('a')) this.join(seat);
      return;
    }
    const turn = Number(pad.wasPressed('right')) - Number(pad.wasPressed('left'));
    if (turn !== 0) this.nextFighter(slot, turn > 0 ? 1 : -1);
    if (pad.wasPressed('b')) this.leave(slot);
    if (pad.wasPressed('start') && this.lan.isInCharge) this.actions.start();
  }

  private nextFighter(slot: number, direction: 1 | -1): void {
    this.lan.cycleFighter(slot, direction);
    this.actions.select(slot);
  }

  /** The slot that a controller belongs to, or null if its owner hasn't joined yet. */
  private slotOf(seat: number): number | null {
    switch (this.lobby.mode) {
      case 'LAN':
        return this.lan.mySlot;
      case 'SOLO':
        return seat === 0 ? 0 : null;
      case 'LOCAL':
        return this.lobby.localSlots.at(seat) ?? null;
    }
  }

  private join(seat: number): void {
    const { lobby } = this;
    if (lobby.mode === 'SOLO') this.actions.playTogether(seat + 1);
    else {
      while (lobby.localSlots.length <= seat && lobby.localSlots.length < MAX_PADS)
        lobby.addLocal();
    }
  }

  private leave(slot: number): void {
    const { lobby } = this;
    // The others keep their controllers, so only the last one can step out.
    const { localSlots } = lobby;
    if (lobby.mode === 'LOCAL' && localSlots.length > 2 && localSlots.at(-1) === slot) {
      lobby.removeLocal(slot);
    }
  }
}
