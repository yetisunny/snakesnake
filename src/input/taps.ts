const MAX_MOVE = 10;
const MAX_MS = 450;

export interface PointerActions {
  /** A short tap or click, not a drag. */
  onTap: (x: number, y: number, byFinger: boolean) => void;
  /** A mouse moved, or left the screen. */
  onHover: (position: { x: number; y: number } | null) => void;
}

/** Positions run from 0 to 1, from the top left of the window. */
export function watchPointer(screen: HTMLElement, { onTap, onHover }: PointerActions): void {
  let start: { id: number; x: number; y: number; at: number } | null = null;
  const place = ({ clientX, clientY }: PointerEvent) => ({
    x: clientX / window.innerWidth,
    y: clientY / window.innerHeight,
  });
  screen.addEventListener('pointerdown', (event) => {
    const { pointerId, clientX, clientY, timeStamp, isPrimary } = event;
    // A second finger means zooming.
    start = isPrimary ? { id: pointerId, x: clientX, y: clientY, at: timeStamp } : null;
  });
  screen.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse') onHover(place(event));
  });
  screen.addEventListener('pointerleave', () => {
    onHover(null);
  });
  screen.addEventListener('pointerup', (event) => {
    if (start?.id !== event.pointerId) return;
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    const quick = event.timeStamp - start.at < MAX_MS;
    start = null;
    const { x, y } = place(event);
    if (quick && moved < MAX_MOVE) onTap(x, y, event.pointerType !== 'mouse');
  });
}
