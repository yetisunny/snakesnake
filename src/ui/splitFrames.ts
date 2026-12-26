import type { Area } from '../render/splitScreen';

/** One part of a split screen, with whose it is if that isn't obvious. */
export interface SplitFrame {
  area: Area;
  owner: { name: string; color: string } | null;
}

/** The lines between the parts of a split screen, and the names in them. */
export class SplitFrames {
  private readonly box = document.createElement('div');
  private shown = '[]';

  constructor() {
    this.box.className = 'split-frames';
    document.body.append(this.box);
  }

  show(frames: readonly SplitFrame[]): void {
    const wanted = JSON.stringify(frames);
    if (wanted === this.shown) return;
    this.shown = wanted;
    this.box.replaceChildren(...frames.map(createFrame));
  }
}

function createFrame({ area, owner }: SplitFrame): HTMLElement {
  const [x, y, width, height] = area.map((share) => `${share * 100}%`);
  const frame = document.createElement('div');
  frame.style.cssText = `left:${x};bottom:${y};width:${width};height:${height}`;
  if (owner) {
    const name = document.createElement('b');
    name.textContent = owner.name;
    name.style.color = owner.color;
    frame.append(name);
  }
  return frame;
}
