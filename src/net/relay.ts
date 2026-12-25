/**
 * Finds the servers that help two devices connect. STUN servers only tell a device its own address;
 * a relay passes the game data on when a network blocks direct connections. Browsers use it last.
 */
const DIRECT_ONLY: RTCIceServer[] = [
  { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] },
];
const TIMEOUT_MS = 3_000;
/** The relay's logins last four hours, so a reused one is still good for a long session. */
const REUSE_MS = 60 * 60 * 1000;

let saved: { servers: RTCIceServer[]; at: number } | null = null;

/** Never fails: without an answer from the relay's Worker, only direct connections are tried. */
export async function iceServers(
  url = import.meta.env.VITE_RELAY_URL as string | undefined,
): Promise<RTCIceServer[]> {
  if (!url) return DIRECT_ONLY;
  if (saved && Date.now() - saved.at < REUSE_MS) return saved.servers;
  try {
    const response = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) return DIRECT_ONLY;
    const { iceServers: servers } = (await response.json()) as { iceServers?: unknown };
    if (!Array.isArray(servers)) return DIRECT_ONLY;
    saved = { servers: servers as RTCIceServer[], at: Date.now() };
    return saved.servers;
  } catch {
    return DIRECT_ONLY;
  }
}
