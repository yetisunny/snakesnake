import { Peer, type DataConnection, type PeerJSOption } from 'peerjs';
import { CLOSE_DELAY_MS, JoinError, type Lane, type Link } from './link';
import { iceServers } from './relay';

/**
 * Connects devices by room code. A small public server introduces the two devices to each other;
 * after that, the game data goes directly between them.
 */
const ROOM_PREFIX = 'orbital-trail-2-';
const JOIN_TIMEOUT_MS = 12_000;
const RETRY_MS = 3_000;
/** Any number works as long as both sides use the same one. */
const FAST_LANE_ID = 101;

class OnlineLink implements Link {
  onMessage: Link['onMessage'] = () => undefined;
  onClose: Link['onClose'] = () => undefined;
  private fast: RTCDataChannel | null = null;
  private closed = false;

  constructor(
    private readonly connection: DataConnection,
    private readonly dispose: () => void = () => undefined,
  ) {
    connection.on('data', (data) => {
      if (typeof data === 'string') this.onMessage(data);
    });
    connection.on('open', () => {
      this.fast = openFastLane(connection.peerConnection);
      this.fast.onmessage = ({ data }) => {
        if (typeof data === 'string') this.onMessage(data);
      };
    });
    const ended = () => {
      if (this.closed) return;
      this.closed = true;
      this.dispose();
      this.onClose();
    };
    connection.on('close', ended);
    connection.on('error', ended);
  }

  send(data: string, lane: Lane = 'reliable'): void {
    if (this.closed) return;
    if (lane === 'fast' && this.fast?.readyState === 'open') this.fast.send(data);
    else if (this.connection.open) void this.connection.send(data);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    setTimeout(() => {
      this.connection.close();
      this.dispose();
    }, CLOSE_DELAY_MS);
  }
}

function openFastLane(connection: RTCPeerConnection): RTCDataChannel {
  return connection.createDataChannel('fast', {
    negotiated: true,
    id: FAST_LANE_ID,
    ordered: false,
    maxRetransmits: 0,
  });
}

/** Uses PeerJS's public server unless the build sets VITE_PEER_SERVER to the URL of another one. */
function openPeer(servers: RTCIceServer[], id?: string): Peer {
  // Replaces PeerJS's own list, whose relay servers no longer exist.
  const options: PeerJSOption = { config: { iceServers: servers } };
  const server = import.meta.env.VITE_PEER_SERVER as string | undefined;
  if (server) {
    const { hostname, port, pathname, protocol } = new URL(server);
    options.secure = protocol === 'https:';
    options.host = hostname;
    options.port = Number(port) || (options.secure ? 443 : 80);
    options.path = pathname;
  }
  // PeerJS types its options as a class, but doesn't export that class.
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment, @typescript-eslint/no-unsafe-enum-assignment
  return id ? new Peer(id, options) : new Peer(options);
}

export type RoomStatus = 'connecting' | 'live' | 'offline';

export interface OnlineHostHandlers {
  onLink: (link: Link) => void;
  onStatus: (status: RoomStatus) => void;
  /** Someone else is using this room code. */
  onCodeTaken: () => void;
}

/** Keeps a room reachable until the returned function is called, retrying after network trouble. */
export function hostOnline(code: string, handlers: OnlineHostHandlers): () => void {
  let peer: Peer | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  /** `stopped` can change while waiting, which TypeScript can't see. */
  const isStopped = () => stopped;

  const open = async () => {
    handlers.onStatus('connecting');
    const servers = await iceServers();
    if (isStopped()) return;
    const opened = openPeer(servers, ROOM_PREFIX + code);
    peer = opened;
    opened.on('open', () => {
      handlers.onStatus('live');
    });
    opened.on('connection', (connection) => {
      handlers.onLink(new OnlineLink(connection));
    });
    opened.on('disconnected', retryLater);
    opened.on('error', (error) => {
      if (error.type === 'unavailable-id') handlers.onCodeTaken();
      else if (opened.destroyed || opened.disconnected) retryLater();
    });
  };

  const retryLater = () => {
    if (stopped) return;
    handlers.onStatus('offline');
    clearTimeout(retry);
    retry = setTimeout(() => {
      // Reconnecting keeps the guests who are already in; a destroyed peer has none left.
      if (peer?.destroyed) void open();
      else if (peer?.disconnected) peer.reconnect();
    }, RETRY_MS);
  };

  void open();
  return () => {
    stopped = true;
    clearTimeout(retry);
    setTimeout(() => {
      peer?.destroy();
    }, CLOSE_DELAY_MS);
  };
}

export async function joinOnline(code: string): Promise<Link> {
  const servers = await iceServers();
  return new Promise((resolve, reject) => {
    const peer = openPeer(servers);
    const fail = (error: JoinError) => {
      clearTimeout(timeout);
      peer.destroy();
      reject(error);
    };
    const timeout = setTimeout(() => {
      fail(new JoinError('timeout'));
    }, JOIN_TIMEOUT_MS);

    peer.on('open', () => {
      const connection = peer.connect(ROOM_PREFIX + code, { reliable: true, serialization: 'raw' });
      const link = new OnlineLink(connection, () => {
        peer.destroy();
      });
      connection.on('open', () => {
        clearTimeout(timeout);
        resolve(link);
      });
    });
    peer.on('error', (error) => {
      fail(new JoinError(error.type === 'peer-unavailable' ? 'not-found' : 'offline'));
    });
  });
}
