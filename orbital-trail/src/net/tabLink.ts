import { JoinError, type Link } from './link';
import { randomId } from './randomId';

/** Connects windows of the same browser without any network. Handy for trying LAN mode alone. */
interface Frame {
  from: string;
  to: string;
  kind: 'knock' | 'accept' | 'data' | 'close';
  data?: string;
}

const HOST = 'host';
const KNOCK_TIMEOUT_MS = 250;

function openChannel(code: string): BroadcastChannel {
  return new BroadcastChannel(`orbital-trail-${code}`);
}

class TabLink implements Link {
  onMessage: Link['onMessage'] = () => undefined;
  onClose: Link['onClose'] = () => undefined;
  private closed = false;

  constructor(
    private readonly channel: BroadcastChannel,
    private readonly from: string,
    private readonly to: string,
    private readonly dispose: () => void,
  ) {}

  send(data: string): void {
    this.post('data', data);
  }

  close(): void {
    if (this.closed) return;
    this.post('close');
    this.closed = true;
    this.dispose();
  }

  receive(frame: Frame): void {
    if (this.closed) return;
    if (frame.kind === 'data') this.onMessage(frame.data ?? '');
    if (frame.kind === 'close') {
      this.closed = true;
      this.dispose();
      this.onClose();
    }
  }

  private post(kind: Frame['kind'], data?: string): void {
    if (this.closed) return;
    this.channel.postMessage({ from: this.from, to: this.to, kind, data } satisfies Frame);
  }
}

/** Accepts other windows until the returned function is called. */
export function hostTabs(code: string, onLink: (link: Link) => void): () => void {
  const channel = openChannel(code);
  const links = new Map<string, TabLink>();
  channel.onmessage = ({ data: frame }: MessageEvent<Frame>) => {
    if (frame.to !== HOST) return;
    if (frame.kind === 'knock') {
      const link = new TabLink(channel, HOST, frame.from, () => links.delete(frame.from));
      links.set(frame.from, link);
      channel.postMessage({ from: HOST, to: frame.from, kind: 'accept' } satisfies Frame);
      onLink(link);
    } else {
      links.get(frame.from)?.receive(frame);
    }
  };
  return () => {
    channel.close();
  };
}

export function joinTab(code: string): Promise<Link> {
  return new Promise((resolve, reject) => {
    const channel = openChannel(code);
    const id = randomId();
    const link = new TabLink(channel, id, HOST, () => {
      channel.close();
    });
    const timeout = setTimeout(() => {
      channel.close();
      reject(new JoinError('not-found'));
    }, KNOCK_TIMEOUT_MS);
    channel.onmessage = ({ data: frame }: MessageEvent<Frame>) => {
      if (frame.to !== id) return;
      if (frame.kind === 'accept') {
        clearTimeout(timeout);
        resolve(link);
      } else {
        link.receive(frame);
      }
    };
    channel.postMessage({ from: id, to: HOST, kind: 'knock' } satisfies Frame);
  });
}
