import { PLAYER_COLORS } from '../config/players';
import type { Slot } from '../lobby/lobby';
import type { Match, MatchEvent } from '../sim/match';
import { byId, find, fromTemplate, setText } from './dom';

const LOW_FUEL = 22;
const MAX_NEWS = 4;
const NEWS_MS = 4_200;
const CALLOUT_MS = 750;
const GO_MS = 350;

export type HintView = 'chase' | 'split' | 'orbit';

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
    this.countdown.style.opacity = '0';
    this.bar.classList.remove('hidden');
    document.body.classList.add('in-game');
  }

  hide(): void {
    this.bar.classList.add('hidden');
    this.countdown.style.opacity = '0';
    this.showSpectated(null);
    this.showNotice(null);
    document.body.classList.remove('in-game');
  }

  update({ entrants, arena }: Match): void {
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

  react(event: MatchEvent, slots: readonly Slot[]): void {
    switch (event.kind) {
      case 'count':
        this.showCount(String(event.n));
        break;
      case 'go':
        this.showCount('GO!');
        setTimeout(() => (this.countdown.style.opacity = '0'), GO_MS);
        break;
      case 'callout': {
        const { css } = PLAYER_COLORS[event.slot];
        this.calloutBox.textContent = `${slots[event.slot].name} ${event.text}`;
        this.calloutBox.style.color = css;
        this.calloutBox.style.borderColor = css;
        this.calloutBox.classList.add('show');
        clearTimeout(this.calloutTimer);
        this.calloutTimer = setTimeout(() => {
          this.calloutBox.classList.remove('show');
        }, CALLOUT_MS);
        break;
      }
      case 'crash':
        this.addNews(event.text);
        break;
      case 'jump':
      case 'land':
      case 'capture':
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

  private showCount(text: string): void {
    byId('countdown-num').textContent = text;
    this.countdown.style.opacity = '1';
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
