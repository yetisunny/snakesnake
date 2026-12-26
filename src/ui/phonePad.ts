import { PLAYER_COLORS } from '../config/players';
import type { Slot } from '../lobby/lobby';
import type { Match, MatchEvent } from '../sim/match';
import { byId, setText } from './dom';

/** Pulses in milliseconds, for phones that can vibrate. */
const CRASH_BUZZ = [120, 60, 220];

/** What a phone shows while it is a controller and the game itself is on the big screen. */
export class PhonePad {
  private readonly root = byId('phone-pad');
  private readonly name = byId('phone-pad-name');
  private readonly title = byId('phone-pad-title');
  private readonly text = byId('phone-pad-text');
  private cause = '';

  show(slot: number, { name }: Slot): void {
    this.cause = '';
    this.root.style.setProperty('--color', PLAYER_COLORS[slot].css);
    setText(this.name, name);
    document.body.classList.add('is-pad');
  }

  hide(): void {
    document.body.classList.remove('is-pad');
  }

  react(event: MatchEvent, slot: number): void {
    if (event.kind !== 'crash' || event.slot !== slot) return;
    this.cause = event.text;
    if ('vibrate' in navigator) navigator.vibrate(CRASH_BUZZ);
  }

  update(match: Match, slot: number): void {
    const [title, text] = this.describe(match, slot);
    setText(this.title, title);
    setText(this.text, text);
  }

  private describe(match: Match, slot: number): [title: string, text: string] {
    const me = match.entrant(slot);
    if (!me) return ['You made it!', 'You play along from the next round.'];
    if (match.phase === 'COUNTDOWN') return ['Get ready!', 'Look at the big screen.'];
    if (me.ghost) return ['Boo!', 'You are a ghost. Look at the big screen.'];
    if (!me.alive) return ["You're out!", this.cause];
    if (match.phase !== 'PLAYING') return ['You won!', ''];
    return ['Go go go!', 'Look at the big screen.'];
  }
}
