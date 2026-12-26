import { isArenaKey } from '../config/arenas';
import { FIGHTERS, type Fighter } from '../config/fighters';
import { PLAYER_COLORS } from '../config/players';
import { POWER_UPS, type PowerUpInfo } from '../config/powerUps';
import type { Gamepads } from '../input/gamepads';
import { SHARED_KEYS, SINGLE_PLAYER_KEYS } from '../input/keyboard';
import type { TouchControls } from '../input/touch';
import type { Lan } from '../lobby/lan';
import { captainOf, MAX_LOCAL_HUMANS, type Lobby, type PlayMode, type Slot } from '../lobby/lobby';
import type { FighterPreviews } from '../render/fighterPreviews';
import { TARGETS } from '../sim/rules';
import { byId, find, fromTemplate, onClick, setText } from './dom';

type Tab = 'lan' | 'fighters' | 'arena';
const TABS: readonly Tab[] = ['lan', 'fighters', 'arena'];
const MODE_BUTTONS: Record<PlayMode, string> = {
  SOLO: 'mode-solo',
  LOCAL: 'mode-local',
  LAN: 'mode-lan',
};

/** A slot is shown twice: as a chip in the list, and as the big card while it is selected. */
interface Card {
  root: HTMLElement;
  name: HTMLElement;
  role: HTMLElement;
  fighter: HTMLElement;
  stats: HTMLElement[];
  hint: HTMLElement;
  kick: HTMLElement;
  chip: HTMLElement;
  chipName: HTMLElement;
  chipFighter: HTMLElement;
  chipRole: HTMLElement;
}

export interface LobbyActions {
  setMode: (mode: PlayMode) => void;
  /** Makes this device the screen for people with phones. */
  openParty: () => void;
  start: () => void;
  click: (up: boolean) => void;
}

/** The start screen. It only reads the lobby and asks it for changes; it keeps no state itself. */
export class LobbyView {
  private readonly overlay = byId('lobby-overlay');
  private readonly sheet = byId('lobby-sheet');
  private readonly playButton = byId('btn-play', HTMLButtonElement);
  private readonly cards: Card[];
  private mySlot = 0;

  constructor(
    private readonly lobby: Lobby,
    private readonly lan: Lan,
    private readonly touch: TouchControls,
    private readonly pads: Gamepads,
    private readonly actions: LobbyActions,
    previews: FighterPreviews,
  ) {
    this.cards = lobby.slots.map((_, i) => this.createCard(i, previews));
    this.selectCard(0);
    this.bindArena();
    byId('power-legend').append(...Object.values(POWER_UPS).map(createLegendEntry));

    for (const [mode, id] of Object.entries(MODE_BUTTONS) as [PlayMode, string][]) {
      onClick(id, () => {
        actions.setMode(mode);
        this.showTab(mode === 'LAN' ? 'lan' : 'fighters');
      });
    }
    onClick('mode-party', () => {
      actions.openParty();
      this.showTab('lan');
    });
    for (const tab of TABS) {
      onClick(`tab-${tab}`, () => {
        this.showTab(tab);
      });
    }
    onClick('mobile-launch-summary', () => {
      this.showTab(this.sheet.dataset.mobileTab === 'arena' ? 'fighters' : 'arena');
    });
    this.playButton.addEventListener('click', actions.start);
    lobby.onChange(this.render);
    lan.onChange(this.render);
    this.render();
  }

  setVisible(visible: boolean): void {
    this.overlay.classList.toggle('hidden', !visible);
  }

  showTab(tab: Tab): void {
    this.sheet.dataset.mobileTab = tab;
    for (const other of TABS) byId(`tab-${other}`).classList.toggle('active', other === tab);
  }

  readonly render = (): void => {
    const { lobby, lan } = this;
    const isParty =
      lobby.party || (lobby.mode === 'LAN' && lan.wantsParty && lan.state.view !== 'joined');
    for (const [mode, id] of Object.entries(MODE_BUTTONS)) {
      byId(id).classList.toggle('active', mode === lobby.mode && !isParty);
    }
    byId('mode-party').classList.toggle('active', isParty);
    document.body.classList.toggle('party-screen', lan.isScreen);
    document.body.classList.toggle('party-guest', lan.isController);
    document.body.classList.toggle('party-captain', lan.isCaptain);
    byId('tab-lan').classList.toggle('hidden-tab', lobby.mode !== 'LAN');
    // Keeps its place, so that nothing else moves.
    byId('solo-count-bar').classList.toggle('unused', lobby.mode === 'LAN');
    byId('mobile-count-row').classList.toggle('hidden-row', lobby.mode === 'LAN');
    const local = lobby.mode === 'LOCAL';
    const count = local ? lobby.localSlots.length : lobby.soloCount;
    for (const button of countButtons()) {
      const n = Number(button.dataset.n);
      button.classList.toggle('active', n === count);
      button.disabled = local && n > MAX_LOCAL_HUMANS;
    }
    for (const label of document.querySelectorAll<HTMLElement>('.count-label')) {
      setText(label, local ? 'People' : 'Players');
    }
    // A guest hears only after joining which slot is theirs.
    if (lan.mySlot !== this.mySlot) {
      this.mySlot = lan.mySlot;
      this.selectCard(this.mySlot);
    }
    this.cards.forEach((card, i) => {
      this.renderCard(card, lobby.slots[i], i);
    });

    const { arena, rules, activeCount } = lobby;
    for (const button of arenaButtons()) {
      button.classList.toggle('active', button.dataset.arena === arena);
      button.disabled = !lan.canStart;
    }
    showOption('opt-self', rules.ownTrail, lan.isInCharge);
    showOption(
      'opt-fuel',
      rules.fuel === 'RECHARGE' ? 'SLOW RECHARGE' : 'FINITE TANK',
      lan.isInCharge,
    );
    showOption('opt-trail', rules.trails, lan.isInCharge);
    showOption('opt-power', rules.powerUps, lan.isInCharge);
    // Keeps its place, so the panel doesn't change height.
    byId('power-legend').style.visibility = rules.powerUps === 'OFF' ? 'hidden' : '';
    for (const button of lengthButtons()) {
      button.classList.toggle('active', Number(button.dataset.target) === rules.target);
      button.disabled = !lan.canStart;
    }
    const goal = `First to ${rules.target} points wins`;
    setText(byId('length-hint'), rules.target ? goal : 'Play for as long as you like');
    setText(byId('tab-fighters-badge'), `${activeCount}P`);
    setText(byId('tab-arena-badge'), arena);
    setText(byId('mls-map'), arena);
    setText(
      byId('mls-sub'),
      `${activeCount}P · ${rules.target ? `To ${rules.target}` : 'Endless'}`,
    );
    setText(byId('pad-hint'), this.padHint());
    this.renderPlayButton(activeCount);
  };

  private padHint(): string {
    const { count } = this.pads;
    if (count === 0) return 'Controllers: press any button to connect (up to 4)';
    const connected = count === 1 ? '1 controller' : `${count} controllers`;
    const lead = 'stick to move · A choose · X fighter · Start';
    switch (this.lobby.mode) {
      case 'LAN':
        return `${connected} · ${lead}`;
      case 'SOLO':
        return `${connected} · ${lead} · A on another controller for split screen`;
      case 'LOCAL':
        return `${connected} · P1: ${lead} · Others: A join, ◀ ▶ fighter, B leave`;
    }
  }

  private renderPlayButton(activeCount: number): void {
    const { lobby, lan, playButton } = this;
    const isParty = lan.wantsParty;
    let label = `START ${activeCount}P MATCH`;
    if (lobby.mode === 'LAN' && lan.guest && !lan.isCaptain) label = this.waitingLabel();
    else if (lobby.mode === 'LAN' && !lan.host && !lan.isCaptain)
      label = isParty ? 'JOIN A BIG SCREEN' : 'HOST OR JOIN A ROOM';
    else if (activeCount < 2) label = 'NEED 2+ PLAYERS';
    setText(playButton, label);
    playButton.disabled = !lan.canStart || activeCount < 2;
  }

  private waitingLabel(): string {
    const { slots } = this.lobby;
    const captain = this.lan.isController ? slots.at(captainOf(slots)) : null;
    return `WAITING FOR ${captain?.name ?? 'HOST'}…`;
  }

  private isMine(index: number): boolean {
    return !this.lan.isScreen && index === this.lan.mySlot;
  }

  private createCard(index: number, previews: FighterPreviews): Card {
    const root = fromTemplate('slot-template');
    const chip = fromTemplate('roster-template');
    const { css, hex } = PLAYER_COLORS[index];
    root.style.setProperty('--slot-color', css);
    chip.style.setProperty('--slot-color', css);
    byId('hero').append(root);
    byId('roster').append(chip);
    find(chip, '.roster-pick').addEventListener('click', () => {
      this.selectCard(index);
    });

    const change = (direction: 1 | -1) => () => {
      if (!this.lan.canEditFighter(index)) return;
      this.lan.cycleFighter(index, direction);
      this.actions.click(direction > 0);
    };
    find(root, '.previous').addEventListener('click', change(-1));
    find(root, '.next').addEventListener('click', change(1));
    const role = find(root, '.role-pill');
    const chipRole = find(chip, '.role-pill');
    for (const button of [role, chipRole]) {
      button.addEventListener('click', () => {
        if (this.lan.isInCharge) this.lobby.cycleRole(index);
      });
    }
    const kick = find(root, '.kick-btn');
    kick.addEventListener('click', () => this.lan.host?.kick(index));
    previews.add(
      index,
      hex,
      find(root, '.char-preview-canvas', HTMLCanvasElement),
      find(root, '.preview-wrap'),
    );
    previews.add(index, hex, find(chip, '.roster-canvas', HTMLCanvasElement));
    return {
      root,
      chip,
      chipRole,
      chipName: find(chip, 'b'),
      chipFighter: find(chip, 'small'),
      role,
      kick,
      name: find(root, '.slot-name'),
      fighter: find(root, '.char-name'),
      stats: [...root.querySelectorAll<HTMLElement>('.stat-fill')],
      hint: find(root, '.slot-hint'),
    };
  }

  private renderCard(card: Card, slot: Slot, index: number): void {
    const { role, name } = slot;
    const empty = role === 'OFF' || role === 'OPEN';
    const label = `P${index + 1}`;
    const isMe = this.lobby.mode === 'LAN' && this.isMine(index);
    card.root.classList.toggle('disabled', empty);
    card.chip.classList.toggle('disabled', empty);
    setText(card.chipName, empty ? label : name);
    setText(card.name, name === label || name === `OPEN ${label}` ? label : `${label} · ${name}`);

    for (const button of [card.role, card.chipRole]) {
      button.className = `role-pill ${role.toLowerCase()}`;
      setText(button, roleLabel(slot, isMe, this.lobby.mode));
    }
    const fighter = FIGHTERS[slot.fighter];
    setText(card.chipFighter, empty ? '' : fighter.name);
    setText(card.fighter, fighter.name);
    for (const bar of card.stats) {
      const stat = bar.dataset.stat as keyof Fighter['stats'];
      bar.style.width = `${fighter.stats[stat] * 10}%`;
    }
    setText(card.hint, this.hintFor(slot, index));
    card.kick.hidden = role !== 'REMOTE' || !this.lan.host;
  }

  private hintFor(slot: Slot, index: number): string {
    const { mode, slots } = this.lobby;
    switch (slot.role) {
      case 'OPEN':
        return 'Waiting for a player';
      case 'OFF':
        return this.lan.isInCharge ? 'Tap + ADD to add a bot' : '';
      case 'AI':
        return 'Bot';
      case 'HUMAN':
      case 'REMOTE':
        break;
    }
    if (mode === 'LOCAL') {
      const person = slots.slice(0, index).filter((s) => s.role === 'HUMAN').length;
      const { label } = SHARED_KEYS[person];
      return this.pads.seats[person]
        ? `Controller ${person + 1} · or ${label}`
        : `${label} · or press A on a controller`;
    }
    if (this.isMine(index)) {
      if (this.touch.mode === 'PADS') return 'Joystick and buttons on screen';
      return this.touch.enabled
        ? 'Swipe to steer · Tap to jump'
        : `${SINGLE_PLAYER_KEYS.label}${this.pads.count > 0 ? ' · or a controller' : ''}`;
    }
    if (slot.role === 'HUMAN') return '';
    if (!slot.online) return 'Reconnecting…';
    return slot.ping > 0 ? `${slot.ping} ms` : 'Connected';
  }

  selectCard(index: number): void {
    this.cards.forEach(({ root, chip }, i) => {
      root.classList.toggle('focused', i === index);
      chip.classList.toggle('selected', i === index);
    });
  }

  private bindArena(): void {
    const { lobby } = this;
    for (const button of countButtons()) {
      button.addEventListener('click', () => {
        const count = Number(button.dataset.n);
        if (lobby.mode === 'LOCAL') lobby.localCount = count;
        else lobby.soloCount = count;
        lobby.setMode(lobby.mode);
      });
    }
    for (const button of arenaButtons()) {
      button.addEventListener('click', () => {
        const { arena } = button.dataset;
        if (!isArenaKey(arena)) return;
        this.lan.choose({ arena });
      });
    }
    for (const button of lengthButtons()) {
      button.addEventListener('click', () => {
        const target = TARGETS.find((length) => length === Number(button.dataset.target));
        if (target !== undefined) this.lan.choose({ target });
      });
    }
    const toggle = (id: string, change: (rules: Lobby['rules']) => void) => {
      onClick(id, () => {
        lobby.update(({ rules }) => {
          change(rules);
        });
      });
    };
    toggle('opt-self', (rules) => {
      rules.ownTrail = rules.ownTrail === 'FATAL' ? 'SAFE' : 'FATAL';
    });
    toggle('opt-fuel', (rules) => {
      rules.fuel = rules.fuel === 'RECHARGE' ? 'FINITE' : 'RECHARGE';
    });
    toggle('opt-trail', (rules) => {
      rules.trails = rules.trails === 'INFINITE' ? 'FADING' : 'INFINITE';
    });
    toggle('opt-power', (rules) => {
      rules.powerUps = rules.powerUps === 'ON' ? 'OFF' : 'ON';
    });
  }
}

function createLegendEntry({ name, hint, color }: PowerUpInfo): HTMLElement {
  const entry = document.createElement('span');
  const title = document.createElement('b');
  title.textContent = name;
  title.style.color = `#${color.toString(16).padStart(6, '0')}`;
  entry.append(title, ` ${hint}`);
  return entry;
}

function countButtons(): NodeListOf<HTMLButtonElement> {
  return document.querySelectorAll('#count-btns button, #mobile-count-btns button');
}

function lengthButtons(): NodeListOf<HTMLButtonElement> {
  return document.querySelectorAll('#length-btns button');
}

function arenaButtons(): NodeListOf<HTMLButtonElement> {
  return document.querySelectorAll('.planet-btn');
}

function showOption(id: string, value: string, enabled: boolean): void {
  const button = byId(id, HTMLButtonElement);
  setText(find(button, 'b'), value);
  button.disabled = !enabled;
}

function roleLabel({ role, ready }: Slot, isMe: boolean, mode: PlayMode): string {
  switch (role) {
    case 'HUMAN':
      return mode === 'LAN' ? 'HOST' : 'HUMAN';
    case 'REMOTE':
      if (ready) return 'READY ✓';
      return isMe ? 'YOU' : 'GUEST';
    case 'AI':
      return 'BOT';
    case 'OPEN':
      return 'OPEN';
    case 'OFF':
      return '+ ADD';
  }
}
