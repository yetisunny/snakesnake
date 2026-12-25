import { PLAYER_COLORS } from '../config/players';
import type { Match } from '../sim/match';
import type { Tile } from '../render/stage';
import { byId } from './dom';

/** Pixels of one picture. */
export const CAM_SIZE = { width: 300, height: 198 } as const;
export const CAM_COLUMNS = 2;
const MAX_ROWS = 3;

interface Cam {
  slot: number;
  root: HTMLElement;
  context: CanvasRenderingContext2D | null;
}

/** Small screens in the corners that show what each rider sees, next to the view of the whole arena. */
export class ActionCams {
  private readonly box = byId('action-cams');
  private cams: Cam[] = [];
  /** All pictures together, before each goes to its own screen. */
  private readonly sheet: CanvasRenderingContext2D | null;
  /** Seconds until the next pictures. */
  private wait = 0;

  /** `onPick` runs when someone clicks on a screen. */
  constructor(private readonly onPick: (slot: number) => void) {
    const canvas = document.createElement('canvas');
    canvas.width = CAM_SIZE.width * CAM_COLUMNS;
    canvas.height = CAM_SIZE.height * MAX_ROWS;
    this.sheet = canvas.getContext('2d');
  }

  startRound({ entrants }: Match): void {
    this.cams = entrants.map(({ slot, name }) => {
      const root = document.createElement('button');
      root.type = 'button';
      root.className = 'action-cam';
      root.style.setProperty('--color', PLAYER_COLORS[slot].css);
      const canvas = document.createElement('canvas');
      canvas.width = CAM_SIZE.width;
      canvas.height = CAM_SIZE.height;
      const label = document.createElement('span');
      label.textContent = name;
      root.append(canvas, label);
      root.addEventListener('click', () => {
        this.onPick(slot);
      });
      return { slot, root, context: canvas.getContext('2d') };
    });
    this.box.replaceChildren(...this.cams.map(({ root }) => root));
    this.box.hidden = true;
  }

  /**
   * Call every frame. `hidden` is the rider in the big picture. `draw` paints what these riders see
   * into one sheet, and says where each picture is.
   */
  update(
    match: Match,
    dt: number,
    { visible, hidden, fps }: { visible: boolean; hidden: number | null; fps: number },
    draw: (slots: number[], sheet: CanvasRenderingContext2D) => Tile[],
  ): void {
    if (this.box.hidden === visible) this.box.hidden = !visible;
    if (!visible) return;
    const live = this.cams.filter(({ slot, root }) => {
      const alive = match.entrant(slot)?.alive ?? false;
      root.classList.toggle('ko', !alive);
      root.hidden = slot === hidden;
      return alive && slot !== hidden;
    });
    this.wait -= dt;
    const { sheet } = this;
    if (this.wait > 0 || live.length === 0 || !sheet) return;
    // Keeps the pace on average, but doesn't catch up after a slow frame.
    this.wait = Math.max(0, this.wait + 1 / fps);
    const tiles = draw(
      live.map(({ slot }) => slot),
      sheet,
    );
    live.forEach(({ context }, i) => {
      const { x, y, width, height } = tiles[i];
      context?.drawImage(sheet.canvas, x, y, width, height, 0, 0, CAM_SIZE.width, CAM_SIZE.height);
    });
  }

  hide(): void {
    this.box.hidden = true;
  }
}
