import { inviteUrl, isRoomCode, roomCodeIn, type Lan } from '../lobby/lan';
import type { Lobby } from '../lobby/lobby';
import { isDirectCode } from '../net/directCode';
import type { LeaveReason } from '../net/guestSession';
import { byId, find, onClick } from './dom';
import { drawQr, type QrDialog } from './qr';
import { Scanner } from './scanner';

const NAME_KEY = 'orbital-trail-name';

const PROBLEMS: Record<LeaveReason, string> = {
  'not-found': "There's no open room with that code. Check it with the host.",
  offline: "Couldn't reach the internet to find the room. You can connect with codes below.",
  timeout:
    'Found no way to connect. Some guest networks keep devices apart; try another Wi-Fi or a phone hotspot.',
  full: 'That room is full.',
  version: 'The host has a different version of the game. Reload the page on both devices.',
  kicked: 'The host removed you from the room.',
  closed: 'The host closed the room.',
  replaced: 'You joined this room again in another tab.',
  lost: 'The connection to the host was lost.',
};

/** Hosting, joining and inviting. */
export class LanPanel {
  private readonly panel = byId('lan-panel');
  private readonly status = byId('lan-status');
  private readonly note = byId('lan-note');
  private readonly nameInput = byId('lan-player-name', HTMLInputElement);
  private readonly codeInput = byId('lan-join-input', HTMLInputElement);
  private readonly readyButton = byId('btn-lan-ready');
  private readonly directInput = byId('direct-input', HTMLInputElement);
  private readonly scanner = new Scanner((text) => this.useScan(text));
  private directCode = '';
  private shownRoom = '';

  constructor(
    private readonly lan: Lan,
    private readonly lobby: Lobby,
    qr: QrDialog,
  ) {
    lan.onChange(this.render);
    lobby.onChange(this.render);
    this.nameInput.value = loadName();
    lan.setName(this.nameInput.value);
    this.nameInput.addEventListener('input', () => {
      saveName(this.nameInput.value);
      lan.setName(this.nameInput.value);
    });

    onClick('btn-lan-host', () => {
      lan.openRoom({ party: lan.wantsParty });
    });
    onClick('btn-lan-join', this.join);
    this.codeInput.addEventListener('keydown', ({ key }) => {
      if (key === 'Enter') this.join();
    });
    onClick('btn-lan-scan', () => {
      this.scanner.open();
    });
    for (const id of ['btn-lan-close', 'btn-lan-cancel', 'btn-lan-leave']) {
      onClick(id, () => {
        const { isScreen } = lan;
        lan.leave();
        // Without its room, a big screen has nothing to do.
        if (isScreen) {
          lan.wantsParty = false;
          lobby.setMode('SOLO');
        }
      });
    }
    onClick('btn-lan-ready', () => {
      lan.toggleReady();
    });
    onClick('btn-invite', () => void this.shareInvite());
    onClick('btn-room-qr', () => {
      if (lan.state.view !== 'hosting') return;
      const { code } = lan.state;
      qr.open(inviteUrl(code), `Room ${code}`, "Scan this with your phone's camera app to join.");
    });

    onClick('btn-direct-invite', () => void this.makeInvite());
    onClick('btn-direct-scan', () => {
      this.scanner.open();
    });
    onClick('btn-direct-copy', () => void copy(byId('btn-direct-copy'), this.directCode));
    onClick('btn-direct-qr', () => {
      qr.open(
        this.directCode,
        'Scan with the other device',
        'Use Scan inside the game for this one.',
      );
    });
    byId('direct-form', HTMLFormElement).addEventListener('submit', (event) => {
      event.preventDefault();
      void this.useText(this.directInput.value);
    });
    this.render();
  }

  private readonly join = (): void => {
    const code = this.codeInput.value.trim().toUpperCase();
    if (isRoomCode(code)) this.lan.joinRoom(code);
    else this.note.textContent = 'A room code has four letters or numbers.';
  };

  private readonly render = (): void => {
    const { state } = this.lan;
    this.panel.classList.toggle('show', this.lobby.mode === 'LAN');
    this.panel.dataset.view = state.view;
    // Once someone uses the codes, they stay within reach for as long as the room is open.
    if (state.view !== 'hosting') this.panel.classList.remove('uses-codes');
    else if (byId('direct-panel', HTMLDetailsElement).open) this.panel.classList.add('uses-codes');
    this.panel.classList.toggle('offline', state.view === 'hosting' && state.status === 'offline');
    this.panel.classList.toggle('party', this.lobby.party);
    this.panel.classList.toggle('wants-party', this.lan.wantsParty);
    byId('btn-lan-host').textContent = this.lan.wantsParty
      ? 'Make this the big screen'
      : 'Host a room';
    this.status.className = 'lan-status-badge';
    switch (state.view) {
      case 'idle':
        this.showStatus('Not connected', state.problem ? 'error' : null);
        this.note.textContent = state.problem
          ? PROBLEMS[state.problem]
          : this.lan.wantsParty
            ? 'Scan the code on the TV or laptop, or type it here. This phone then becomes your controller. To get that code, choose Big Screen on the TV or laptop.'
            : 'One person hosts, up to five others join with the code. It works on the same Wi-Fi and over the internet.';
        break;
      case 'connecting':
        this.showStatus(state.again ? 'Reconnecting…' : 'Connecting…', 'pending');
        this.note.textContent =
          state.code === null ? 'Show the reply code to the host.' : `Room ${state.code}`;
        break;
      case 'joined': {
        const ping = state.ping > 0 ? ` · ${state.ping} ms` : '';
        this.showStatus(`Connected${ping}`, 'connected');
        this.note.textContent = this.guestNote();
        break;
      }
      case 'hosting':
        this.renderRoom(state.code);
        if (state.status === 'offline') {
          this.showStatus('No internet', 'pending');
          this.note.textContent = this.lan.isScreen
            ? 'Phones can only join with internet. This keeps trying, and phones that are already in stay connected.'
            : 'The code works once there is internet again. To add someone now, make an invite below.';
        } else {
          const ready = state.status === 'live';
          this.showStatus(ready ? 'Room open' : 'Opening room…', ready ? 'connected' : 'pending');
          this.note.textContent = this.lan.isScreen
            ? 'Scan the code with your phone. It becomes your controller, and the game plays here. Up to six people; tap an open slot to add a bot.'
            : 'Friends scan the code or type it. Tap an open slot to add a bot.';
        }
        break;
    }
    const me = this.lobby.slots[this.lan.mySlot];
    this.readyButton.textContent = me.ready ? 'Ready ✓' : "I'm ready";
    this.readyButton.classList.toggle('ready-on', me.ready);
    if (state.view === 'joined' || (state.view === 'idle' && !state.problem)) this.hideDirectCode();
  };

  private guestNote(): string {
    const { isController, isCaptain } = this.lan;
    if (!isController) return 'Pick your fighter. The host starts the match.';
    return isCaptain
      ? 'This phone is your controller. You are the captain: start when everyone is in.'
      : 'This phone is your controller. Pick your fighter and look at the big screen.';
  }

  private renderRoom(code: string): void {
    if (this.shownRoom === code) return;
    this.shownRoom = code;
    byId('lan-room-code').textContent = code;
    drawQr(find(this.panel, '#lan-qr-canvas', HTMLCanvasElement), inviteUrl(code));
  }

  private showStatus(text: string, kind: 'connected' | 'pending' | 'error' | null): void {
    if (this.status.textContent !== text) this.status.textContent = text;
    if (kind) this.status.classList.add(kind);
  }

  private async shareInvite(): Promise<void> {
    if (this.lan.state.view !== 'hosting') return;
    const url = inviteUrl(this.lan.state.code);
    if ('share' in navigator && matchMedia('(pointer: coarse)').matches) {
      // Rejects when the person closes the share sheet, which is fine.
      await navigator.share({ title: 'SnakeSnake', url }).catch(() => undefined);
    } else {
      await copy(byId('btn-invite'), url);
    }
  }

  // --- Codes for playing without internet ---

  private async makeInvite(): Promise<void> {
    try {
      const code = await this.lan.createInvite();
      this.showDirectCode(code, "Let one guest scan this. Then scan or paste the guest's reply.");
    } catch {
      this.note.textContent = "This browser can't make direct connections.";
    }
  }

  /** Checks the text right away, so that the scanner knows whether to go on. */
  private useScan(text: string): boolean {
    if (!isDirectCode(text) && !roomCodeIn(text)) return false;
    void this.useText(text);
    return true;
  }

  private async useText(text: string): Promise<void> {
    try {
      const { reply } = await this.lan.useCode(text);
      this.directInput.value = '';
      if (reply) this.showDirectCode(reply, 'Let the host scan this reply to finish connecting.');
      else this.hideDirectCode();
    } catch {
      this.note.textContent =
        "That code doesn't work here. Make a new invite and use each code only once.";
    }
  }

  private showDirectCode(code: string, hint: string): void {
    this.directCode = code;
    drawQr(byId('direct-qr-canvas', HTMLCanvasElement), code);
    byId('direct-hint').textContent = hint;
    byId('direct-code').hidden = false;
    byId('direct-panel', HTMLDetailsElement).open = true;
  }

  private hideDirectCode(): void {
    byId('direct-code').hidden = true;
  }
}

async function copy(button: HTMLElement, text: string): Promise<void> {
  // Remembered on the button, so that a second click doesn't take "Copied" for the label.
  const label = (button.dataset.label ??= button.textContent);
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
  } catch {
    button.textContent = "Couldn't copy";
  }
  setTimeout(() => (button.textContent = label), 1200);
}

function loadName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // The name just isn't remembered next time.
  }
}
