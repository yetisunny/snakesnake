import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GHOST_CHARGE_SECONDS } from '../src/config/ghosts';
import { ITEM_HEIGHT } from '../src/config/powerUps';
import { TICK } from '../src/config/tuning';
import { Lobby } from '../src/lobby/lobby';
import { GuestSession, type GuestOptions, type GuestStatus } from '../src/net/guestSession';
import { HostSession } from '../src/net/hostSession';
import { JoinError, type Link } from '../src/net/link';
import { decodeGuestMessage, decodeHostMessage } from '../src/net/protocol';
import type { RemoteMatch } from '../src/net/remoteMatch';
import { PATHS } from '../src/sim/entrant';
import { LocalMatch, type Controller } from '../src/sim/localMatch';
import type { MatchEvent } from '../src/sim/match';
import { NEUTRAL_INPUT, type RiderInput } from '../src/sim/rider';

/** Two ends of a pretend network cable with delay and lost messages on the fast lane. */
function cable(delayMs: number, loss: number): [Link, Link, () => void] {
  let cut = false;
  const make = (): Link => ({
    send: () => undefined,
    close: () => undefined,
    onMessage: () => undefined,
    onClose: () => undefined,
  });
  const [a, b] = [make(), make()];
  for (const [from, to] of [
    [a, b],
    [b, a],
  ]) {
    from.send = (data, lane) => {
      if (cut || (lane === 'fast' && Math.random() < loss)) return;
      setTimeout(() => {
        if (!cut) to.onMessage(data);
      }, delayMs);
    };
    from.close = () =>
      setTimeout(() => {
        if (!cut) to.onClose();
        cut = true;
      }, delayMs);
  }
  return [a, b, () => (cut = true)];
}

class World {
  readonly hostLobby = new Lobby();
  readonly host: HostSession;
  readonly statuses: GuestStatus['state'][] = [];
  readonly guestEvents: MatchEvent[] = [];
  readonly guest: GuestSession;
  hostMatch: LocalMatch | null = null;
  guestMatch: RemoteMatch | null = null;
  guestInput: RiderInput = NEUTRAL_INPUT;
  hostReachable = true;
  cutCable: () => void = () => undefined;

  constructor(
    readonly delayMs = 20,
    readonly loss = 0,
    options: Partial<GuestOptions> = {},
  ) {
    this.hostLobby.setMode('LAN', 'HOST');
    this.host = new HostSession(this.hostLobby);
    this.guest = new GuestSession({
      connect: () => {
        if (!this.hostReachable) return Promise.reject(new JoinError('not-found'));
        const [hostEnd, guestEnd, cut] = cable(this.delayMs, this.loss);
        this.cutCable = cut;
        this.host.accept(hostEnd);
        return Promise.resolve(guestEnd);
      },
      canReconnect: true,
      token: 'secret-token',
      profile: { name: 'Ana', fighter: 1, ready: false },
      onStatus: ({ state }) => this.statuses.push(state),
      onLobby: () => undefined,
      onStart: (match) => {
        this.guestMatch = match;
        match.onEvent = (event) => this.guestEvents.push(event);
      },
      onEnd: () => (this.guestMatch = null),
      onPause: () => undefined,
      onPing: () => undefined,
      readInput: () => this.guestInput,
      ...options,
    });
  }

  start(hostController: Controller = { sample: () => NEUTRAL_INPUT }): LocalMatch {
    const match = new LocalMatch(this.hostLobby.roundSetup(1), (slot) =>
      slot === 0 ? hostController : this.host.controllerFor(slot),
    );
    match.onEvent = (event) => {
      this.host.relay(event);
    };
    this.hostMatch = match;
    this.host.startMatch(match);
    return match;
  }

  async run(seconds: number, eachFrame: () => void = () => undefined): Promise<void> {
    for (let t = 0; t < seconds; t += TICK) {
      await vi.advanceTimersByTimeAsync(1000 * TICK);
      this.hostMatch?.advance(TICK);
      this.host.update(TICK);
      this.guestMatch?.advance(TICK);
      eachFrame();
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

describe('LAN lobby', () => {
  it('seats a guest and shows their profile', async () => {
    const world = new World();
    await world.run(0.5);
    expect(world.statuses).toEqual(['connecting', 'joined']);
    expect(world.guest.mySlot).toBe(1);
    expect(world.hostLobby.slots[1]).toMatchObject({ role: 'REMOTE', name: 'Ana', fighter: 1 });

    world.guest.updateProfile({ ready: true, name: '  a very long name  ' });
    await world.run(0.2);
    expect(world.hostLobby.slots[1]).toMatchObject({ ready: true, name: 'a very lon' });
  });

  it('frees the seat when the guest leaves', async () => {
    const world = new World();
    await world.run(0.5);
    world.guest.leave();
    await world.run(0.2);
    expect(world.hostLobby.slots[1].role).toBe('OPEN');
  });

  it('turns guests away when no slot is open', async () => {
    const statuses: GuestStatus[] = [];
    const world = new World(20, 0, { onStatus: (status) => statuses.push(status) });
    for (const slot of world.hostLobby.slots.slice(1)) slot.role = 'AI';
    await world.run(0.5);
    expect(statuses.at(-1)).toEqual({ state: 'closed', reason: 'full' });
  });

  it('keeps the seat during a short loss of connection', async () => {
    const world = new World();
    await world.run(0.5);
    world.cutCable();
    world.hostReachable = false;
    await world.run(9);
    expect(world.hostLobby.slots[1]).toMatchObject({ role: 'REMOTE', online: false });
    world.hostReachable = true;
    await world.run(3);
    expect(world.statuses.at(-1)).toBe('joined');
    expect(world.hostLobby.slots[1]).toMatchObject({ role: 'REMOTE', online: true });
  });

  it('gives the seat away when the guest stays gone', async () => {
    const world = new World();
    await world.run(0.5);
    world.cutCable();
    world.hostReachable = false;
    await world.run(45);
    expect(world.hostLobby.slots[1].role).toBe('OPEN');
    expect(world.statuses.at(-1)).toBe('closed');
  });
});

describe('LAN match', () => {
  /** Wiggles, jumps and flies, without staying on one course for long. */
  function wander(world: World): () => void {
    let frame = 0;
    return () => {
      frame++;
      world.guestInput = {
        ...NEUTRAL_INPUT,
        steer: Math.sin(frame / 25),
        jumpPressed: frame % 80 === 0,
        jumpHeld: frame % 80 < 10,
        jetHeld: frame % 200 > 180,
      };
    };
  }

  it.each([
    { delayMs: 5, loss: 0 },
    { delayMs: 40, loss: 0.1 },
    { delayMs: 100, loss: 0.2 },
  ])('predicts the guest correctly with $delayMs ms delay and $loss loss', async (network) => {
    const world = new World(network.delayMs, network.loss);
    await world.run(1);
    world.start();
    let biggestJump = 0;
    const last = { x: 0, y: 0, z: 0, set: false };
    const move = wander(world);
    await world.run(6, () => {
      move();
      const pose = world.guestMatch?.entrant(1)?.pose.pos;
      if (!pose) return;
      if (last.set) biggestJump = Math.max(biggestJump, pose.distanceTo(last));
      Object.assign(last, { x: pose.x, y: pose.y, z: pose.z, set: true });
    });

    const mine = world.guestMatch?.entrant(1);
    const truth = world.hostMatch?.entrant(1);
    expect(mine?.alive).toBe(true);
    expect(truth?.alive).toBe(true);
    // The guest sees itself ahead of the host by the travel time of its inputs, and no more.
    const speed = 20;
    const lead = speed * ((network.delayMs / 1000) * 2 + 0.15);
    expect(mine?.state.pos.distanceTo(truth?.state.pos ?? { x: 0, y: 0, z: 0 })).toBeLessThan(lead);
    // It moves without visible jumps: a fast rider covers about 0.4 units in one frame.
    expect(biggestJump).toBeLessThan(0.9);
  });

  it('draws complete trails even when fast messages get lost', async () => {
    const world = new World(30, 0.3);
    await world.run(1);
    world.start();
    await world.run(5, wander(world));
    for (const slot of [0, 1]) {
      const sent = world.hostMatch?.entrant(slot)?.trail.points ?? [];
      const shown = world.guestMatch?.entrant(slot)?.trail.points ?? [];
      expect(shown.length).toBeGreaterThan(sent.length - 12);
      shown.forEach((point, i) => {
        expect(point.pos.distanceTo(sent[i].pos)).toBeLessThan(0.01);
      });
    }
  });

  it('passes on the end of the round', async () => {
    const world = new World();
    await world.run(1);
    world.hostLobby.arena = 'TINY';
    world.start();
    await world.run(40);
    expect(world.hostMatch?.phase).toBe('OVER');
    expect(world.guestMatch?.phase).toBe('OVER');
    const winner = world.hostMatch?.survivors.map((e) => e.slot);
    expect(world.guestMatch?.survivors.map((e) => e.slot)).toEqual(winner);
    expect(world.guestEvents.map((e) => e.kind)).toContain('finish');
    expect(world.hostMatch?.awards.length).toBeGreaterThan(0);
    expect(world.guestMatch?.awards).toEqual(world.hostMatch?.awards);
  });

  it('shows power-ups to guests, and their effect on the guest', async () => {
    const world = new World(40);
    world.hostLobby.arena = 'BINARY';
    world.hostLobby.rules.ownTrail = 'SAFE';
    await world.run(1);
    const match = world.start();
    await world.run(4);
    const mine = match.entrants[1].state;
    const pos = mine.pos.clone().addScaledVector(mine.up, ITEM_HEIGHT);
    match.items.set(99, { id: 99, power: 'BOOST', pos: pos.toArray(), until: 99 });
    await world.run(0.5);
    expect(world.guestEvents).toContainEqual({ kind: 'pickup', slot: 1, id: 99, power: 'BOOST' });
    expect(world.guestMatch?.entrant(1)?.state.boost).toBeGreaterThan(0);
    await world.run(6);
    expect(match.items.size).toBeGreaterThan(0);
    expect([...(world.guestMatch?.items.keys() ?? [])]).toEqual([...match.items.keys()]);
  });

  /** A round of three that goes on without the guest, who is out and may choose. */
  async function guestIsOut() {
    const world = new World(40);
    world.hostLobby.arena = 'CLUSTER';
    world.hostLobby.rules.ownTrail = 'SAFE';
    world.hostLobby.slots[2].role = 'AI';
    await world.run(1);
    const match = world.start();
    await world.run(3);
    const guest = match.entrants[1];
    guest.crash(match.clock);
    match.onEvent({ kind: 'crash', slot: 1, by: null, text: 'Out', act: 0 });
    guest.since -= GHOST_CHARGE_SECONDS;
    await world.run(0.5);
    const mine = world.guestMatch?.entrant(1);
    if (!mine) throw new Error('The guest has no rider');
    expect(guest.power).not.toBeNull();
    expect(mine).toMatchObject({ alive: false, ghost: false, power: guest.power });
    const press = async (input: Partial<RiderInput>) => {
      world.guestInput = { ...NEUTRAL_INPUT, ...input };
      await world.run(0.05);
      world.guestInput = NEUTRAL_INPUT;
      await world.run(0.4);
    };
    return { world, match, guest, mine, press };
  }

  it('lets a guest who is out ride as a ghost', async () => {
    const { world, guest, mine, press } = await guestIsOut();
    await press({ jumpPressed: true });
    expect(guest.ghost).toBe(true);
    expect(mine).toMatchObject({ alive: false, ghost: true, power: null });
    const start = mine.pose.pos.clone();
    await world.run(1);
    expect(mine.pose.pos.distanceTo(start)).toBeGreaterThan(5);
    expect(mine.state.pos.distanceTo(guest.state.pos)).toBeLessThan(6);
    await world.run(2);
    expect(mine.paths[PATHS.GHOST].points.length).toBeGreaterThan(0);
  });

  it('lets a guest who is out use a power instead', async () => {
    const { world, match, mine, press } = await guestIsOut();
    await press({ powerPressed: true });
    expect(match.chaos.size).toBe(1);
    expect(world.guestMatch?.chaos).toEqual(match.chaos);
    expect(mine).toMatchObject({ ghost: false, spent: true, power: null });
  });

  it('lets a guest return to a running round with all trails', async () => {
    const world = new World();
    // Each rider has a planet to themselves, so nobody crashes in the meantime.
    world.hostLobby.arena = 'BINARY';
    world.hostLobby.rules.ownTrail = 'SAFE';
    await world.run(1);
    world.start();
    await world.run(4);
    world.cutCable();
    await world.run(12);
    expect(world.statuses.at(-1)).toBe('joined');
    expect(world.guestMatch?.phase).toBe('PLAYING');
    const sent = world.hostMatch?.entrant(0)?.trail.points ?? [];
    const shown = world.guestMatch?.entrant(0)?.trail.points ?? [];
    expect(shown.length).toBeGreaterThan(sent.length - 12);
    expect(shown[50].pos.distanceTo(sent[50].pos)).toBeLessThan(0.01);
  });
});

describe('messages', () => {
  it('ignores anything malformed', () => {
    for (const raw of [
      '',
      'null',
      '[]',
      '{"t":"constructor"}',
      '{"t":"welcome","slot":9}',
      '{"t":"welcome"}',
      '{"t":"snapshot","snapshot":{"round":1,"time":0,"acks":[],"riders":[[0,1]]}}',
      '{"t":"event","round":1,"time":0,"event":{"kind":"crash","slot":"<b>"}}',
    ]) {
      expect(decodeHostMessage(raw)).toBeNull();
    }
    expect(decodeGuestMessage('{"t":"input","round":1,"seq":1,"inputs":["1"]}')).toBeNull();
    expect(decodeGuestMessage('{"t":"bye"}')).toEqual({ t: 'bye' });
  });
});
