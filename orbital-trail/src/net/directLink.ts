import { packDescription, unpackDescription } from './directCode';
import { CLOSE_DELAY_MS, type Lane, type Link } from './link';

/**
 * Connects two devices on the same network without any server: the host shows an invite code, the
 * guest answers with a reply code, and each travels by QR scan or copy and paste.
 */
const ICE: RTCConfiguration = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
const GATHER_TIMEOUT_MS = 1_500;

class DirectLink implements Link {
  onMessage: Link['onMessage'] = () => undefined;
  onClose: Link['onClose'] = () => undefined;
  private closed = false;

  constructor(
    private readonly connection: RTCPeerConnection,
    private readonly lanes: Record<Lane, RTCDataChannel>,
  ) {
    for (const channel of Object.values(lanes)) {
      channel.onmessage = ({ data }) => {
        if (typeof data === 'string') this.onMessage(data);
      };
    }
    lanes.reliable.onclose = () => {
      if (this.closed) return;
      this.closed = true;
      connection.close();
      this.onClose();
    };
  }

  send(data: string, lane: Lane = 'reliable'): void {
    if (this.lanes[lane].readyState === 'open') this.lanes[lane].send(data);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    setTimeout(() => {
      this.connection.close();
    }, CLOSE_DELAY_MS);
  }
}

interface Pairing {
  /** Text for the other device. */
  code: string;
  /** Resolves once the two devices are connected. */
  link: Promise<Link>;
}

export interface Invite extends Pairing {
  accept: (replyCode: string) => Promise<void>;
}

export async function createInvite(): Promise<Invite> {
  const { connection, link } = prepare();
  await connection.setLocalDescription(await connection.createOffer());
  return {
    code: await describe(connection),
    link,
    accept: (replyCode) => connection.setRemoteDescription(unpackDescription(replyCode)),
  };
}

export async function answerInvite(inviteCode: string): Promise<Pairing> {
  const { connection, link } = prepare();
  await connection.setRemoteDescription(unpackDescription(inviteCode));
  await connection.setLocalDescription(await connection.createAnswer());
  return { code: await describe(connection), link };
}

function prepare(): { connection: RTCPeerConnection; link: Promise<Link> } {
  const connection = new RTCPeerConnection(ICE);
  // Both sides open the same two channels, so neither has to wait for the other's.
  const reliable = connection.createDataChannel('reliable', { negotiated: true, id: 0 });
  const fast = connection.createDataChannel('fast', {
    negotiated: true,
    id: 1,
    ordered: false,
    maxRetransmits: 0,
  });
  const direct = new DirectLink(connection, { reliable, fast });
  const link = new Promise<Link>((resolve) => {
    reliable.onopen = () => {
      resolve(direct);
    };
  });
  return { connection, link };
}

/** Waits until the browser has listed the ways to reach this device, then packs them. */
async function describe(connection: RTCPeerConnection): Promise<string> {
  await new Promise<void>((resolve) => {
    if (connection.iceGatheringState === 'complete') {
      resolve();
      return;
    }
    setTimeout(resolve, GATHER_TIMEOUT_MS);
    connection.onicegatheringstatechange = () => {
      if (connection.iceGatheringState === 'complete') resolve();
    };
  });
  if (!connection.localDescription) throw new Error('No connection description');
  return packDescription(connection.localDescription);
}
