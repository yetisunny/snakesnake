import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TICK } from '../src/config/tuning';
import { captainOf, Lobby } from '../src/lobby/lobby';
import { GuestSession, type LeaveReason } from '../src/net/guestSession';
import { HostSession } from '../src/net/hostSession';
import { JoinError, type Link } from '../src/net/link';
import type { RemoteMatch } from '../src/net/remoteMatch';
import { splitAreas } from '../src/render/splitScreen';
import { LocalMatch } from '../src/sim/localMatch';
import { NEUTRAL_INPUT, type RiderInput } from '../src/sim/rider';

/** Two ends of a pretend cable. */
function cable(): [Link, Link] {
  const make = (): Link => ({
    send: () => undefined,
    close: () => undefined,
    onMessage: () => undefined,
    onClose: () => undefined,
  });
  const [a, b] = [make(), make()];
  const connect = (from: Link, to: Link) => {
    from.send = (data) =>
      setTimeout(() => {
        to.onMessage(data);
      }, 5);
    from.close = () =>
      setTimeout(() => {
        to.onClose();
      }, 5);
  };
  connect(a, b);
  connect(b, a);
  return [a, b];
}

class Phone {
  match: RemoteMatch | null = null;
  paused = false;
  lobby = new Lobby();
  input: RiderInput = NEUTRAL_INPUT;
  problem: LeaveReason | null = null;
  readonly session: GuestSession;

  constructor(host: HostSession, name: string) {
    let isOpen = true;
    this.session = new GuestSession({
      connect: () => {
        if (!isOpen) return Promise.reject(new JoinError('not-found'));
        isOpen = false;
        const [far, near] = cable();
        host.accept(far);
        return Promise.resolve(near);
      },
      canReconnect: true,
      token: name,
      profile: { name, fighter: 0, ready: false },
      onStatus: (status) => {
        if (status.state === 'closed') this.problem = status.reason;
      },
      onLobby: (snapshot) => {
        this.lobby.restore(snapshot);
      },
      onStart: (match) => (this.match = match),
      onEnd: () => (this.match = null),
      onPause: (paused) => (this.paused = paused),
      onPing: () => undefined,
      readInput: () => this.input,
    });
  }
}

class Party {
  readonly lobby = new Lobby();
  readonly host: HostSession;
  readonly phones: Phone[] = [];
  match: LocalMatch | null = null;
  goes = 0;

  constructor() {
    this.lobby.setMode('LAN', null);
    this.host = new HostSession(this.lobby);
    this.host.onGo = () => this.goes++;
  }

  async join(...names: string[]): Promise<void> {
    for (const name of names) {
      this.phones.push(new Phone(this.host, name));
      await this.run(0.1);
    }
  }

  start(): LocalMatch {
    const match = new LocalMatch(this.lobby.roundSetup(1), (slot) => this.host.controllerFor(slot));
    match.onEvent = (event) => {
      this.host.relay(event);
    };
    this.match = match;
    this.host.startMatch(match);
    return match;
  }

  async run(seconds: number): Promise<void> {
    for (let t = 0; t < seconds; t += TICK) {
      await vi.advanceTimersByTimeAsync(1000 * TICK);
      this.match?.advance(TICK);
      this.host.update(TICK);
      for (const phone of this.phones) phone.match?.advance(TICK);
    }
  }
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'],
  });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('a big screen with phones', () => {
  it('has a place for six phones, and none for itself', async () => {
    const party = new Party();
    await party.join('Ana', 'Bo', 'Cas', 'Dee', 'Eli', 'Fay', 'Gus');
    expect(party.lobby.slots.map(({ name }) => name)).toEqual([
      'Ana',
      'Bo',
      'Cas',
      'Dee',
      'Eli',
      'Fay',
    ]);
    expect(party.phones[0].lobby.party).toBe(true);
    expect(party.phones[6].problem).toBe('full');
  });

  it('lets every phone steer its own rider', async () => {
    const party = new Party();
    await party.join('Ana', 'Bo');
    const match = party.start();
    for (const entrant of match.entrants) entrant.isSafe = () => true;
    await party.run(2.5);
    expect(match.phase).toBe('PLAYING');
    party.phones[0].input = { ...NEUTRAL_INPUT, steer: 1 };
    party.phones[1].input = { ...NEUTRAL_INPUT, jumpHeld: true, jumpPressed: true };
    await party.run(0.3);
    expect(match.entrants[0].state.steer).toBeGreaterThan(0.5);
    expect(match.entrants[0].state.grounded).toBe(true);
    expect(match.entrants[1].state.steer).toBe(0);
    expect(match.entrants[1].state.grounded).toBe(false);
    // The phone shows its own fuel, but gets no trails, as it doesn't draw any.
    const fuel = party.phones[1].match?.entrant(1)?.state.fuel ?? 0;
    expect(Math.abs(fuel - match.entrants[1].state.fuel)).toBeLessThan(5);
    expect(party.phones[0].match?.entrant(1)?.paths[0].points.length).toBeLessThan(3);
  });

  it('listens only to the captain, and to the next one when they leave', async () => {
    const party = new Party();
    await party.join('Ana', 'Bo');
    const [ana, bo] = party.phones;
    bo.session.go();
    bo.session.choose({ arena: 'GIANT', target: 50 });
    await party.run(0.1);
    expect(party.goes).toBe(0);
    expect(party.lobby.arena).toBe('MEDIUM');

    ana.session.choose({ arena: 'TINY', target: 15 });
    ana.session.go();
    await party.run(0.1);
    expect(party.goes).toBe(1);
    expect(party.lobby).toMatchObject({ arena: 'TINY', rules: { target: 15 } });
    expect(bo.lobby.arena).toBe('TINY');

    ana.session.leave();
    await party.run(0.1);
    expect(captainOf(bo.lobby.slots)).toBe(1);
    bo.session.go();
    await party.run(0.1);
    expect(party.goes).toBe(2);
  });

  it('lets someone in during a round, who plays from the next one', async () => {
    const party = new Party();
    await party.join('Ana', 'Bo');
    const match = party.start();
    for (const entrant of match.entrants) entrant.isSafe = () => true;
    await party.run(3);
    await party.join('Cas');
    const late = party.phones[2];
    await party.run(0.5);
    expect(late.match?.entrant(late.session.mySlot)).toBeUndefined();
    expect(party.lobby.roundSetup(2).entrants).toHaveLength(3);
  });

  it('shares a pause, also with who comes in later and in the next match', async () => {
    const party = new Party();
    await party.join('Ana', 'Bo');
    party.start();
    await party.run(4);
    party.host.setPaused(true);
    await party.join('Cas');
    expect(party.phones.map(({ paused }) => paused)).toEqual([true, true, true]);

    party.host.endMatch();
    party.start();
    for (const phone of party.phones) phone.paused = false;
    party.host.setPaused(true);
    await party.run(0.1);
    expect(party.phones.map(({ paused }) => paused)).toEqual([true, true, true]);
  });

  it('frees the place of someone who left, before the next round', async () => {
    const party = new Party();
    await party.join('Ana', 'Bo', 'Cas');
    party.start();
    await party.run(1);
    party.phones[1].session.leave();
    await party.run(0.1);
    // A bot finishes the round for them.
    expect(party.lobby.slots[1].role).toBe('REMOTE');
    party.host.releaseGone();
    expect(party.lobby.slots.map(({ role }) => role).slice(0, 3)).toEqual([
      'REMOTE',
      'OPEN',
      'REMOTE',
    ]);
  });
});

describe('splitAreas', () => {
  it.each([1, 2, 3, 4, 5, 6])('covers the screen without overlap for %i', (people) => {
    const areas = splitAreas(people);
    expect(areas.length).toBeGreaterThanOrEqual(people);
    expect(areas.reduce((sum, [, , w, h]) => sum + w * h, 0)).toBeCloseTo(1);
    // The first person is at the top left.
    expect(areas[0][0]).toBe(0);
    expect(areas[0][1] + areas[0][3]).toBeCloseTo(1);
    expect(new Set(areas.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`)).size).toBe(
      areas.length,
    );
  });
});
