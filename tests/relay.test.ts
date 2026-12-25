import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { LoginCounter, type Env } from '../relay/worker';
import { iceServers } from '../src/net/relay';

const SITE = 'https://game.example';
const LOGIN = { iceServers: [{ urls: 'turn:relay.example', username: 'u', credential: 'c' }] };

function createEnv(limit = '2'): Env {
  const values = new Map<string, unknown>();
  const counter = new LoginCounter({
    storage: {
      get: (key) => Promise.resolve(values.get(key)),
      put: (key, value) => Promise.resolve(void values.set(key, value)),
    },
  });
  return {
    TURN_KEY_ID: 'id',
    TURN_KEY_API_TOKEN: 'secret',
    ALLOWED_ORIGINS: `${SITE} http://localhost:5173`,
    DAILY_LOGINS: limit,
    COUNTER: { idFromName: (name) => name, get: () => counter },
  };
}

const ask = (env: Env, origin = SITE, method = 'POST') =>
  worker.fetch(new Request('https://relay.example/', { method, headers: { Origin: origin } }), env);

function stubFetch(answer: () => Response | Promise<Response>) {
  const stub = vi.fn<typeof fetch>(() => Promise.resolve(answer()));
  vi.stubGlobal('fetch', stub);
  return stub;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('relay worker', () => {
  it('gives the game a login without showing the key', async () => {
    const cloudflare = stubFetch(() => Response.json(LOGIN, { status: 201 }));
    const response = await ask(createEnv());
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
    expect(await response.json()).toEqual(LOGIN);
    expect(cloudflare.mock.calls[0][1]?.body).toBe('{"ttl":14400}');
  });

  it('refuses other websites and other methods without counting them', async () => {
    const cloudflare = stubFetch(() => Response.json(LOGIN));
    const env = createEnv('1');
    expect((await ask(env, 'https://evil.example')).status).toBe(403);
    expect((await ask(env, '')).status).toBe(403);
    expect((await ask(env, SITE, 'GET')).status).toBe(405);
    expect(cloudflare).not.toHaveBeenCalled();
    expect((await ask(env)).status).toBe(200);
  });

  it('stops at the daily limit and starts again the next day', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-25T23:00:00Z') });
    const cloudflare = stubFetch(() => Response.json(LOGIN));
    const env = createEnv();
    const statuses = [await ask(env), await ask(env), await ask(env)].map((r) => r.status);
    expect(statuses).toEqual([200, 200, 429]);
    expect(cloudflare).toHaveBeenCalledTimes(2);
    vi.setSystemTime(new Date('2026-12-26T00:01:00Z'));
    expect((await ask(env)).status).toBe(200);
  });

  it('refuses everyone when the limit is not a number', async () => {
    stubFetch(() => Response.json(LOGIN));
    expect((await ask(createEnv('many'))).status).toBe(429);
  });

  it('reports a refused key as an error', async () => {
    vi.spyOn(console, 'error').mockReturnValue(undefined);
    stubFetch(() => new Response('no', { status: 401 }));
    expect((await ask(createEnv())).status).toBe(502);
  });
});

describe('iceServers', () => {
  it('falls back to direct connections, then reuses a login once it has one', async () => {
    const urls = async () => JSON.stringify(await iceServers('https://relay.example/'));
    stubFetch(() => Promise.reject(new TypeError('offline')));
    expect(await urls()).not.toContain('turn:');
    stubFetch(() => new Response(null, { status: 429 }));
    expect(await urls()).not.toContain('turn:');
    const relay = stubFetch(() => Response.json(LOGIN));
    expect(await urls()).toContain('turn:relay.example');
    expect(await urls()).toContain('turn:relay.example');
    expect(relay).toHaveBeenCalledTimes(1);
  });
});
