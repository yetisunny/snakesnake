import { CHAOS, GHOST_CHARGE_SECONDS } from '../config/ghosts';
import type { Viewport } from '../render/stage';
import type { Entrant } from '../sim/entrant';
import { cssColor, find, fromTemplate, setText } from './dom';

/** Someone at this device who is out, or a ghost. */
export interface GhostCard {
  entrant: Entrant;
  /** The part of the screen that belongs to this person. */
  area: Viewport['area'];
  /** What to press for the ghost and for the power, or null if they have to tap. */
  keys: { ghost: string; power: string } | null;
  /** Whether this person chooses on their phone, and only sees the card here. */
  elsewhere: boolean;
  /** From 0 to 1, at which they may choose. */
  charge: number;
  /** Whether catching someone brings a ghost back to life. */
  canReturn: boolean;
}

export interface GhostCardActions {
  becomeGhost: () => void;
  usePower: () => void;
}

/** Lets everyone at this device who is out choose what to do, and says what a ghost is for. */
export class GhostCards {
  private readonly cards = new Map<number, HTMLElement>();

  /** The actions run when someone clicks or taps instead of using a key. */
  constructor(private readonly actions: GhostCardActions) {}

  /** Every frame, with everyone who needs a card. */
  update(ghosts: readonly GhostCard[]): void {
    for (const [slot, card] of this.cards) {
      if (ghosts.some(({ entrant }) => entrant.slot === slot)) continue;
      card.remove();
      this.cards.delete(slot);
    }
    for (const ghost of ghosts) this.show(ghost);
  }

  private show(ghost: GhostCard): void {
    const { entrant, area, charge, keys, elsewhere } = ghost;
    const { slot, spent, power } = entrant;
    const card = this.cards.get(slot) ?? this.create(slot, area);
    setText(find(card, '.ghost-goal'), goalOf(ghost));
    find(card, '.ghost-charge').hidden = spent || power !== null;
    find(card, '.ghost-charge i').style.scale = `${charge} 1`;

    const choice = find(card, '.ghost-choice');
    const hidden = power === null || elsewhere;
    if (choice.hidden !== hidden) choice.hidden = hidden;
    if (hidden) return;
    const { name, hint, color } = CHAOS[power];
    const button = find(card, '.ghost-power');
    setText(find(button, 'b'), name);
    setText(find(button, 'small'), hint);
    button.style.setProperty('--chaos', cssColor(color));
    setText(find(button, '.kbd'), keys?.power ?? 'TAP');
    setText(find(card, '.ghost-rise .kbd'), keys?.ghost ?? 'TAP');
  }

  private create(slot: number, [x, y, width, height]: Viewport['area']): HTMLElement {
    const card = fromTemplate('ghost-template');
    card.style.cssText = `left:${x * 100}%;bottom:${y * 100}%;width:${width * 100}%;height:${height * 100}%`;
    find(card, '.ghost-rise').addEventListener('click', this.actions.becomeGhost);
    find(card, '.ghost-power').addEventListener('click', this.actions.usePower);
    this.cards.set(slot, card);
    document.body.append(card);
    return card;
  }
}

function goalOf({ entrant, charge, canReturn, elsewhere }: GhostCard): string {
  const { ghost, spent, power, state } = entrant;
  if (ghost && state.snag > 0) return 'Stuck! Jump over trails instead';
  if (ghost) return canReturn ? 'Cut someone off to come back to life!' : 'Haunt them!';
  if (spent) return 'Out until the next round';
  if (power) return elsewhere ? 'Choose on your phone!' : 'Choose one!';
  return `Your spirit wakes up in ${Math.max(1, Math.ceil((1 - charge) * GHOST_CHARGE_SECONDS))}`;
}
