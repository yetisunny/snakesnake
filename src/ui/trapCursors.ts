import { HAZARDS, type HazardKind } from '../config/hazards';
import { PLAYER_COLORS } from '../config/players';
import { setText } from './dom';

interface Cursor {
  root: HTMLElement;
  name: HTMLElement;
  status: HTMLElement;
}

/** Crosshairs for people who aim with a controller. */
export class TrapCursors {
  private readonly cursors = new Map<number, Cursor>();

  /** `x` and `y` run from 0 to 1, from the top left of the window. */
  show(slot: number, x: number, y: number, kind: HazardKind | null, status: string): void {
    const cursor = this.cursors.get(slot) ?? this.create(slot);
    cursor.root.hidden = false;
    cursor.root.style.transform = `translate(${x * window.innerWidth}px, ${y * window.innerHeight}px)`;
    setText(cursor.name, `LB  ${kind ? HAZARDS[kind].name : '?'}  RB`);
    setText(cursor.status, status);
  }

  /** Hides the crosshairs of everyone who isn't in `slots`. */
  keepOnly(slots: readonly number[]): void {
    for (const [slot, { root }] of this.cursors) {
      if (!root.hidden && !slots.includes(slot)) root.hidden = true;
    }
  }

  private create(slot: number): Cursor {
    const root = document.createElement('div');
    root.className = 'trap-cursor';
    root.style.setProperty('--color', PLAYER_COLORS[slot].css);
    const [cross, label, name, status] = ['i', 'div', 'b', 'span'].map((tag) =>
      document.createElement(tag),
    );
    label.append(name, status);
    root.append(cross, label);
    document.body.append(root);
    const cursor = { root, name, status };
    this.cursors.set(slot, cursor);
    return cursor;
  }
}
