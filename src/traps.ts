import type { Vector3 } from 'three';
import { HAZARD_CHARGE_SECONDS, HAZARD_KINDS, HAZARDS, type HazardKind } from './config/hazards';
import type { Pad } from './input/gamepads';
import { watchPointer } from './input/taps';
import { aimAt } from './render/aim';
import type { HazardPreview } from './render/hazardViews';
import type { Viewport } from './render/stage';
import type { Planet } from './sim/arena';
import { clamp } from './sim/math';
import type { Match } from './sim/match';
import { TrapBar } from './ui/trapBar';
import { TrapCursors } from './ui/trapCursors';

/** How fast a controller moves its crosshair, in screens per second, and turns the arena. */
const CURSOR_SPEED = 0.75;
const TURN_SPEED = 260;
/** A second tap this close to the first one places the trap, in units on the ground. */
const CONFIRM_DISTANCE = 3.5;

/** What the traps need from the game. */
export interface TrapGame {
  readonly match: Match | null;
  /** The people at this device who are out and may set traps now. */
  readonly outSlots: readonly number[];
  /** Whether they share the screen with someone. */
  readonly isSplit: boolean;
  viewFor: (slot: number) => Viewport | undefined;
  padFor: (slot: number) => Pad | null;
  /** Shows the whole arena, to aim at. */
  showArena: () => void;
  turnArena: (dx: number, dy: number) => void;
}

interface Aim {
  planet: Planet;
  up: Vector3;
}

/** Lets people who are out change the ground, with a mouse, a finger, keys or a controller. */
export class Traps {
  /** What each person picked. Nobody starts with anything. */
  private readonly kinds = new Map<number, HazardKind>();
  private readonly bar = new TrapBar((kind) => {
    this.choose(kind);
  });
  private readonly cursors = new TrapCursors();
  /** Where each controller aims, within its own part of the screen. */
  private readonly aims = new Map<number, { x: number; y: number }>();
  private mouse: { x: number; y: number } | null = null;
  /** Chosen with a first tap. */
  private pinned: Aim | null = null;
  /** Slots that used a controller last, rather than the mouse. */
  private readonly byPad = new Set<number>();

  constructor(
    screen: HTMLElement,
    private readonly game: TrapGame,
  ) {
    watchPointer(screen, {
      onHover: (position) => {
        this.mouse = position;
        if (position && this.pointerSlot !== null) this.byPad.delete(this.pointerSlot);
      },
      onTap: this.tap,
    });
  }

  /** Forgets everything about the last round. */
  reset(): void {
    this.pinned = null;
    this.aims.clear();
    this.kinds.clear();
    this.byPad.clear();
  }

  /** A number key. */
  pressNumber(number: number): void {
    const kind = HAZARD_KINDS.at(number - 1);
    if (kind && number > 0 && this.pointerSlot !== null) this.choose(kind);
  }

  /** Every frame. Returns what to draw on the planets. */
  update(dt: number): HazardPreview[] {
    const { match, outSlots, isSplit } = this.game;
    if (!match) {
      this.bar.update(null);
      this.cursors.keepOnly([]);
      return [];
    }
    const previews: HazardPreview[] = [];
    const add = (slot: number, aim: Aim | null) => {
      if (!aim) return;
      const kind = this.kindOf(slot);
      if (!kind) return;
      const problem = match.hazardProblem(kind, aim.planet.index, aim.up);
      previews.push({ kind, planet: aim.planet.index, up: aim.up, allowed: problem === null });
    };

    const aiming: number[] = [];
    for (const slot of outSlots) {
      const pad = this.game.padFor(slot);
      if (!pad) continue;
      // Whoever has a controller starts with the crosshair, until they move the mouse.
      if (pad.busy || !this.aims.has(slot)) this.byPad.add(slot);
      if (!this.byPad.has(slot)) continue;
      aiming.push(slot);
      add(slot, this.aimWithPad(match, slot, pad, dt));
    }
    this.cursors.keepOnly(aiming);

    const { pointerSlot } = this;
    const pointing = pointerSlot !== null && !this.byPad.has(pointerSlot);
    const aim = pointing ? (this.pinned ?? this.aimWithMouse(match)) : null;
    if (pointing) add(pointerSlot, aim);

    // With a split screen, controllers have their crosshair, and the bar would be in the way.
    if (pointerSlot === null || (isSplit && !pointing)) this.bar.update(null);
    else {
      const kind = this.kindOf(pointerSlot);
      this.bar.update({
        kind,
        charge: match.charge(pointerSlot),
        hint: pointing || !kind ? this.hintFor(match, pointerSlot, aim) : HAZARDS[kind].hint,
      });
    }
    return previews;
  }

  /** The one who uses the mouse, the keys or the touchscreen: whoever has the fullest charge. */
  private get pointerSlot(): number | null {
    const { match, outSlots } = this.game;
    if (!match) return null;
    const withoutPad = outSlots.filter((slot) => !this.game.padFor(slot));
    const able = withoutPad.length > 0 ? withoutPad : outSlots;
    return [...able].sort((a, b) => match.charge(b) - match.charge(a)).at(0) ?? null;
  }

  private kindOf(slot: number): HazardKind | null {
    return this.kinds.get(slot) ?? null;
  }

  private choose(kind: HazardKind): void {
    // Everyone who shares the mouse also shares the choice.
    for (const slot of this.game.outSlots) {
      if (!this.byPad.has(slot) || !this.game.isSplit) this.kinds.set(slot, kind);
    }
    this.game.showArena();
  }

  private hintFor(match: Match, slot: number, aim: Aim | null): string {
    const kind = this.kindOf(slot);
    if (!kind) return 'Pick something to throw at the others';
    const problem = aim && match.hazardProblem(kind, aim.planet.index, aim.up);
    if (problem) return problem;
    if (this.pinned) return 'Tap again to place it';
    return `${HAZARDS[kind].hint} · ${this.mouse ? 'Click' : 'Tap'} the planet`;
  }

  private readonly tap = (x: number, y: number, byFinger: boolean): void => {
    const { match } = this.game;
    const slot = this.pointerSlot;
    if (!match || slot === null) return;
    this.byPad.delete(slot);
    if (!this.kindOf(slot)) {
      this.bar.refuse();
      return;
    }
    const aim = this.aimAtScreen(match, x, y);
    if (!byFinger) {
      this.pinned = null;
      if (aim) this.place(match, slot, aim);
      return;
    }
    // A finger can't hover, so the first tap shows the preview and the second one places it.
    this.mouse = null;
    const { pinned } = this;
    const again =
      aim &&
      pinned?.planet === aim.planet &&
      pinned.up.distanceTo(aim.up) * aim.planet.radius < CONFIRM_DISTANCE;
    if (!again) this.pinned = aim;
    else if (this.place(match, slot, pinned)) this.pinned = null;
  };

  private aimWithMouse(match: Match): Aim | null {
    return this.mouse && this.aimAtScreen(match, this.mouse.x, this.mouse.y);
  }

  private aimAtScreen(match: Match, x: number, y: number): Aim | null {
    const views = this.game.outSlots.flatMap((slot) => this.game.viewFor(slot) ?? []);
    return aimAt(match.arena, views, x, y);
  }

  private aimWithPad(match: Match, slot: number, pad: Pad, dt: number): Aim | null {
    const view = this.game.viewFor(slot);
    if (!view) return null;
    const cursor = this.aims.get(slot) ?? { x: 0.5, y: 0.5 };
    this.aims.set(slot, cursor);
    cursor.x = clamp(cursor.x + pad.stick.x * CURSOR_SPEED * dt, 0.03, 0.97);
    cursor.y = clamp(cursor.y + pad.stick.y * CURSOR_SPEED * dt, 0.03, 0.97);
    if (pad.look.x || pad.look.y) {
      this.game.turnArena(-pad.look.x * TURN_SPEED * dt, -pad.look.y * TURN_SPEED * dt);
    }
    const step = Number(pad.wasPressed('rb')) - Number(pad.wasPressed('lb'));
    if (step !== 0) {
      const current = this.kindOf(slot);
      // The first press picks the first or the last one.
      const from = current ? HAZARD_KINDS.indexOf(current) : step > 0 ? -1 : 0;
      const next = from + step + HAZARD_KINDS.length;
      this.kinds.set(slot, HAZARD_KINDS[next % HAZARD_KINDS.length]);
      this.game.showArena();
    }

    const [left, bottom, width, height] = view.area;
    const x = left + cursor.x * width;
    const y = 1 - (bottom + (1 - cursor.y) * height);
    const aim = aimAt(match.arena, [view], x, y);
    if (aim && pad.wasPressed('a')) this.place(match, slot, aim);

    const wait = Math.ceil((1 - match.charge(slot)) * HAZARD_CHARGE_SECONDS);
    const kind = this.kindOf(slot);
    const problem = aim && kind && match.hazardProblem(kind, aim.planet.index, aim.up);
    const ready = kind ? (problem ?? 'A to place') : 'Pick a power';
    this.cursors.show(slot, x, y, kind, wait > 0 ? `Ready in ${wait}` : ready);
    return aim;
  }

  private place(match: Match, slot: number, { planet, up }: Aim): boolean {
    const kind = this.kindOf(slot);
    if (
      !kind ||
      !match.canPlaceHazard(slot) ||
      match.hazardProblem(kind, planet.index, up) !== null
    ) {
      this.bar.refuse();
      return false;
    }
    match.placeHazard(slot, kind, planet.index, up);
    return true;
  }
}
