import { PLAYER_COLORS } from '../config/players';
import type { Slot } from '../lobby/lobby';
import { POINTS, standings } from '../lobby/scores';
import type { Match } from '../sim/match';
import { byId } from './dom';

/** The result of a round, with the leaderboard so far. */
export class RoundOver {
  private readonly overlay = byId('round-overlay');

  constructor() {
    byId('score-rules').textContent =
      `Outlive a rival +${POINTS.outlive} · KO +${POINTS.ko} · Win the round +${POINTS.win}`;
  }

  show(match: Match, slots: readonly Slot[], text: string, canContinue: boolean): void {
    const winner = match.survivors.at(0);
    const title = byId('round-title');
    byId('round-badge').textContent = winner ? 'LAST ONE STANDING' : 'DRAW';
    title.textContent = winner
      ? `${winner.name} (${winner.fighter.name}) WINS!`
      : 'MUTUAL DESTRUCTION!';
    title.style.color = winner ? PLAYER_COLORS[winner.slot].css : '';
    byId('round-msg').textContent = text;
    byId('btn-next').hidden = !canContinue;

    const { round } = match.setup;
    byId('standings-title').textContent = `Leaderboard after round ${round}`;
    const playing = match.entrants.map(({ slot }) => slot);
    byId('podium-body').replaceChildren(
      ...standings(slots, playing).map(({ slot, rank, climbed }) => {
        const row = document.createElement('tr');
        const { wins, kos, points, roundPoints } = slots[slot];
        row.classList.toggle('leader', rank === 1);
        row.insertCell().append(String(rank), movement(round > 1 ? climbed : 0));
        const entrant = match.entrant(slot);
        const player = row.insertCell();
        const fighter = document.createElement('small');
        fighter.textContent = entrant?.fighter.name ?? '';
        player.append(entrant?.name ?? '', fighter);
        player.style.color = PLAYER_COLORS[slot].css;
        for (const cell of [wins, kos, `+${roundPoints}`, points]) {
          row.insertCell().textContent = String(cell);
        }
        return row;
      }),
    );
    this.overlay.classList.remove('hidden');
  }

  hide(): void {
    this.overlay.classList.add('hidden');
  }
}

function movement(climbed: number): HTMLElement {
  const mark = document.createElement('span');
  if (climbed === 0) return mark;
  const up = climbed > 0;
  mark.className = up ? 'rank-up' : 'rank-down';
  mark.textContent = `${up ? '▲' : '▼'}${Math.abs(climbed)}`;
  mark.ariaLabel = `${up ? 'up' : 'down'} ${Math.abs(climbed)}`;
  return mark;
}
