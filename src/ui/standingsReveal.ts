import { clamp } from '../sim/math';

const HOLD_SECONDS = 0.6;
const COUNT_SECONDS = 0.9;
const MOVE_SECONDS = 0.6;
const REVEAL_SECONDS = HOLD_SECONDS + COUNT_SECONDS + MOVE_SECONDS;

/** One line of the leaderboard, which already stands in its final place. */
export interface StandingRow {
  element: HTMLElement;
  rank: HTMLElement;
  points: HTMLElement;
  ranks: readonly [before: number, after: number];
  totals: readonly [before: number, after: number];
}

/** Shows the old leaderboard first, counts up the points, then lets players overtake each other. */
export class StandingsReveal {
  private frame = 0;
  private animations: Animation[] = [];

  constructor(private readonly body: HTMLElement) {}

  play(rows: readonly StandingRow[]): void {
    this.stop();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tops = rows.map(({ element }) => element.offsetTop);
    const old = [...rows].sort((a, b) => a.ranks[0] - b.ranks[0]);
    this.animations = rows.map(({ element }, i) => {
      const from = `0 ${tops[old.indexOf(rows[i])] - tops[i]}px`;
      return element.animate(
        [
          { translate: from },
          {
            translate: from,
            offset: 1 - MOVE_SECONDS / REVEAL_SECONDS,
            easing: 'cubic-bezier(0.5, -0.3, 0.3, 1.3)',
          },
          { translate: '0 0' },
        ],
        REVEAL_SECONDS * 1000,
      );
    });

    this.body.classList.add('revealing');
    const start = performance.now();
    const step = (now: number) => {
      const seconds = (now - start) / 1000;
      const counted = clamp((seconds - HOLD_SECONDS) / COUNT_SECONDS, 0, 1);
      const moved = seconds >= REVEAL_SECONDS - MOVE_SECONDS / 2;
      for (const { rank, points, ranks, totals } of rows) {
        points.textContent = String(Math.round(totals[0] + (totals[1] - totals[0]) * counted));
        rank.textContent = String(ranks[moved ? 1 : 0]);
      }
      if (seconds < REVEAL_SECONDS) this.frame = requestAnimationFrame(step);
      else this.body.classList.remove('revealing');
    };
    step(start);
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    for (const animation of this.animations) animation.cancel();
    this.animations = [];
    this.body.classList.remove('revealing');
  }
}
