/** `reliable` arrives complete and in order; `fast` may drop messages but never waits for them. */
export type Lane = 'reliable' | 'fast';

/** A connection to one other device, whatever it runs over. */
export interface Link {
  send(data: string, lane?: Lane): void;
  onMessage: (data: string) => void;
  /** Called when the connection ends for any reason other than our own `close()`. */
  onClose: () => void;
  close(): void;
}

export type JoinErrorCode = 'not-found' | 'offline' | 'timeout';

export class JoinError extends Error {
  constructor(readonly code: JoinErrorCode) {
    super(code);
  }
}

/** Time for a last message to leave before the connection closes. */
export const CLOSE_DELAY_MS = 200;
