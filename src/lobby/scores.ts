import type { MatchEvent } from '../sim/match';
import type { Slot } from './lobby';

/** Points for outliving a rival, for a rival crashing into your trail, and for winning a round. */
export const POINTS = { outlive: 1, ko: 2, win: 3 } as const;

export interface Standing {
  slot: number;
  /** Players with equal points share a rank. */
  rank: number;
  /** Places gained since the previous round; negative when places were lost. */
  climbed: number;
}

export function startRoundScores(slots: readonly Slot[]): void {
  for (const slot of slots) slot.roundPoints = 0;
}

/** Books a match event. `alive` lists the slots still riding after it. */
export function scoreEvent(
  slots: readonly Slot[],
  event: MatchEvent,
  alive: readonly number[],
): void {
  const award = (slot: number, points: number) => {
    slots[slot].points += points;
    slots[slot].roundPoints += points;
  };
  if (event.kind === 'crash') {
    for (const slot of alive) award(slot, POINTS.outlive);
    if (event.by !== null) {
      slots[event.by].kos++;
      award(event.by, POINTS.ko);
    }
  } else if (event.kind === 'finish' && event.winner !== null) {
    slots[event.winner].wins++;
    award(event.winner, POINTS.win);
  }
}

/** The leaderboard, best first. Wins and then KOs decide the order of players who share a rank. */
export function standings(slots: readonly Slot[], playing: readonly number[]): Standing[] {
  const now = (slot: number) => slots[slot].points;
  const before = (slot: number) => slots[slot].points - slots[slot].roundPoints;
  const rankBy = (points: (slot: number) => number, slot: number) =>
    1 + playing.filter((other) => points(other) > points(slot)).length;
  return [...playing]
    .sort((a, b) => now(b) - now(a) || slots[b].wins - slots[a].wins || slots[b].kos - slots[a].kos)
    .map((slot) => {
      const rank = rankBy(now, slot);
      return { slot, rank, climbed: rankBy(before, slot) - rank };
    });
}

/** The slot that has won the match, or null to play on. A tie for first place needs another round. */
export function champion(
  slots: readonly Slot[],
  playing: readonly number[],
  target: number,
): number | null {
  if (target === 0) return null;
  const leaders = standings(slots, playing).filter(({ rank }) => rank === 1);
  if (leaders.length !== 1) return null;
  const [{ slot }] = leaders;
  return slots[slot].points >= target ? slot : null;
}
