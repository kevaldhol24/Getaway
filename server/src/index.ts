import { checkConfig, DEFAULTS, KNOBS } from '../../src/net/config';
import { TEL_ID, TEL_KEY, TEL_MAX_BYTES, type TelBatch } from '../../src/net/telemetry';
import { Ops } from './ops';
import ADMIN_PAGE from './admin.html';

/**
 * Getaway's ops Worker (adapted from Fart Rafting's relay, live-ops part only):
 * - `POST /events` anonymous play statistics from the game;
 * - `POST /forget` deletes one install's statistics (the player's "Delete my stats");
 * - `GET /config` the published live tuning (cached a minute);
 * - `/admin` the admin page, and `/admin/api/...` behind the `ADMIN_KEY` secret.
 */
export { Ops };

interface Env {
  OPS: DurableObjectNamespace<Ops>;
  /** The admin page's key (a Worker secret, set by the deploy workflow); unset = the admin page is off. */
  ADMIN_KEY?: string;
  /** Comma-separated origins allowed to send statistics; empty = any. */
  ORIGINS?: string;
}

/** The Android app's page origin (Capacitor), always allowed: it's our own app. */
const APP_ORIGIN = 'https://localhost';

function originOk(env: Env, origin: string): boolean {
  const allowed = (env.ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  return !allowed.length || origin === APP_ORIGIN || allowed.includes(origin);
}

const ops = (env: Env) => env.OPS.get(env.OPS.idFromName('ops'));

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/') return new Response('Getaway ops\n');
    if (url.pathname === '/events' || url.pathname === '/config' || url.pathname === '/forget') return liveApi(req, env, url, req.headers.get('Origin') ?? '');
    if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) return adminApi(req, env, url);
    return new Response('Not found\n', { status: 404 });
  },
} satisfies ExportedHandler<Env>;

/** `/config` is read by every game start: kept a minute in this Worker instance, dropped on publish. */
let configCache: { at: number; body: string } | null = null;

async function liveApi(req: Request, env: Env, url: URL, origin: string): Promise<Response> {
  const cors: Record<string, string> = {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  const reply = (body: unknown, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' } });
  if (origin && !originOk(env, origin)) return reply({ error: 'forbidden' }, 403);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (url.pathname === '/config') {
    if (req.method !== 'GET') return reply({ error: 'method' }, 405);
    if (!configCache || Date.now() - configCache.at > 60_000) configCache = { at: Date.now(), body: JSON.stringify((await ops(env).config()) ?? null) };
    return reply(`{"now":${Date.now()},"config":${configCache.body}}`);
  }
  if (req.method !== 'POST') return reply({ error: 'method' }, 405);
  const text = await req.text();
  if (text.length > TEL_MAX_BYTES) return reply({ error: 'too-big' }, 413);
  let b: TelBatch;
  try {
    b = JSON.parse(text);
  } catch {
    return reply({ error: 'bad' }, 400);
  }
  if (!TEL_ID.test(String(b.id)) || !TEL_KEY.test(String(b.key))) return reply({ error: 'bad-id' }, 400);
  if (url.pathname === '/forget') {
    const done = await ops(env).forget(b.id, b.key);
    return done === 'ok' ? reply({ ok: true }) : reply({ error: done }, 403);
  }
  const ok = await ops(env).take(b);
  return ok === 'wrong-key' ? reply({ error: ok }, 403) : reply({ ok: true, full: ok === 'full' });
}

async function hash(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Compares two strings in the same time whatever they hold (through their hashes). */
async function sameKey(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([hash(a), hash(b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}

/**
 * The admin page (`/admin`; the page itself holds nothing secret) and its API (`/admin/api/...`, only with the
 * `x-admin-key` header matching the `ADMIN_KEY` secret). Five wrong keys from one address lock it out for 15 minutes,
 * doubling. Same-origin only: no CORS headers, so no other site's page can call it.
 */
async function adminApi(req: Request, env: Env, url: URL): Promise<Response> {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  if (url.pathname === '/admin' || url.pathname === '/admin/') {
    return new Response(ADMIN_PAGE, {
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'x-robots-tag': 'noindex',
        'x-frame-options': 'DENY',
        'referrer-policy': 'no-referrer',
        'content-security-policy': "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",
      },
    });
  }
  if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 16) return json({ error: 'off' }, 503);
  const ip = req.headers.get('cf-connecting-ip') ?? 'unknown';
  const o = ops(env);
  const until = await o.locked(ip);
  if (until) return json({ error: 'locked', until }, 429);
  if (!(await sameKey(req.headers.get('x-admin-key') ?? '', env.ADMIN_KEY))) {
    await o.failed(ip);
    return json({ error: 'wrong-key' }, 401);
  }
  await o.passed(ip);
  const path = url.pathname.slice('/admin/api/'.length);
  const body = async (): Promise<Record<string, unknown>> => {
    try {
      return (await req.json()) as Record<string, unknown>;
    } catch {
      return {};
    }
  };
  if (path === 'stats' && req.method === 'GET') return json(await o.stats(url.searchParams.get('what') ?? 'overview', Number(url.searchParams.get('days')) || 7, url.searchParams.get('p') ?? 'live'));
  if (path === 'config' && req.method === 'GET') {
    const v = Number(url.searchParams.get('v'));
    if (v) return json({ config: await o.version(v) });
    return json({ config: await o.config(), history: await o.history(), defaults: DEFAULTS, knobs: KNOBS });
  }
  if (path === 'config' && req.method === 'POST') {
    const b = await body();
    const r = await o.publish(b.config ?? {}, String(b.note ?? ''), b.force === true);
    if (r.v) configCache = null;
    return json(r, r.v ? 200 : 422);
  }
  if (path === 'check' && req.method === 'POST') return json(checkConfig((await body()).config ?? {}));
  if (path === 'rollback' && req.method === 'POST') {
    const b = await body();
    const v = Number(b.v);
    // Version 0 = back to the game's built-in tuning (an empty config).
    const old = v === 0 ? { values: {} } : await o.version(v);
    if (!old) return json({ error: 'not-found' }, 404);
    const r = await o.publish(old, v === 0 ? 'Back to built-in tuning' : `Back to v${v}`, true);
    configCache = null;
    return json(r);
  }
  if (path === 'ping') return json({ ok: true });
  return json({ error: 'not-found' }, 404);
}
