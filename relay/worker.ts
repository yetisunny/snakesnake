/**
 * A Cloudflare Worker that hands out short-lived logins for Cloudflare's relay (TURN), so that the
 * secret key never reaches a browser. Game data doesn't pass through here. See README.md.
 */

const LOGIN_SECONDS = 4 * 60 * 60;

/** The few parts of Cloudflare's API used here, to avoid depending on its types package. */
interface Storage {
  get(key: string): Promise<unknown>;
  put(key: string, value: unknown): Promise<void>;
}
interface CounterNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(url: string): Promise<Response> };
}

export interface Env {
  /** Both are secrets, set with `wrangler secret put`. */
  TURN_KEY_ID: string;
  TURN_KEY_API_TOKEN: string;
  ALLOWED_ORIGINS: string;
  DAILY_LOGINS: string;
  COUNTER: CounterNamespace;
}

/** Counts today's logins. There is a single one of these, so the limit holds worldwide. */
export class LoginCounter {
  constructor(private readonly state: { storage: Storage }) {}

  /** Answers with the number of logins today, including this one. */
  async fetch(): Promise<Response> {
    const { storage } = this.state;
    const today = new Date().toISOString().slice(0, 10);
    const saved = (await storage.get('logins')) as { day: string; count: number } | undefined;
    const count = saved?.day === today ? saved.count + 1 : 1;
    await storage.put('logins', { day: today, count });
    return new Response(String(count));
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin') ?? '';
    // Keeps other websites out. A script can fake this header; the daily limit is for that.
    if (!env.ALLOWED_ORIGINS.split(' ').includes(origin))
      return new Response(null, { status: 403 });
    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Cache-Control': 'no-store',
      Vary: 'Origin',
    };
    const refuse = (status: number) => new Response(null, { status, headers });
    if (request.method !== 'POST') return refuse(405);

    const counter = env.COUNTER.get(env.COUNTER.idFromName('all'));
    const count = Number(await (await counter.fetch('https://counter/')).text());
    // Written this way round so that a broken count or limit refuses instead of allowing all.
    if (!(count <= Number(env.DAILY_LOGINS))) return refuse(429);

    const login = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ttl: LOGIN_SECONDS }),
      },
    );
    if (!login.ok) {
      console.error(`Cloudflare refused to make a login: ${login.status}`);
      return refuse(502);
    }
    return Response.json(await login.json(), { headers });
  },
};
