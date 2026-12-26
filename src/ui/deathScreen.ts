import { PLAYER_COLORS } from '../config/players';
import type { Viewport } from '../render/stage';

/** Must match --death-time in motion.css. */
const DEATH_MS = 1_700;

const CROWD = 10;

interface DeathStyle {
  name: string;
  words: readonly string[];
  /** Class names of the pieces that move around the word, and how many of each. */
  pieces: Readonly<Record<string, number>>;
}

/** The text with a crash, which lasts for `seconds`. The word comes after `delay` seconds. */
export interface Caption {
  word: string;
  delay: number;
  cause: string;
  seconds: number;
}

/** death.css says how each of these moves. */
const STYLES: readonly DeathStyle[] = [
  { name: 'splat', words: ['SPLAT!', 'SPLOOSH!'], pieces: { blob: 14 } },
  { name: 'smash', words: ['SMASH!', 'CRUNCH!'], pieces: { crack: 9, shard: 16 } },
  { name: 'signal', words: ['SIGNAL LOST', 'NO RIDER'], pieces: { shutter: 2, beam: 1 } },
  { name: 'space', words: ['BYE BYE!', 'LOST IN SPACE'], pieces: { streak: 18 } },
  { name: 'bonk', words: ['BONK!', 'OOPS!'], pieces: { bang: 1, star: 6 } },
  { name: 'pixel', words: ['GAME OVER', 'INSERT COIN'], pieces: { pixel: 40 } },
  { name: 'slime', words: ['SLIMED!', 'EWWW!'], pieces: { drip: 12 } },
  { name: 'curtain', words: ['THE END', "SHOW'S OVER"], pieces: { curtain: 2 } },
  { name: 'bubbles', words: ['BLUB BLUB', 'GLUG!'], pieces: { bubble: 18 } },
  { name: 'fire', words: ['TOASTED!', 'EXTRA CRISPY'], pieces: { flame: 16 } },
  { name: 'slip', words: ['WHOOPS!', 'SLIPPED!'], pieces: { skid: 5 } },
  { name: 'glitch', words: ['ERR0R!', 'UNPLUGGED'], pieces: { glitch: 14 } },
  { name: 'party', words: ['NICE TRY!', 'HOORAY?'], pieces: { popper: 30 } },
  { name: 'ghost', words: ['BOO!', 'R.I.P.'], pieces: { ghost: 3 } },
  { name: 'stamp', words: ['DENIED!', 'EXPIRED!'], pieces: { stamp: 1, ink: 11 } },
  { name: 'freeze', words: ['FROZEN!', 'BRRRR!'], pieces: { icicle: 14, flake: 8 } },
  { name: 'zap', words: ['ZAPPED!', 'BZZZT!'], pieces: { bolt: 5 } },
  { name: 'squash', words: ['SQUASHED!', 'PANCAKE!'], pieces: { slab: 1, dust: 10 } },
  { name: 'lights', words: ['LIGHTS OUT!', 'WHO IS THERE?'], pieces: { dark: 1, eyes: 7 } },
  { name: 'feathers', words: ['CHICKEN!', 'BAWK BAWK!'], pieces: { feather: 20 } },
  { name: 'hole', words: ['SLURP!', 'SWALLOWED!'], pieces: { swirl: 6 } },
  { name: 'web', words: ['CAUGHT!', 'DINNER TIME'], pieces: { thread: 8, loop: 4, spider: 1 } },
  { name: 'rain', words: ['BOO HOO!', 'SO SAD...'], pieces: { cloud: 3, drop: 26 } },
  { name: 'bricks', words: ['WALL: 1 YOU: 0', 'DEAD END!'], pieces: { brick: 24 } },
  { name: 'balloons', words: ['POP!', 'UP AND AWAY'], pieces: { balloon: 9 } },
  { name: 'bullseye', words: ['BULLSEYE!', 'DIRECT HIT!'], pieces: { target: 1, arrow: 3 } },
  { name: 'loading', words: ['BUFFERING...', 'TRY AGAIN?'], pieces: { dot: 8 } },
  { name: 'flush', words: ['FLUSHED!', 'DOWN IT GOES'], pieces: { water: 9 } },
  { name: 'jelly', words: ['WOBBLE!', 'BOIOIOING!'], pieces: { jelly: 1 } },
  { name: 'disco', words: ['DANCED OUT', 'LAST DANCE'], pieces: { spotlight: 6, disco: 1 } },
];

/** A short, silly animation over the part of the screen of whoever just crashed. */
export class DeathScreen {
  private readonly playing = new Map<
    HTMLElement,
    { slot: number; timer: ReturnType<typeof setTimeout> }
  >();
  private upcoming: DeathStyle[] = [];

  /** `onEnd` runs when the last animation is over, but not after `clear`. */
  constructor(private readonly onEnd: () => void) {}

  get active(): boolean {
    return this.playing.size > 0;
  }

  covers(slot: number): boolean {
    return [...this.playing.values()].some((one) => one.slot === slot);
  }

  play(slot: number, area: Viewport['area'], cause: string): void {
    const style = this.nextStyle();
    const panel = createPanel(slot, area, style.name);
    for (const [kind, count] of Object.entries(style.pieces)) {
      for (let i = 0; i < count; i++) panel.append(createPiece(kind, i, count));
    }
    const word = style.words[Math.floor(Math.random() * style.words.length)];
    panel.append(createWord(word), createCause(cause));
    this.show(panel, slot, DEATH_MS);
  }

  /** Only says what happened, below a crash that plays out on the planet. */
  caption(slot: number, area: Viewport['area'], text: Caption): void {
    const { word, delay, cause, seconds } = text;
    const panel = createPanel(slot, area, 'caption');
    panel.style.setProperty('--death-time', `${seconds}s`);
    panel.style.setProperty('--word-delay', `${delay}s`);
    panel.append(createWord(word), createCause(cause));
    this.show(panel, slot, seconds * 1000);
  }

  clear(): void {
    for (const panel of [...this.playing.keys()]) this.remove(panel);
  }

  private show(panel: HTMLElement, slot: number, duration: number): void {
    document.body.append(panel);
    const timer = setTimeout(() => {
      this.remove(panel);
      if (!this.active) this.onEnd();
    }, duration);
    this.playing.set(panel, { slot, timer });
  }

  private remove(panel: HTMLElement): void {
    clearTimeout(this.playing.get(panel)?.timer);
    this.playing.delete(panel);
    panel.remove();
  }

  /** Shows every style once before any comes back. */
  private nextStyle(): DeathStyle {
    if (this.upcoming.length === 0) this.upcoming = [...STYLES];
    return this.upcoming.splice(Math.floor(Math.random() * this.upcoming.length), 1)[0];
  }
}

function createPanel(slot: number, area: Viewport['area'], name: string): HTMLElement {
  const [x, y, width, height] = area.map((share) => `${share * 100}%`);
  const panel = document.createElement('div');
  panel.className = `death death-${name}`;
  panel.style.cssText = `left:${x};bottom:${y};width:${width};height:${height}`;
  panel.style.setProperty('--color', PLAYER_COLORS[slot].css);
  return panel;
}

function createCause(cause: string): HTMLElement {
  const text = document.createElement('p');
  text.className = 'death-cause';
  text.textContent = cause;
  return text;
}

function createPiece(kind: string, index: number, count: number): HTMLElement {
  const piece = document.createElement('i');
  // Low quality leaves out half of the crowds, but nothing that a style can't do without.
  piece.className = `death-piece ${kind}${count > CROWD ? ' crowd' : ''}`;
  const angle = ((index + Math.random() * 0.6) / count) * 360;
  piece.style.setProperty('--index', String(index));
  piece.style.setProperty('--angle', `${angle}deg`);
  piece.style.setProperty('--x', String(Math.random()));
  piece.style.setProperty('--y', String(Math.random()));
  piece.style.setProperty('--size', String(0.5 + Math.random()));
  return piece;
}

function createWord(word: string): HTMLElement {
  const box = document.createElement('div');
  box.className = 'death-word';
  box.style.setProperty('--length', String(word.length));
  box.append(
    ...Array.from(word, (letter, i) => {
      const span = document.createElement('span');
      span.textContent = letter;
      span.style.setProperty('--index', String(i));
      span.style.setProperty('--tilt', `${Math.random() * 24 - 12}deg`);
      return span;
    }),
  );
  return box;
}
