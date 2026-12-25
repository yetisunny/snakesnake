/**
 * Squeezes the technical description of a WebRTC connection into a text short enough for a QR
 * code: `O1|user|password|fingerprint|setup+mid|port|candidates` (`A1` for the reply).
 */
type Candidate = readonly [ip: string, port: number, type: 'host' | 'srflx' | 'relay'];

const SETUP_CODES = { actpass: 'p', active: 'a', passive: 'v' } as const;
const TYPE_CODES = { host: 'h', srflx: 's', relay: 'r' } as const;
const MAX_CANDIDATES = 4;
const IPV4 = /^(\d{1,3}\.){3}\d{1,3}$/;

export function isDirectCode(text: string): boolean {
  return /^[OA]1\|/.test(text.trim());
}

export function packDescription({ type, sdp }: RTCSessionDescriptionInit): string {
  const field = (pattern: RegExp) => pattern.exec(sdp ?? '')?.[1];
  const user = field(/a=ice-ufrag:(\S+)/);
  const password = field(/a=ice-pwd:(\S+)/);
  const fingerprint = field(/a=fingerprint:sha-256 ([0-9A-F:]+)/i);
  if (!user || !password || !fingerprint) throw new Error('Unexpected connection description');

  const setup = (field(/a=setup:(\w+)/) ?? 'actpass') as keyof typeof SETUP_CODES;
  const port = field(/a=sctp-port:(\d+)/) ?? '5000';
  return [
    type === 'offer' ? 'O1' : 'A1',
    user,
    password,
    toBase64(fingerprint.split(':').map((h) => parseInt(h, 16))),
    SETUP_CODES[setup] + (field(/a=mid:(\S+)/) ?? '0'),
    port === '5000' ? '' : port,
    bestCandidates(sdp ?? '')
      .map(packCandidate)
      .join(','),
  ].join('|');
}

export function unpackDescription(code: string): RTCSessionDescriptionInit {
  const parts = code.trim().split('|');
  if (!isDirectCode(code) || parts.length !== 7) throw new Error('Not a connection code');
  const [kind, user, password, print, setupAndMid, port, candidates] = parts;
  // These values end up in a text format where a line break would start a new instruction.
  if (/\s/.test(code.trim())) throw new Error('Not a connection code');
  const fingerprint = fromBase64(print);
  if (fingerprint.length !== 32) throw new Error('Damaged connection code');

  const setup = keyFor(SETUP_CODES, setupAndMid[0]);
  const mid = setupAndMid.slice(1) || '0';
  const hex = fingerprint.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(':');
  const lines = [
    'v=0',
    'o=- 1 2 IN IP4 127.0.0.1',
    's=-',
    't=0 0',
    `a=group:BUNDLE ${mid}`,
    'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
    'c=IN IP4 0.0.0.0',
    `a=ice-ufrag:${user}`,
    `a=ice-pwd:${password}`,
    `a=fingerprint:sha-256 ${hex}`,
    `a=setup:${setup}`,
    `a=mid:${mid}`,
    `a=sctp-port:${port || '5000'}`,
    'a=max-message-size:262144',
    ...candidates.split(',').filter(Boolean).map(candidateLine),
  ];
  return { type: kind === 'O1' ? 'offer' : 'answer', sdp: lines.join('\r\n') + '\r\n' };
}

/** Local network addresses first, because that is what this mode is for. */
function bestCandidates(sdp: string): Candidate[] {
  const pattern = /a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (host|srflx|relay)/gi;
  const found = new Map<string, Candidate>();
  for (const [, ip, port, type] of sdp.matchAll(pattern)) {
    found.set(`${ip}:${port}`, [ip, Number(port), type.toLowerCase() as Candidate[2]]);
  }
  const rank = ([ip, , type]: Candidate) => {
    if (type === 'host') return IPV4.test(ip) ? 0 : ip.endsWith('.local') ? 1 : 3;
    return IPV4.test(ip) ? 2 : 4;
  };
  return [...found.values()].sort((a, b) => rank(a) - rank(b)).slice(0, MAX_CANDIDATES);
}

function packCandidate([ip, port, type]: Candidate): string {
  if (!IPV4.test(ip)) return `${TYPE_CODES[type]}[${ip}]:${port}`;
  return TYPE_CODES[type] + toBase64([...ip.split('.').map(Number), port >> 8, port & 255]);
}

function candidateLine(token: string, index: number): string {
  const type = keyFor(TYPE_CODES, token[0]);
  let ip: string;
  let port: string | number;
  const named = /^\[([^\]]+)\]:(\d+)$/.exec(token.slice(1));
  if (named) {
    [, ip, port] = named;
  } else {
    const bytes = fromBase64(token.slice(1));
    if (bytes.length !== 6) throw new Error('Damaged connection code');
    ip = bytes.slice(0, 4).join('.');
    port = bytes[4] * 256 + bytes[5];
  }
  const priority = (type === 'host' ? 2122260223 : 1686052607) - index;
  const related = type === 'host' ? '' : ' raddr 0.0.0.0 rport 0';
  return `a=candidate:${index + 1} 1 udp ${priority} ${ip} ${port} typ ${type}${related}`;
}

function keyFor(codes: Readonly<Record<string, string>>, code: string | undefined): string {
  const key = Object.keys(codes).find((k) => codes[k] === code);
  if (!key) throw new Error('Damaged connection code');
  return key;
}

function toBase64(bytes: number[]): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function fromBase64(text: string): number[] {
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  return Array.from(binary, (char) => char.charCodeAt(0));
}
