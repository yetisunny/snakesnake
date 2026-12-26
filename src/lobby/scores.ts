import type { MatchEvent } from '../sim/match';
import type { Hat } from '../sim/rules';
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

/** Crowns for whoever leads and a traffic cone for whoever is last, once there is a difference. */
export function hats(slots: readonly Slot[], playing: readonly number[]): Map<number, Hat> {
  const points = playing.map((slot) => slots[slot].points);
  const [most, least] = [Math.max(...points), Math.min(...points)];
  const given = new Map<number, Hat>();
  if (most === least) return given;
  const last = playing.filter((slot) => slots[slot].points === least);
  if (last.length === 1) given.set(last[0], 'CONE');
  for (const slot of playing) if (slots[slot].points === most) given.set(slot, 'CROWN');
  return given;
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
