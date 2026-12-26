import { AWARD_KINDS, AWARDS, MAX_AWARDS, type AwardKind } from '../config/awards';
import type { Entrant } from './entrant';
import { shuffled } from './math';

/** A prize for one rider, in a form that can be sent to guests. */
export interface Award {
  kind: AwardKind;
  slot: number;
  /** What they scored, as a whole number. */
  value: number;
}

const FULL_TURN = Math.PI * 2;

/** Counts what everyone does during a round, to hand out silly prizes at the end. */
export class RoundStats {
  private readonly scores = new Map<AwardKind, Map<number, number>>();
  private readonly hadFuel = new Set<number>();

  add(kind: AwardKind, slot: number, amount = 1): void {
    const scores = this.scores.get(kind) ?? new Map<number, number>();
    this.scores.set(kind, scores);
    scores.set(slot, (scores.get(slot) ?? 0) + amount);
  }

  /** Every tick, for everyone who is alive. */
  watch({ slot, state, fighter }: Entrant, dt: number): void {
    if (!state.grounded) this.add('AIR', slot, dt);
    this.add('DIZZY', slot, (Math.abs(state.steer) * fighter.turnSpeed * dt) / FULL_TURN);
    if (state.fuel > 0) this.hadFuel.add(slot);
    else if (this.hadFuel.delete(slot)) this.add('EMPTY', slot);
  }

  crashed(slot: number, seconds: number): void {
    if (!this.scores.has('FIRST')) this.add('FIRST', slot, seconds);
  }

  /** The best of each kind, as different as possible, and for as many different riders. */
  awards(): Award[] {
    const earned = shuffled(AWARD_KINDS).flatMap((kind): Award[] => {
      const ranking = [...(this.scores.get(kind) ?? [])].sort((a, b) => b[1] - a[1]);
      if (ranking.length === 0) return [];
      const [best] = ranking;
      const value = Math.floor(best[1]);
      // Nobody is special if two did the same.
      if (ranking.slice(1).some(([, score]) => Math.floor(score) === value)) return [];
      return value >= AWARDS[kind].least ? [{ kind, slot: best[0], value }] : [];
    });
    const first = earned.filter(({ slot }, i) => earned.findIndex((a) => a.slot === slot) === i);
    const others = earned.filter((award) => !first.includes(award));
    return [...first, ...others].slice(0, MAX_AWARDS);
  }
}
