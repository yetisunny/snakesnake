import { describe, expect, it } from 'vitest';
import { Lobby } from '../src/lobby/lobby';
import { champion, hats, scoreEvent, standings, startRoundScores } from '../src/lobby/scores';
import type { MatchEvent } from '../src/sim/match';

const crash = (slot: number, by: number | null = null): MatchEvent => ({
  kind: 'crash',
  slot,
  by,
  text: '',
  act: 0,
});
const finish = (winner: number | null): MatchEvent => ({
  kind: 'finish',
  winner,
  text: '',
  awards: [],
});

describe('scores', () => {
  it('crowns the leaders and gives the last one a cone, but only once they differ', () => {
    const { slots } = new Lobby();
    expect(hats(slots, [0, 1, 2]).size).toBe(0);
    Object.assign(slots[0], { points: 6 });
    Object.assign(slots[1], { points: 6 });
    Object.assign(slots[2], { points: 1 });
    expect([...hats(slots, [0, 1, 2])].sort()).toEqual([
      [0, 'CROWN'],
      [1, 'CROWN'],
      [2, 'CONE'],
    ]);
    // Two share the last place.
    Object.assign(slots[3], { points: 1 });
    expect([...hats(slots, [0, 2, 3])]).toEqual([[0, 'CROWN']]);
  });

  it('rewards outliving rivals, KOs and the win', () => {
    const { slots } = new Lobby();
    scoreEvent(slots, crash(2, 1), [0, 1]);
    scoreEvent(slots, crash(1), [0]);
    scoreEvent(slots, finish(0), [0]);
    expect(slots.slice(0, 3).map((s) => s.points)).toEqual([5, 3, 0]);
    expect(slots[0]).toMatchObject({ wins: 1, kos: 0 });
    expect(slots[1]).toMatchObject({ wins: 0, kos: 1 });
  });

  it('gives nobody the win in a draw, and still counts a KO by a dead rider', () => {
    const { slots } = new Lobby();
    scoreEvent(slots, crash(0, 1), []);
    scoreEvent(slots, crash(1), []);
    scoreEvent(slots, finish(null), []);
    expect(slots.slice(0, 2).map((s) => s.points)).toEqual([0, 2]);
  });

  it('keeps totals but restarts the round points, and clears both for a new match', () => {
    const lobby = new Lobby();
    scoreEvent(lobby.slots, finish(0), [0]);
    startRoundScores(lobby.slots);
    expect(lobby.slots[0]).toMatchObject({ points: 3, roundPoints: 0 });
    lobby.resetScores();
    expect(lobby.slots[0]).toMatchObject({ points: 0, roundPoints: 0, wins: 0 });
  });

  it('ranks by points, shares ranks and shows who climbed', () => {
    const { slots } = new Lobby();
    Object.assign(slots[0], { points: 6, roundPoints: 0 });
    Object.assign(slots[1], { points: 8, roundPoints: 5, wins: 1 });
    Object.assign(slots[2], { points: 6, roundPoints: 2, wins: 1 });
    expect(standings(slots, [0, 1, 2])).toEqual([
      { slot: 1, rank: 1, climbed: 2 },
      { slot: 2, rank: 2, climbed: 0 },
      { slot: 0, rank: 2, climbed: -1 },
    ]);
  });

  it('names a match winner at the target, but not in a tie or an endless match', () => {
    const { slots } = new Lobby();
    slots[0].points = 24;
    expect(champion(slots, [0, 1], 25)).toBeNull();
    slots[0].points = 26;
    expect(champion(slots, [0, 1], 25)).toBe(0);
    expect(champion(slots, [0, 1], 0)).toBeNull();
    slots[1].points = 26;
    expect(champion(slots, [0, 1], 25)).toBeNull();
  });
});
