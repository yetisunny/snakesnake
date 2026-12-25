import { PLAYER_COLORS } from '../config/players';
import type { Slot } from '../lobby/lobby';
import type { Match } from '../sim/match';
import { byId } from './dom';

/** The result of a round, with the scores so far. */
export class RoundOver {
  private readonly overlay = byId('round-overlay');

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

    const score = (slot: number) => slots[slot].wins * 1000 + slots[slot].kos;
    const ranking = [...match.entrants].sort((a, b) => score(b.slot) - score(a.slot));
    byId('podium-body').replaceChildren(
      ...ranking.map(({ slot, name, fighter }, i) => {
        const row = document.createElement('tr');
        const { wins, kos } = slots[slot];
        for (const cell of [`#${i + 1}`, name, fighter.name, wins, kos]) {
          row.insertCell().textContent = String(cell);
        }
        row.cells[1].style.color = PLAYER_COLORS[slot].css;
        return row;
      }),
    );
    this.overlay.classList.remove('hidden');
  }

  hide(): void {
    this.overlay.classList.add('hidden');
  }
}
