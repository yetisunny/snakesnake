import { AWARDS } from '../config/awards';
import { PLAYER_COLORS } from '../config/players';
import { inviteUrl } from '../lobby/lan';
import type { Slot } from '../lobby/lobby';
import { champion, POINTS, standings, type Standing } from '../lobby/scores';
import type { Match } from '../sim/match';
import { byId, find, setText } from './dom';
import { drawQr } from './qr';
import { StandingsReveal, type StandingRow } from './standingsReveal';

const CONFETTI = { HIGH: 44, LOW: 14 };

/** The result of a round, with the leaderboard so far. */
export class RoundOver {
  readonly overlay = byId('round-overlay');
  private readonly confetti = byId('confetti');
  private readonly table = byId('podium-body');
  private invited: string | null = null;
  private readonly reveal = new StandingsReveal(this.table);

  constructor() {
    byId('score-rules').textContent =
      `Outlive a rival +${POINTS.outlive} · KO +${POINTS.ko} · Win the round +${POINTS.win}`;
  }

  get isOpen(): boolean {
    return !this.overlay.classList.contains('hidden');
  }

  show(match: Match, slots: readonly Slot[], text: string): void {
    const winner = match.survivors.at(0);
    const title = byId('round-title');
    byId('round-badge').textContent = winner ? 'LAST ONE STANDING' : 'DRAW';
    title.textContent = winner
      ? `${winner.name} (${winner.fighter.name}) WINS!`
      : 'MUTUAL DESTRUCTION!';
    title.style.color = winner ? PLAYER_COLORS[winner.slot].css : '';
    byId('round-msg').textContent = text;

    const { round, rules } = match.setup;
    const goal = rules.target ? ` · first to ${rules.target}` : '';
    byId('standings-title').textContent = `Leaderboard after round ${round}${goal}`;
    const playing = match.entrants.map(({ slot }) => slot);
    const best = champion(slots, playing, rules.target);
    setText(byId('next-label'), best === null ? 'NEXT ROUND' : 'REMATCH');
    this.showPodium(match, best === null ? [] : standings(slots, playing).slice(0, 3));
    if (best !== null) {
      byId('round-badge').textContent = 'MATCH WINNER';
      title.textContent = `${match.entrant(best)?.name ?? ''} WINS THE MATCH!`;
      title.style.color = PLAYER_COLORS[best].css;
    }
    const rows: StandingRow[] = [];
    this.table.replaceChildren(
      ...standings(slots, playing).map(({ slot, rank, climbed }) => {
        const row = document.createElement('tr');
        const { wins, kos, points, roundPoints } = slots[slot];
        row.classList.toggle('leader', rank === 1);
        const place = document.createElement('span');
        place.textContent = String(rank);
        row.insertCell().append(place, movement(round > 1 ? climbed : 0));
        const entrant = match.entrant(slot);
        const player = row.insertCell();
        const fighter = document.createElement('small');
        fighter.textContent = entrant?.fighter.name ?? '';
        player.append(entrant?.name ?? '', fighter);
        player.style.color = PLAYER_COLORS[slot].css;
        for (const cell of [wins, kos, `+${roundPoints}`]) {
          row.insertCell().textContent = String(cell);
        }
        const total = row.insertCell();
        total.textContent = String(points);
        rows.push({
          element: row,
          rank: place,
          points: total,
          ranks: [rank + climbed, rank],
          totals: [points - roundPoints, points],
        });
        return row;
      }),
    );
    byId('awards').replaceChildren(...createAwards(match));
    this.confetti.replaceChildren(...(best === null ? [] : createConfetti()));
    find(this.overlay, '.round-card').classList.toggle('match-won', best !== null);
    this.overlay.classList.remove('hidden');
    this.reveal.play(rows);
  }

  /** `waitingFor` is whoever goes on to the next round, or null if that can be done here. */
  setWaiting(waitingFor: string | null): void {
    byId('btn-next').hidden = waitingFor !== null;
    byId('round-wait').hidden = waitingFor === null;
    setText(byId('round-wait'), `Waiting for ${waitingFor ?? ''} to go on…`);
  }

  /** Lets more people join between rounds. `code` is null when there is no room for them. */
  setInvite(code: string | null): void {
    byId('round-join').hidden = code === null;
    if (code === null || code === this.invited) return;
    this.invited = code;
    setText(byId('round-join-code'), code);
    drawQr(byId('round-join-qr', HTMLCanvasElement), inviteUrl(code));
  }

  private showPodium(match: Match, best: readonly Standing[]): void {
    const podium = byId('podium');
    podium.hidden = best.length === 0;
    podium.replaceChildren(
      ...best.map(({ slot, rank }) => {
        const step = document.createElement('div');
        step.className = `podium-step place-${rank}`;
        step.style.setProperty('--step-color', PLAYER_COLORS[slot].css);
        const name = document.createElement('span');
        name.textContent = match.entrant(slot)?.name ?? '';
        const place = document.createElement('b');
        place.textContent = String(rank);
        step.append(name, place);
        return step;
      }),
    );
  }

  hide(): void {
    this.overlay.classList.add('hidden');
    this.confetti.replaceChildren();
    this.reveal.stop();
  }
}

function createAwards(match: Match): HTMLElement[] {
  return match.awards.map(({ kind, slot, value }, i) => {
    const { title, detail } = AWARDS[kind];
    const card = document.createElement('div');
    card.className = 'award';
    card.style.setProperty('--index', String(i));
    card.style.setProperty('--color', PLAYER_COLORS[slot].css);
    const parts = { b: title, span: match.entrant(slot)?.name ?? '', small: detail(value) };
    for (const [tag, text] of Object.entries(parts)) {
      const line = document.createElement(tag);
      line.textContent = text;
      card.append(line);
    }
    return card;
  });
}

function createConfetti(): HTMLElement[] {
  const count = document.body.dataset.graphics === 'LOW' ? CONFETTI.LOW : CONFETTI.HIGH;
  return Array.from({ length: count }, (_, i) => {
    const piece = document.createElement('i');
    piece.style.setProperty('--x', String(Math.random()));
    piece.style.setProperty('--y', String(Math.random()));
    piece.style.setProperty('--color', PLAYER_COLORS[i % PLAYER_COLORS.length].css);
    return piece;
  });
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
