import { ARENAS, type ArenaKey } from '../config/arenas';
import { MAX_PADS, type Gamepads, type Pad } from '../input/gamepads';
import type { Lan } from '../lobby/lan';
import type { Lobby } from '../lobby/lobby';
import { TARGETS } from '../sim/rules';

const ARENA_KEYS = Object.keys(ARENAS) as ArenaKey[];

export interface PadMenuActions {
  /** Goes to split screen on this device with this many people. */
  playTogether: (people: number) => void;
  start: () => void;
  /** Shows a slot's fighter large. */
  select: (slot: number) => void;
}

/** Works the lobby with controllers. Everyone picks a fighter; the first one also picks the rest. */
export class PadMenu {
  constructor(
    private readonly pads: Gamepads,
    private readonly lobby: Lobby,
    private readonly lan: Lan,
    private readonly actions: PadMenuActions,
  ) {}

  /** Call every frame while the lobby is open. */
  update(): void {
    this.pads.seats.forEach((pad, seat) => {
      if (pad) this.read(pad, seat);
    });
  }

  private read(pad: Pad, seat: number): void {
    const { lobby, lan, actions } = this;
    const slot = this.slotOf(seat);
    if (slot === null) {
      if (pad.wasPressed('a')) this.join(seat);
      return;
    }
    const turn = Number(pad.wasPressed('right')) - Number(pad.wasPressed('left'));
    if (turn !== 0) {
      lan.cycleFighter(slot, turn > 0 ? 1 : -1);
      actions.select(slot);
    }
    if (pad.wasPressed('b')) this.leave(slot);
    if (lan.guest && (pad.wasPressed('a') || pad.wasPressed('start'))) lan.toggleReady();
    if (!lan.isInCharge) return;
    if (pad.wasPressed('start')) actions.start();
    if (seat > 0) return;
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
