const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** Whether this person asked their device for less movement. */
export function wantsCalm(): boolean {
  return calm.matches;
}

/** Makes an element that stays on the page jump out once more. New elements use motion.css. */
export function pop(element: HTMLElement): void {
  if (calm.matches) return;
  element.animate(
    [
      { scale: 0.5, rotate: '-7deg' },
      { scale: 1.18, rotate: '4deg', offset: 0.45 },
      { scale: 0.95, rotate: '-1deg', offset: 0.75 },
      { scale: 1, rotate: '0deg' },
    ],
    { duration: 380, easing: 'ease-out' },
  );
}
