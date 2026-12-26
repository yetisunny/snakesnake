import { Sound } from './audio/sound';
import { ARENAS } from './config/arenas';
import { CHAOS } from './config/ghosts';
import { PLAYER_COLORS } from './config/players';
import { MAX_FRAME } from './config/tuning';
import { Gamepads, type Pad } from './input/gamepads';
import { readHuman } from './input/human';
import { Keyboard, SHARED_KEYS, SINGLE_PLAYER_KEYS } from './input/keyboard';
import { TouchControls } from './input/touch';
import { isRoomCode, Lan } from './lobby/lan';
import { captainOf, Lobby, type PlayMode } from './lobby/lobby';
import { champion, scoreEvent, startRoundScores } from './lobby/scores';
import { ArenaView } from './render/arenaView';
import { STRIDE } from './render/fighterAnimation';
import { Effects } from './render/effects';
import { FighterPreviews } from './render/fighterPreviews';
import { GraphicsSetting } from './render/graphicsSetting';
import { MatchScene } from './render/matchScene';
import { CameraFlight } from './render/cameraFlight';
import { OrbitCamera } from './render/orbitCamera';
import { Overhead } from './render/overhead';
import type { Quality } from './render/quality';
import { FULL_SCREEN, splitAreas, type Area } from './render/splitScreen';
import { Stage, type Viewport } from './render/stage';
import { BotController } from './sim/bot';
import type { Entrant } from './sim/entrant';
import { LocalMatch, type Controller } from './sim/localMatch';
import type { Match, MatchEvent } from './sim/match';
import { ChaosBanner } from './ui/chaosBanner';
import { CrashSetting } from './ui/crashSetting';
import { DeathScreen } from './ui/deathScreen';
import { byId, onClick, setText } from './ui/dom';
import { FpsBadge } from './ui/fpsBadge';
import { GhostCards, type GhostCard } from './ui/ghostCards';
import { Hud } from './ui/hud';
import { LanPanel } from './ui/lanPanel';
import { LobbyView } from './ui/lobbyView';
import { QrDialog } from './ui/qr';
import { wantsCalm } from './ui/motion';
import { RoundOver } from './ui/roundOver';
import { PadFocus } from './ui/padFocus';
import { PhonePad } from './ui/phonePad';
import { SplitFrames, type SplitFrame } from './ui/splitFrames';
import { SoundPanel } from './ui/soundPanel';
import { PadMenu } from './ui/padMenu';
import { keepScreenOn } from './ui/wakeLock';

const CHASE_FOV = 62;
const ORBIT_FOV = 45;
/** How long the results are shown before a controller can skip them. */
const RESULTS_LOCK_MS = 1_200;
/** Each half swing of the legs puts a foot down. */
const FOOTSTEP_DISTANCE = Math.PI / STRIDE;

/** Connects the parts: takes input, runs the current match, and shows it. */
export class Game {
  private readonly lobby = new Lobby();
  /** Holds the canvas and takes all touches that aren't on a button. */
  private readonly screen = byId('canvas-container');
  private readonly stage = new Stage(this.screen);
  private readonly sound = new Sound();
  private readonly keyboard = new Keyboard();
  private readonly touch = new TouchControls(this.screen);
  private readonly orbit = new OrbitCamera(this.screen);
  private readonly overhead = new Overhead();
  /** One for each part of the screen. */
  private flights: CameraFlight[] = [];
  /** Whether the last frame showed the whole arena during a match. */
  private sawArena = false;
  private readonly effects = new Effects();
  private readonly previews = new FighterPreviews();
  private readonly hud = new Hud();
  private readonly pads = new Gamepads();
  private readonly ghostCards = new GhostCards({
    becomeGhost: () => {
      this.touch.pressGhost();
    },
    usePower: () => {
      this.touch.pressPower();
    },
  });
  private readonly chaosBanner = new ChaosBanner(() => {
    this.sound.warn();
  });
  private readonly soundPanel = new SoundPanel(this.sound, () => {
    if (this.pausedForSound && this.paused) this.togglePause();
    this.pausedForSound = false;
  });
  private readonly roundOver = new RoundOver();
  private readonly splitFrames = new SplitFrames();
  private readonly phonePad = new PhonePad();
  private readonly crashes = new CrashSetting();
  private readonly deathScreen = new DeathScreen(() => {
    if (this.match?.phase === 'OVER') this.showResults();
    this.updateView();
  });
  private readonly graphics = new GraphicsSetting((quality) => {
    this.applyQuality(quality);
  });
  private readonly lan = new Lan(this.lobby, {
    onGo: () => {
      if (!this.match) this.startMatch();
      // The captain's phone is done sooner than this screen, which first shows the last crash.
      else if (this.match.phase === 'OVER' && this.resultsRead) this.nextRound();
    },
    onStart: (match) => {
      this.show(match);
    },
    onEnd: () => {
      this.showLobby();
    },
    onPause: (paused) => {
      this.paused = paused;
      this.hud.showNotice(paused && this.match ? 'The host paused the match' : null);
    },
    readInput: () => readHuman(this.keyboard, SINGLE_PLAYER_KEYS, this.touch, this.pads.latest),
  });
  private readonly lobbyView = new LobbyView(
    this.lobby,
    this.lan,
    this.touch,
    this.pads,
    {
      setMode: (mode) => {
        this.setMode(mode);
      },
      openParty: () => {
        this.openParty();
      },
      start: () => {
        this.startMatch();
      },
      click: (up) => {
        this.sound.click(up);
      },
    },
    this.previews,
  );
  private readonly padFocus = new PadFocus(() => {
    this.sound.click(true);
  });
  private readonly padMenu = new PadMenu(this.pads, this.padFocus, this.lobby, this.lan, {
    playTogether: (people) => {
      this.lobby.localCount = people;
      this.lobby.setMode('LOCAL');
    },
    start: () => {
      this.startMatch();
    },
    select: (slot) => {
      this.lobbyView.selectCard(slot);
    },
  });

  private arenaView: ArenaView | null = null;
  private shownArena = '';
  private match: Match | null = null;
  private scene: MatchScene | null = null;
  private round = 1;
  private paused = false;
  private pausedForSound = false;
  private wholeArena = false;
  private resultText = '';
  private resultsAt = 0;
  /** How far each rider of this device has run since their last footstep. */
  private readonly strides = new Map<number, number>();
  private lastFrame = performance.now();
  private readonly fps = new FpsBadge();

  constructor() {
    this.stage.scene.add(this.effects.object);
    this.pads.onChange = this.lobbyView.render;
    this.pads.onLost = (seat) => {
      const playing = this.lobby.mode === 'LOCAL' && seat < this.mySlots.length;
      if (playing && !this.paused) this.togglePause(`Controller ${seat + 1} disconnected`);
    };
    new LanPanel(this.lan, this.lobby, new QrDialog());
    this.bindButtons();
    this.lobby.onChange(this.showArena);
    this.showArena();
    this.applyQuality(this.graphics.quality);
    this.updateView();

    document.addEventListener('visibilitychange', () => {
      this.lan.host?.setPaused(document.hidden || this.paused);
    });
    window.addEventListener('pagehide', () => {
      // Guests just disconnect, which keeps their seat in case this is a reload.
      if (this.lan.host) this.lan.leave();
    });
    this.lan.onChange(() => {
      const { state } = this.lan;
      if (!this.match || state.view !== 'connecting') return;
      this.paused = true;
      this.hud.showNotice('Connection lost. Reconnecting…');
    });
    this.lobby.onChange(this.renderWaiting);
    const address = new URLSearchParams(location.search);
    const invited = address.get('join')?.toUpperCase() ?? '';
    if (isRoomCode(invited)) {
      this.lobby.setMode('LAN');
      this.lobbyView.showTab('lan');
      this.lan.joinRoom(invited);
    } else if (address.has('tv')) {
      this.lan.openRoom({ party: true });
      this.lobbyView.showTab('lan');
    }
    requestAnimationFrame(this.frame);
  }

  // --- Rounds ---

  /** A phone is more likely the controller than the screen, so it gets to choose. */
  private openParty(): void {
    if (this.lan.isScreen || this.lan.isController) return;
    if (matchMedia('(pointer: coarse)').matches) {
      this.setMode('LAN', true);
    } else {
      this.lan.openRoom({ party: true });
    }
  }

  private setMode(mode: PlayMode, wantsParty = false): void {
    if (wantsParty !== this.lan.wantsParty) this.lan.leave();
    this.lan.wantsParty = wantsParty;
    if (mode !== 'LAN' || this.lan.isScreen) this.lan.leave();
    this.lobby.localCount = Math.max(2, this.pads.count);
    this.lobby.setMode(mode);
  }

  private startMatch(): void {
    if (this.lan.isCaptain) this.lan.guest?.go();
    if (!this.lan.isInCharge || this.lobby.activeCount < 2) return;
    this.lobby.resetScores();
    this.round = 1;
    this.startRound();
  }

  private nextRound(): void {
    const { match, lobby } = this;
    if (this.lan.isCaptain && match?.phase === 'OVER') {
      // Not at once, as the captain is still pressing jump when a round ends.
      if (this.resultsRead) this.lan.guest?.go();
      return;
    }
    if (!match || !this.lan.isInCharge || !this.canMoveOn) return;
    const playing = match.entrants.map(({ slot }) => slot);
    if (
      match.phase === 'OVER' &&
      champion(lobby.slots, playing, match.setup.rules.target) !== null
    ) {
      this.startMatch();
      return;
    }
    this.round++;
    this.startRound();
  }

  private get resultsRead(): boolean {
    return this.roundOver.isOpen && performance.now() - this.resultsAt > RESULTS_LOCK_MS;
  }

  /** A round can only be skipped once no person is left in it, or a slip on R would end it. */
  private get canMoveOn(): boolean {
    const people = this.lobby.slots.map(({ role }) => role === 'HUMAN' || role === 'REMOTE');
    return this.match?.phase === 'OVER' || !this.match?.survivors.some(({ slot }) => people[slot]);
  }

  private startRound(): void {
    const { host } = this.lan;
    if (this.lan.isScreen) {
      host?.releaseGone();
      if (this.lobby.activeCount < 2) {
        this.showLobby();
        return;
      }
    }
    this.lobby.update(({ slots }) => {
      startRoundScores(slots);
    });
    const match = new LocalMatch(this.lobby.roundSetup(this.round), this.controllerFor);
    this.show(match);
    host?.startMatch(match);
  }

  private readonly controllerFor = (slot: number): Controller => {
    const { mode, slots } = this.lobby;
    const { role } = slots[slot];
    if (role === 'REMOTE' && this.lan.host) return this.lan.host.controllerFor(slot);
    if (role !== 'HUMAN') return new BotController(slot);
    const person = slots.slice(0, slot).filter((s) => s.role === 'HUMAN').length;
    const keys = mode === 'LOCAL' ? SHARED_KEYS[person] : SINGLE_PLAYER_KEYS;
    const touch = person === 0 ? this.touch : null;
    return {
      sample: () => {
        const pad = mode === 'LOCAL' ? this.pads.seats[person] : this.pads.latest;
        return readHuman(this.keyboard, keys, touch, pad);
      },
    };
  };

  private show(match: Match): void {
    // Someone else can start the match while a code is enlarged here.
    for (const dialog of document.querySelectorAll('dialog')) dialog.close();
    this.clearScene();
    this.match = match;
    this.showArena();
    this.paused = false;
    this.wholeArena = false;
    const { isController, mySlot } = this.lan;
    if (isController) this.phonePad.show(mySlot, this.lobby.slots[mySlot]);
    else this.scene = this.createScene(match);
    match.onEvent = (event) => {
      this.react(event);
    };
    // Whoever is out sees all of it.
    this.orbit.setDistance(ARENAS[match.setup.arena].orbitDistance);
    this.hud.startRound(match);
    this.hud.showNotice(null);
    this.roundOver.hide();
    this.lobbyView.setVisible(false);
    this.updateView();
  }

  private createScene(match: Match): MatchScene {
    const scene = new MatchScene(match, this.effects, this.graphics.quality, (slot, sound) => {
      this.sound.crash(sound, this.mySlots.includes(slot));
    });
    this.stage.scene.add(scene.object);
    return scene;
  }

  private showLobby(): void {
    if (!this.match) return;
    this.lan.host?.endMatch();
    this.clearScene();
    this.match = null;
    this.paused = false;
    this.sound.setJets(0);
    this.hud.hide();
    this.roundOver.hide();
    this.lobbyView.setVisible(true);
    this.updateView();
  }

  private clearScene(): void {
    this.deathScreen.clear();
    this.phonePad.hide();
    if (!this.scene) return;
    this.stage.scene.remove(this.scene.object);
    this.scene.dispose();
    this.scene = null;
  }

  private react(event: MatchEvent): void {
    const { host, guest } = this.lan;
    // Guests get the scores from the host.
    if (!guest) this.keepScore(event);
    host?.relay(event);
    this.sound.react(event, this.mySlots);
    if (this.scene) {
      const filmed = wantsCalm() ? 'STILL' : 'FILM';
      this.scene.crashStyle = this.crashes.inWorld ? filmed : 'FLAT';
      this.scene.react(event);
    }
    this.hud.react(event, this.lobby.slots, this.mySlots);
    if (this.lan.isController) this.phonePad.react(event, this.lan.mySlot);
    if (event.kind === 'go') {
      // Whatever was pressed during the countdown doesn't count.
      this.forgetPresses();
    } else if (event.kind === 'finish') {
      this.resultText = event.text;
    } else if (event.kind === 'crash') {
      if (this.scene) this.showDeath(event.slot, event.text);
    } else if (event.kind === 'ghost' && this.mySlots.includes(event.slot)) {
      // Back to their own view.
      this.wholeArena = false;
      this.forgetPresses();
    } else if (event.kind === 'over' && !this.deathScreen.active) {
      this.showResults();
    }
    if (['go', 'crash', 'ghost', 'revive', 'finish', 'over'].includes(event.kind))
      this.updateView();
  }

  private forgetPresses(): void {
    this.keyboard.clearPresses();
    this.touch.takeJump();
    this.touch.takePower();
    this.pads.clearPresses();
  }

  private showResults(): void {
    if (!this.match) return;
    this.resultsAt = performance.now();
    this.roundOver.show(this.match, this.lobby.slots, this.resultText);
    this.renderWaiting();
    // A guest who is still pressing jump shouldn't leave the room by accident.
    if (this.pads.latest && this.lan.canStart) this.padFocus.show(this.roundOver.overlay);
    else this.padFocus.hide();
  }

  /** Who goes on to the next round can change while the results are on screen. */
  private readonly renderWaiting = (): void => {
    const { lan, lobby } = this;
    // The big screen plays all sound.
    this.sound.elsewhere = lan.isController;
    if (!this.roundOver.isOpen) return;
    const captain = lan.isController ? lobby.slots.at(captainOf(lobby.slots)) : null;
    this.roundOver.setWaiting(lan.canStart ? null : (captain?.name ?? 'the host'));
    const hasRoom = lan.isScreen && lobby.slots.some(({ role }) => role === 'OPEN');
    this.roundOver.setInvite(hasRoom && lan.state.view === 'hosting' ? lan.state.code : null);
  };

  /** On the whole screen, or on the part of whoever crashed when it is split. */
  private showDeath(slot: number, cause: string): void {
    const index = this.mySlots.indexOf(slot);
    if (index < 0) return;
    const { area } = this.viewports.at(index) ?? { area: FULL_SCREEN };
    if (this.crashes.inWorld && this.scene) {
      const { word, delay } = this.scene.crashText(slot);
      const seconds = this.scene.crashSeconds(slot);
      this.deathScreen.caption(slot, area, { word, delay, cause, seconds });
    } else this.deathScreen.play(slot, area, cause);
    this.padFor(slot)?.rumble(0.8, 350);
  }

  private keepScore(event: MatchEvent): void {
    if (event.kind !== 'crash' && event.kind !== 'finish') return;
    const alive = this.match?.survivors.map(({ slot }) => slot) ?? [];
    this.lobby.update(({ slots }) => {
      scoreEvent(slots, event, alive);
    });
  }

  // --- Cameras ---

  /** The riders steered from this device, or by the phones around it, dead or alive. */
  private get mySlots(): number[] {
    const { mode, slots } = this.lobby;
    if (this.lan.isScreen) {
      // Whoever joins during a round has no part of the screen yet.
      const playing = this.match?.entrants.map(({ slot }) => slot);
      return slots.flatMap(({ role }, i) =>
        role === 'REMOTE' && (playing?.includes(i) ?? true) ? [i] : [],
      );
    }
    if (mode === 'LAN') return [this.lan.mySlot];
    if (mode === 'SOLO') return [0];
    return slots.flatMap(({ role }, i) => (role === 'HUMAN' ? [i] : []));
  }

  /** Adjusts everything that depends on who is alive and which camera is on. */
  private updateView(): void {
    const { match, mySlots } = this;
    const split = mySlots.length > 1;
    const alone = match?.entrant(mySlots[0]);
    const running = match?.phase === 'COUNTDOWN' || match?.phase === 'PLAYING';

    byId('btn-restart').hidden = !this.lan.isInCharge || !this.canMoveOn;
    this.orbit.enabled = !match || this.seesArena;
    this.touch.setActive(
      running && !this.seesArena && !this.lan.isScreen && (alone?.riding ?? false),
    );
    this.splitFrames.show(this.frames);
    const chaseLabel = split ? `Split ${mySlots.length}P` : 'Chase';
    setText(byId('cam-label'), this.seesArena ? 'System' : chaseLabel);
    const single = this.pads.latest ? 'pad' : 'chase';
    const hint = this.wholeArena ? 'orbit' : split ? 'split' : single;
    // A ghost has a card in that place.
    const useful = match && (split || (alone?.alive && !this.lan.isScreen));
    this.hud.showHint(useful && !this.touch.enabled ? hint : null);
  }

  private get frames(): SplitFrame[] {
    const { match, mySlots } = this;
    if (!match || mySlots.length < 2 || this.seesArena) return [];
    return splitAreas(mySlots.length).map((area, i) => {
      const entrant = this.lan.isScreen ? match.entrant(mySlots.at(i) ?? -1) : undefined;
      return {
        area,
        owner: entrant ? { name: entrant.name, color: PLAYER_COLORS[entrant.slot].css } : null,
      };
    });
  }

  /** Nobody at this device has anything to steer, or there is just one who is out. */
  private get isAudience(): boolean {
    const { mySlots } = this;
    return mySlots.length === 0 || (mySlots.length === 1 && this.isWaiting(mySlots[0]));
  }

  private get seesArena(): boolean {
    return this.wholeArena || this.isAudience;
  }

  private get viewports(): Viewport[] {
    const { scene, mySlots } = this;
    const orbit = { camera: this.orbit.camera, fov: ORBIT_FOV };
    if (!scene || this.seesArena) return [{ ...orbit, area: FULL_SCREEN }];
    if (mySlots.length === 1) {
      const camera = scene.camera(mySlots[0]);
      return [{ ...(camera ? { camera, fov: CHASE_FOV } : orbit), area: FULL_SCREEN }];
    }
    return splitAreas(mySlots.length).map((area, i) => {
      const slot = mySlots.at(i);
      const waiting = slot === undefined || this.isWaiting(slot);
      const camera = waiting ? undefined : scene.camera(slot);
      return { ...(camera ? { camera, fov: CHASE_FOV } : orbit), area };
    });
  }

  /** Whom the camera around the arena can hang above. */
  private get watchable(): Entrant[] {
    const { match, mySlots } = this;
    if (!match) return [];
    const mine = match.entrants.filter(({ slot, riding }) => riding && mySlots.includes(slot));
    if (!this.wholeArena || mine.length === 0) return match.survivors;
    // Together at one screen, people want to see everyone.
    return mine.length === 1 ? mine : [];
  }

  private updateOrbit(dt: number): void {
    const { match, scene, orbit, overhead, mySlots } = this;
    const shown = match !== null && (this.seesArena || mySlots.some((s) => this.isWaiting(s)));
    if (shown && !this.sawArena) {
      // Starts near where someone crashed.
      const camera = scene?.camera(mySlots[0]);
      if (camera) orbit.faceFrom(camera.position);
      overhead.stop();
      orbit.watch();
    }
    this.sawArena = shown;
    if (shown) overhead.choose(this.watchable, match.entrant(mySlots[0]));
    const watching = shown && overhead.update(dt, match.arena);
    orbit.update(dt, scene?.shake ?? 0, watching ? overhead : null);
    if (this.seesArena && match) {
      setText(byId('cam-label'), watching && !orbit.isTaken ? (overhead.name ?? '') : 'System');
    }
  }

  /** The viewports, but with smooth flights between the cameras. */
  private fly(dt: number): Viewport[] {
    const { viewports } = this;
    if (viewports.length !== this.flights.length) {
      this.flights = viewports.map(() => new CameraFlight());
    }
    return viewports.map((viewport, i) => {
      if (wantsCalm()) this.flights[i].cut();
      return this.flights[i].follow(viewport, dt);
    });
  }

  /** For someone who is out, on to the next rider. */
  private switchView(): void {
    if (this.isAudience) {
      if (this.orbit.isTaken) this.flights[0]?.restart();
      else this.overhead.next(this.watchable);
      this.orbit.watch();
      return;
    }
    this.wholeArena = !this.wholeArena;
    this.orbit.watch();
    this.orbit.setDistance(ARENAS[this.match?.setup.arena ?? this.lobby.arena].orbitDistance);
    this.updateView();
  }

  // --- Ghosts ---

  /** Whether someone at this device has nothing to steer. */
  private isWaiting(slot: number): boolean {
    return this.match?.entrant(slot)?.riding === false && !this.deathScreen.covers(slot);
  }

  private updateGhostCards(): void {
    const { match, mySlots } = this;
    const out = mySlots.flatMap((slot) => {
      const entrant = match?.entrant(slot);
      return entrant && (entrant.ghost || this.isWaiting(slot)) ? [entrant] : [];
    });
    this.ghostCards.update(
      match?.phase !== 'PLAYING'
        ? []
        : out.map((entrant) => ({
            entrant,
            area: this.areaOf(entrant.slot),
            keys: this.ghostKeys(entrant.slot),
            elsewhere: this.lan.isScreen,
            charge: entrant.charge(match.clock),
            canReturn: match.survivors.length > 2,
          })),
    );
  }

  /** The part of the screen that belongs to this person, whatever they are looking at. */
  private areaOf(slot: number): Area {
    const { mySlots } = this;
    if (mySlots.length === 1) return FULL_SCREEN;
    return splitAreas(mySlots.length)[mySlots.indexOf(slot)];
  }

  private ghostKeys(slot: number): GhostCard['keys'] {
    if (this.padFor(slot)) return { ghost: 'A', power: 'Y' };
    const local = this.lobby.mode === 'LOCAL';
    if (!local && this.touch.enabled) return null;
    const scheme = local ? SHARED_KEYS[this.mySlots.indexOf(slot)] : SINGLE_PLAYER_KEYS;
    return { ghost: scheme.jumpLabel, power: scheme.powerLabel };
  }

  /** The ground lights up while something is happening to everyone, and blinks as a warning. */
  private tintArena(match: Match): void {
    const newest = [...match.chaos.values()].at(-1);
    if (!newest) {
      this.arenaView?.tint(null);
      return;
    }
    const warning = match.clock < newest.from;
    const strength = warning ? 0.5 + 0.5 * Math.sin(match.clock * 16) : 0.8;
    this.arenaView?.tint(CHAOS[newest.kind].color, strength);
  }

  // --- Controllers ---

  /** With several people, everyone has their own. Otherwise, any controller will do. */
  private padFor(slot: number): Pad | null {
    const person = this.mySlots.indexOf(slot);
    // The controllers of a big screen are phones.
    if (person < 0 || this.lan.isScreen) return null;
    return this.lobby.mode === 'LOCAL' ? this.pads.seats[person] : this.pads.latest;
  }

  private currentPhase(): Match['phase'] | undefined {
    return this.match?.phase;
  }

  private readPads(): void {
    this.pads.poll();
    if (!this.match) {
      this.padMenu.update();
      return;
    }
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    for (const pad of this.pads.seats) {
      if (dialog) {
        if (pad) this.padFocus.update(dialog, pad);
        continue;
      }
      // One of the others may have just left the match.
      const phase = this.currentPhase();
      if (!pad || !phase) continue;
      const over = phase === 'OVER';
      // Not at once, as people are still jumping when a round ends.
      const ready = this.resultsRead;
      if (ready && pad.wasPressed('start')) this.nextRound();
      else if (ready && !pad.wasPressed('back')) this.padFocus.update(this.roundOver.overlay, pad);
      else if (pad.wasPressed('start') && !over) this.togglePause();
      else if (pad.wasPressed('back') && (over || this.paused)) this.exitMatch();
      else if (pad.wasPressed('x') && this.paused) {
        this.openSoundPanel();
        this.padFocus.show(byId('sound-dialog'));
        return;
      } else if (pad.wasPressed('y') && this.canSwitchView) this.switchView();
    }
  }

  /** For a controller, on which someone who is out uses the same button for their power. */
  private get canSwitchView(): boolean {
    const { mySlots } = this;
    return mySlots.length === 1 && this.match?.entrant(mySlots[0])?.riding === true;
  }

  /** Not online, where the others would have to wait. */
  private togglePause(reason = 'Paused'): void {
    if (
      (this.lobby.mode === 'LAN' && !this.lan.isScreen) ||
      !this.match ||
      this.match.phase === 'OVER'
    )
      return;
    this.paused = !this.paused;
    this.lan.host?.setPaused(this.paused);
    this.hud.showNotice(
      this.paused
        ? `${reason} · Start or P to go on, Back or Esc to stop${this.pads.count > 0 ? ', X for settings' : ''}`
        : null,
    );
  }

  private openSoundPanel(): void {
    if (this.match && !this.paused) {
      this.togglePause();
      this.pausedForSound = this.paused;
    }
    this.soundPanel.open();
  }

  // --- Drawing ---

  private readonly showArena = (): void => {
    const arena = this.match?.setup.arena ?? this.lobby.arena;
    if (arena === this.shownArena) return;
    this.shownArena = arena;
    if (this.arenaView) {
      this.stage.scene.remove(this.arenaView.object);
      this.arenaView.dispose();
    }
    this.arenaView = new ArenaView(arena, this.graphics.quality);
    this.stage.scene.add(this.arenaView.object);
    const { planets } = ARENAS[arena];
    this.stage.setArenaScale(planets.length > 1 ? 35 : planets[0].radius);
  };

  private applyQuality(quality: Quality): void {
    document.body.dataset.graphics = quality;
    this.stage.setQuality(quality);
    this.arenaView?.setQuality(quality);
    this.scene?.setQuality(quality);
    this.effects.quality = quality;
    setText(byId('hud-gfx-label'), quality === 'HIGH' ? 'HQ' : 'LOW');
    const label = byId('opt-gfx').querySelector('b');
    if (label) setText(label, quality === 'HIGH' ? 'LOW-POLY+' : 'POTATO');
  }

  private readonly frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const elapsed = Math.max(0, now - this.lastFrame) / 1000;
    this.lastFrame = now;
    this.readPads();
    this.sound.update();
    // Leave the processor to the QR scanner.
    if (!this.match && document.querySelector('#scan-dialog[open]')) return;
    this.fps.count(now);
    const dt = Math.min(elapsed, MAX_FRAME);
    const { match, scene } = this;

    if (match) {
      if (!this.paused) match.advance(dt);
      this.lan.host?.update(dt);
      if (match.phase === 'PLAYING') this.graphics.measure(elapsed);
      const flying = match.entrants.filter((e) => e.alive && e.state.thrusting).length;
      this.sound.setJets(match.phase === 'PLAYING' ? flying : 0);
      if (match.phase === 'PLAYING' && !this.paused) this.playFootsteps(match, dt);
      scene?.update(dt);
      const { mySlots } = this;
      const me = match.entrant(mySlots[0]);
      this.hud.update(match, mySlots.length === 1 ? me : undefined);
      this.tintArena(match);
      if (this.lan.isController) this.phonePad.update(match, this.lan.mySlot);
      if (me) this.touch.showFuel(me.state.fuel, me.state.grounded);
    } else {
      this.arenaView?.tint(null);
      this.orbit.drift(dt, ARENAS[this.lobby.arena].orbitDistance);
      this.previews.render(
        dt,
        this.lobby.slots.map(({ fighter }) => fighter),
        this.graphics.quality,
      );
    }
    this.updateGhostCards();
    this.chaosBanner.update(match);
    keepScreenOn(match !== null || this.lan.state.view !== 'idle');
    // A phone that is a controller has nothing to draw.
    if (match && !scene) return;
    this.updateOrbit(dt);
    this.effects.update(dt);
    this.stage.render(dt, this.fly(dt));
  };

  /** Only of the people at this device: six riders at once would be a drum roll. */
  private playFootsteps(match: Match, dt: number): void {
    for (const slot of this.mySlots) {
      const rider = match.entrant(slot);
      const running = rider?.alive && rider.state.grounded;
      const distance = running ? (this.strides.get(slot) ?? 0) + rider.state.vel.length() * dt : 0;
      if (distance >= FOOTSTEP_DISTANCE) this.sound.footstep();
      this.strides.set(slot, distance % FOOTSTEP_DISTANCE);
    }
  }

  // --- Buttons and keys ---

  private bindButtons(): void {
    onClick('btn-next', () => {
      this.nextRound();
    });
    onClick('btn-restart', () => {
      this.nextRound();
    });
    onClick('btn-to-lobby', () => {
      this.exitMatch();
    });
    onClick('btn-menu', () => {
      this.exitMatch();
    });
    onClick('btn-cam', () => {
      this.switchView();
    });
    onClick('btn-touch-toggle', () => {
      this.touch.nextMode();
      this.lobbyView.render();
      this.updateView();
    });
    for (const id of ['btn-sound', 'opt-sound']) {
      onClick(id, () => {
        this.openSoundPanel();
      });
    }
    for (const id of ['btn-hud-gfx', 'opt-gfx']) {
      onClick(id, () => {
        this.graphics.toggle();
      });
    }

    document.addEventListener('pointerdown', () => {
      this.sound.unlock();
    });
    document.addEventListener('click', ({ target }) => {
      // Otherwise the space bar would press the button again instead of firing the jetpack.
      const button = target instanceof Element ? target.closest('button') : null;
      button?.blur();
    });
    this.keyboard.onPress = (code) => {
      this.sound.unlock();
      this.press(code);
    };
  }

  private press(code: string): void {
    if (!this.match) return;
    switch (code) {
      case 'KeyV':
        this.switchView();
        break;
      case 'KeyR':
        this.nextRound();
        break;
      case 'KeyP':
        this.togglePause();
        break;
      case 'Escape':
        this.exitMatch();
        break;
      case 'Space':
      case 'Enter':
        if (this.match.phase === 'OVER') this.nextRound();
        break;
    }
  }

  /** Back to the lobby. For a guest, that means leaving the room. */
  private exitMatch(): void {
    if (this.lan.guest) this.lan.leave();
    else this.showLobby();
  }
}
