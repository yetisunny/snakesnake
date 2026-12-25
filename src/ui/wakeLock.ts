let wanted = false;
let lock: WakeLockSentinel | null = null;

/** Keeps a phone's screen on. If it turned off while hosting, everyone would lose the connection. */
export function keepScreenOn(on: boolean): void {
  if (wanted === on) return;
  wanted = on;
  if (on) void acquire();
  else {
    void lock?.release();
    lock = null;
  }
}

async function acquire(): Promise<void> {
  if (!wanted || !('wakeLock' in navigator) || document.hidden) return;
  try {
    lock = await navigator.wakeLock.request('screen');
  } catch {
    // Refused, for example in battery saving mode. The game works without it.
  }
}

// The browser lets go of the lock whenever the page is hidden.
document.addEventListener('visibilitychange', () => void acquire());
