import { describe, expect, it } from 'vitest';
import { isDirectCode, packDescription, unpackDescription } from '../src/net/directCode';

const FINGERPRINT = Array.from({ length: 32 }, (_, i) =>
  (i * 7).toString(16).toUpperCase().padStart(2, '0'),
).join(':');

const SDP = [
  'v=0',
  'a=ice-ufrag:abcd',
  'a=ice-pwd:0123456789+/abcdefghijkl',
  `a=fingerprint:sha-256 ${FINGERPRINT}`,
  'a=setup:actpass',
  'a=mid:0',
  'a=sctp-port:5000',
  'a=candidate:1 1 udp 2113937151 192.168.1.23 54321 typ host',
  'a=candidate:2 1 udp 2113937151 1f2e3d4c.local 54322 typ host',
  'a=candidate:3 1 udp 1677729535 203.0.113.9 54321 typ srflx raddr 0.0.0.0 rport 0',
  'a=candidate:4 1 tcp 1518280447 192.168.1.23 9 typ host tcptype active',
].join('\r\n');

describe('connection codes', () => {
  it('survive the round trip and stay short enough for a QR code', () => {
    const code = packDescription({ type: 'offer', sdp: SDP });
    expect(isDirectCode(code)).toBe(true);
    expect(code.length).toBeLessThan(200);

    const { type, sdp = '' } = unpackDescription(code);
    expect(type).toBe('offer');
    expect(sdp).toContain('a=ice-ufrag:abcd\r\n');
    expect(sdp).toContain('a=ice-pwd:0123456789+/abcdefghijkl\r\n');
    expect(sdp).toContain(`sha-256 ${FINGERPRINT}\r\n`);
    expect(sdp).toContain('192.168.1.23 54321 typ host');
    expect(sdp).toContain('1f2e3d4c.local 54322 typ host');
    expect(sdp).toContain('203.0.113.9 54321 typ srflx');
    expect(packDescription({ type, sdp })).toBe(code);
  });

  it.each(['', 'ABCD', 'O1|a|b', 'O1|a\nb|c|d|p0||', 'O1|a|b|AAAA|p0||'])('rejects %j', (code) => {
    expect(() => unpackDescription(code)).toThrow();
  });
});
