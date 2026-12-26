import { LOW_FUEL } from '../config/tuning';
import { PLAYER_COLORS } from '../config/players';
import { HAZARDS } from '../config/hazards';
import { BOOST_SECONDS, POWER_UPS } from '../config/powerUps';
import type { Slot } from '../lobby/lobby';
import type { Entrant, Match, MatchEvent } from '../sim/match';
import { byId, find, fromTemplate, setText } from './dom';
import { pop } from './motion';

const MAX_NEWS = 4;
const NEWS_MS = 4_200;
const CALLOUT_MS = 750;
/** Until the last of its animation in motion.css is over. */
const GO_MS = 700;
const COUNT_COLORS: Readonly<Record<string, string>> = {
  '3': '#ff4d6d',
  '2': '#fbbf24',
  '1': '#38bdf8',
  'GO!': '#4ade80',
};
/** For the explanation of a power-up, which takes longer to read. */
const HINT_MS = 2_000;

export type HintView = 'pad' | 'chase' | 'split' | 'orbit';

interface Pill {
  root: HTMLElement;
  state: HTMLElement;
  fuel: HTMLElement;
  dot: HTMLElement;
}

/** Everything on screen during a round, except the touch controls. */
export class Hud {
  private readonly bar = byId('hud');
  private readonly pillBox = byId('hud-players');
  private readonly news = byId('kill-feed');
  private readonly calloutBox = byId('callout-toast');
  private readonly countdown = byId('countdown');
  private readonly spectator = byId('spectator-bar');
  private readonly notice = byId('match-notice');
  private readonly hint = byId('bottom-hint');
  private readonly boostChip = byId('status-boost');
  private readonly pills = new Map<number, Pill>();
  private calloutTimer: ReturnType<typeof setTimeout> | undefined;

  startRound({ entrants, setup }: Match): void {
    this.pills.clear();
    this.pillBox.replaceChildren();
    for (const { slot, name } of entrants) {
      const root = fromTemplate('hud-template');
      root.style.setProperty('--pill-color', PLAYER_COLORS[slot].css);
      find(root, '.hud-pill-name').textContent = name;
      this.pillBox.append(root);
      this.pills.set(slot, {
        root,
        state: find(root, '.hud-pill-state'),
        fuel: find(root, '.hud-fuel-fill'),
        dot: find(root, '.hud-jump-dot'),
      });
    }
    byId('round-counter').textContent = `R${setup.round}`;
    this.news.replaceChildren();
    this.countdown.replaceChildren();
    this.bar.classList.remove('hidden');
    document.body.classList.add('in-game');
  }

  hide(): void {
    this.bar.classList.add('hidden');
    this.countdown.replaceChildren();
    this.boostChip.hidden = true;
    this.showSpectated(null);
    this.showNotice(null);
    document.body.classList.remove('in-game');
  }

  /** `me` is the only rider steered from this device, if there is just one. */
  update({ entrants, arena }: Match, me: Entrant | undefined): void {
    showTimeLeft(this.boostChip, me?.alive ? me.state.boost / BOOST_SECONDS : 0);
    for (const { slot, alive, state } of entrants) {
      const pill = this.pills.get(slot);
      if (!pill) continue;
      const fuel = `${Math.round(state.fuel)}%`;
      // With several planets, where a rider is matters more than their fuel, which has a bar.
      const where = arena.planets.length > 1 ? arena.planets[state.planet].name : fuel;
      setText(pill.state, alive ? where : 'KO');
      pill.root.classList.toggle('ko', !alive);
      if (pill.fuel.style.width !== fuel) pill.fuel.style.width = fuel;
      pill.fuel.classList.toggle('low', state.fuel <= LOW_FUEL);
      pill.dot.classList.toggle('air', !state.grounded);
    }
  }

  react(event: MatchEvent, slots: readonly Slot[], mySlots: readonly number[]): void {
    switch (event.kind) {
      case 'count':
        this.showCount(String(event.n));
        break;
      case 'go':
        this.showCount('GO!');
        break;
      case 'callout':
        this.showCallout(event.slot, slots, event.text);
        break;
      case 'pickup': {
        const { name, hint } = POWER_UPS[event.power];
        if (mySlots.includes(event.slot)) {
          this.showCallout(event.slot, slots, `${name} · ${hint}`, HINT_MS);
        }
        break;
      }
      case 'crash':
        this.addNews(event.text);
        break;
      case 'hazard': {
        const { slot, kind } = event.hazard;
        this.addNews(`${slots[slot].name} ${HAZARDS[kind].deed}!`);
        break;
      }
      case 'erupt':
      case 'jump':
      case 'land':
      case 'capture':
      case 'spawn':
      case 'finish':
      case 'over':
        break;
    }
  }

  showSpectated(name: string | null): void {
    this.spectator.classList.toggle('show', name !== null);
    if (name !== null) setText(byId('spec-target'), name);
  }

  showNotice(text: string | null): void {
    this.notice.hidden = text === null;
    if (text !== null) this.notice.textContent = text;
  }

  /** Explains the keys, or nothing when playing by touch. */
  showHint(view: HintView | null): void {
    this.hint.style.opacity = view ? '1' : '0';
    if (view) this.hint.dataset.view = view;
  }

  private showCallout(
    slot: number,
    slots: readonly Slot[],
    text: string,
    duration = CALLOUT_MS,
  ): void {
    const { css } = PLAYER_COLORS[slot];
    this.calloutBox.textContent = `${slots[slot].name} ${text}`;
    this.calloutBox.style.color = css;
    this.calloutBox.style.borderColor = css;
    this.calloutBox.classList.add('show');
    pop(this.calloutBox);
    clearTimeout(this.calloutTimer);
    this.calloutTimer = setTimeout(() => {
      this.calloutBox.classList.remove('show');
    }, duration);
  }

  private showCount(text: string): void {
    // A new element each time, so that its animation starts from the beginning.
    const count = document.createElement('div');
    count.className = text === 'GO!' ? 'count go' : 'count';
    count.textContent = text;
    count.style.setProperty('--count-color', COUNT_COLORS[text] ?? '#fff');
    count.style.setProperty('--count-tilt', Number(text) % 2 ? '-25deg' : '25deg');
    this.countdown.replaceChildren(count);
    if (text === 'GO!') {
      setTimeout(() => {
        count.remove();
      }, GO_MS);
    }
  }

  private addNews(text: string): void {
    const item = document.createElement('div');
    item.className = 'kf-item';
    item.textContent = text;
    this.news.append(item);
    while (this.news.children.length > MAX_NEWS) this.news.firstElementChild?.remove();
    setTimeout(() => {
      item.remove();
    }, NEWS_MS);
  }
}

/** `share` of the time that is left, from 0 to 1. */
function showTimeLeft(chip: HTMLElement, share: number): void {
  chip.hidden = share <= 0;
  if (share > 0) find(chip, 'i').style.width = `${Math.round(share * 100)}%`;
}
