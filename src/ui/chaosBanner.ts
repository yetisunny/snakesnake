import { CHAOS } from '../config/ghosts';
import type { ChaosSetup } from '../sim/chaos';
import type { Match } from '../sim/match';
import { byId, cssColor, find, fromTemplate, setText } from './dom';
import { pop } from './motion';

/** Announces to everyone what a ghost is doing to them, and shows how long it takes. */
export class ChaosBanner {
  private readonly box = byId('chaos-banner');
  private readonly signs = new Map<number, HTMLElement>();

  /** `onCount` runs for every second that is counted down. */
  constructor(private readonly onCount: () => void) {}

  /** Every frame, also without a match. */
  update(match: Match | null): void {
    for (const [id, sign] of this.signs) {
      if (match?.chaos.has(id)) continue;
      sign.remove();
      this.signs.delete(id);
    }
    if (!match) return;
    for (const chaos of match.chaos.values()) {
      const sign = this.signs.get(chaos.id) ?? this.create(chaos, match);
      const { from, until } = chaos;
      const working = match.clock >= from;
      sign.classList.toggle('working', working);
      const left = working ? (until - match.clock) / (until - from) : 1;
      const count = find(sign, '.chaos-count');
      const seconds = working ? '' : String(Math.ceil(from - match.clock));
      if (count.textContent !== seconds) {
        setText(count, seconds);
        if (!working) {
          pop(count);
          this.onCount();
        }
      }
      find(sign, 'i').style.scale = `${Math.max(0, left)} 1`;
    }
  }

  private create({ id, kind, slot }: ChaosSetup, match: Match): HTMLElement {
    const { name, hint, color } = CHAOS[kind];
    const sign = fromTemplate('chaos-template');
    sign.style.setProperty('--chaos', cssColor(color));
    setText(find(sign, '.chaos-by'), `${match.entrant(slot)?.name ?? 'A ghost'} sends`);
    setText(find(sign, 'b'), name);
    setText(find(sign, 'small'), hint);
    this.signs.set(id, sign);
    this.box.append(sign);
    return sign;
  }
}
