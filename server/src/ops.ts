import { DurableObject } from 'cloudflare:workers';
import { checkConfig, type GameConfig } from '../../src/net/config';
import { TEL_ALL_DAY, TEL_KEEP_DAYS, TEL_MAX_EVENTS, TEL_NAMES, TEL_PER_INSTALL_DAY, type TelBatch, type TelEvent } from '../../src/net/telemetry';

/**
 * Live-ops (adapted from Fart Rafting): one SQLite object keeps the play statistics, the published tuning configs and
 * the admin page's failed sign-ins.
 *
 * Free-plan budget: every row written counts (about 100k a day for the account), so events are capped per install
 * and per day, there is a single index, and the admin's queries read one event type at a time over a range of days.
 */

interface Env {
  ADMIN_KEY?: string;
}

const day = (t: number): string => new Date(t).toISOString().slice(0, 10);
const TYPES = new Set<string>(TEL_NAMES);
/** Platform filters the admin page may ask for (checked before going into a query). */
const PLATS = ['live', 'all', 'web', 'crazygames', 'poki', 'playgama', 'android', 'dev'];
const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v ? v.slice(0, max) : null);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

async function hash(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

type Row = Record<string, SqlStorageValue>;

export class Ops extends DurableObject<Env> {
  private sql: SqlStorage;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    const x = (q: string) => this.sql.exec(q);
    x(`CREATE TABLE IF NOT EXISTS events (t INTEGER NOT NULL, day TEXT NOT NULL, inst TEXT NOT NULL, sess TEXT, e TEXT NOT NULL, k TEXT, n REAL, x REAL, d TEXT, v TEXT, p TEXT, lvl INTEGER, c INTEGER)`);
    x(`CREATE INDEX IF NOT EXISTS events_e_day ON events (e, day)`);
    x(`CREATE TABLE IF NOT EXISTS installs (id TEXT PRIMARY KEY, key TEXT NOT NULL, first TEXT NOT NULL, last TEXT NOT NULL, p TEXT, v TEXT, lvl INTEGER, cash INTEGER, dayN INTEGER NOT NULL DEFAULT 0)`);
    x(`CREATE TABLE IF NOT EXISTS active (day TEXT NOT NULL, inst TEXT NOT NULL, PRIMARY KEY (day, inst))`);
    x(`CREATE TABLE IF NOT EXISTS daycount (day TEXT PRIMARY KEY, n INTEGER NOT NULL)`);
    x(`CREATE TABLE IF NOT EXISTS configs (v INTEGER PRIMARY KEY, at INTEGER NOT NULL, note TEXT, json TEXT NOT NULL)`);
    x(`CREATE TABLE IF NOT EXISTS locks (ip TEXT PRIMARY KEY, fails INTEGER NOT NULL, until INTEGER NOT NULL)`);
  }

  private all(q: string, ...b: SqlStorageValue[]): Row[] {
    return this.sql.exec(q, ...b).toArray() as Row[];
  }
  private one(q: string, ...b: SqlStorageValue[]): Row | undefined {
    return this.all(q, ...b)[0];
  }

  // ---- Statistics in ----

  /** Takes a batch from one install. Over a cap, the rest is quietly dropped (the game doesn't retry those). */
  async take(b: TelBatch): Promise<'ok' | 'wrong-key' | 'full'> {
    const now = Date.now();
    const today = day(now);
    const keyHash = await hash(b.key);
    const inst = this.one(`SELECT key, last, dayN FROM installs WHERE id = ?`, b.id);
    if (inst && inst.key !== keyHash) return 'wrong-key';
    const all = Number(this.one(`SELECT n FROM daycount WHERE day = ?`, today)?.n ?? 0);
    const mine = inst && inst.last === today ? Number(inst.dayN) : 0;
    const room = Math.max(0, Math.min(TEL_ALL_DAY - all, TEL_PER_INSTALL_DAY - mine));
    const p = str(b.p, 12);
    const v = str(b.v, 16);
    const lvl = Math.floor(num(b.lvl) ?? 0);
    const c = Math.floor(num(b.c) ?? 0);
    const evs = (Array.isArray(b.ev) ? b.ev : []).slice(0, Math.min(TEL_MAX_EVENTS, room));
    let n = 0;
    for (const ev of evs as TelEvent[]) {
      if (!ev || !TYPES.has(ev.e)) continue;
      // Times from the device: anything not in the last two weeks (or ahead of now) is put at now.
      let t = Math.floor(num(ev.t) ?? now);
      if (t > now + 3_600_000 || t < now - 14 * 86_400_000) t = now;
      const d = ev.d && typeof ev.d === 'object' ? JSON.stringify(ev.d).slice(0, 600) : null;
      this.sql.exec(`INSERT INTO events (t, day, inst, sess, e, k, n, x, d, v, p, lvl, c) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, t, day(t), b.id, str(b.s, 32), ev.e, str(ev.k, 80), num(ev.n), num(ev.x), d, v, p, lvl, c);
      this.sql.exec(`INSERT OR IGNORE INTO active (day, inst) VALUES (?, ?)`, day(t), b.id);
      n++;
    }
    const cash = Math.floor(num(b.cash) ?? 0);
    if (inst) this.sql.exec(`UPDATE installs SET last = ?, p = ?, v = ?, lvl = ?, cash = ?, dayN = ? WHERE id = ?`, today, p, v, lvl, cash, mine + n, b.id);
    else this.sql.exec(`INSERT INTO installs (id, key, first, last, p, v, lvl, cash, dayN) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, b.id, keyHash, today, today, p, v, lvl, cash, n);
    this.sql.exec(`INSERT INTO daycount (day, n) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET n = n + ?`, today, n, n);
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(now + 86_400_000);
    return room > 0 ? 'ok' : 'full';
  }

  /** Daily: events past `TEL_KEEP_DAYS` go, and installs unseen as long. */
  async alarm(): Promise<void> {
    const cut = day(Date.now() - TEL_KEEP_DAYS * 86_400_000);
    this.sql.exec(`DELETE FROM events WHERE day < ?`, cut);
    this.sql.exec(`DELETE FROM active WHERE day < ?`, cut);
    this.sql.exec(`DELETE FROM installs WHERE last < ?`, cut);
    this.sql.exec(`DELETE FROM daycount WHERE day < ?`, cut);
    this.sql.exec(`DELETE FROM locks WHERE until < ?`, Date.now());
    await this.ctx.storage.setAlarm(Date.now() + 86_400_000);
  }

  /**
   * A player's "Delete my stats" (Settings → Privacy): everything kept for this install goes, if the key matches.
   * An install we never heard of counts as deleted.
   */
  async forget(id: string, key: string): Promise<'ok' | 'wrong-key'> {
    const inst = this.one(`SELECT key FROM installs WHERE id = ?`, id);
    if (!inst) return 'ok';
    if (inst.key !== (await hash(key))) return 'wrong-key';
    this.sql.exec(`DELETE FROM events WHERE inst = ?`, id);
    this.sql.exec(`DELETE FROM active WHERE inst = ?`, id);
    this.sql.exec(`DELETE FROM installs WHERE id = ?`, id);
    return 'ok';
  }

  // ---- Config ----

  /** The config in use (null = none published: the game's built-in values). */
  config(): GameConfig | null {
    const r = this.one(`SELECT json FROM configs ORDER BY v DESC LIMIT 1`);
    return r ? (JSON.parse(String(r.json)) as GameConfig) : null;
  }

  history(): { v: number; at: number; note: string | null; n: number }[] {
    return this.all(`SELECT v, at, note, json FROM configs ORDER BY v DESC LIMIT 50`).map((r) => ({ v: Number(r.v), at: Number(r.at), note: r.note as string | null, n: Object.keys((JSON.parse(String(r.json)) as GameConfig).values ?? {}).length }));
  }

  version(v: number): GameConfig | null {
    const r = this.one(`SELECT json FROM configs WHERE v = ?`, v);
    return r ? (JSON.parse(String(r.json)) as GameConfig) : null;
  }

  /** Checks and publishes a config as the next version. Nothing is saved while there are problems, unless `force`. */
  publish(raw: unknown, note: string, force: boolean): { v?: number; problems: string[]; config: GameConfig } {
    const v = Number(this.one(`SELECT MAX(v) AS v FROM configs`)?.v ?? 0) + 1;
    const { config, problems } = checkConfig(raw);
    if (problems.length && !force) return { problems, config };
    config.v = v;
    const at = Date.now();
    config.at = new Date(at).toISOString();
    config.note = note.slice(0, 200) || undefined;
    this.sql.exec(`INSERT INTO configs (v, at, note, json) VALUES (?, ?, ?, ?)`, v, at, config.note ?? null, JSON.stringify(config));
    return { v, problems, config };
  }

  // ---- Admin sign-in ----

  /** Whether this address may try now (5 wrong keys = locked for 15 minutes, doubling each time). */
  locked(ip: string): number {
    const until = Number(this.one(`SELECT until FROM locks WHERE ip = ?`, ip)?.until ?? 0);
    return until > Date.now() ? until : 0;
  }

  failed(ip: string): void {
    const fails = Number(this.one(`SELECT fails FROM locks WHERE ip = ?`, ip)?.fails ?? 0) + 1;
    const until = fails >= 5 ? Date.now() + 15 * 60_000 * 2 ** Math.min(6, Math.floor(fails / 5) - 1) : 0;
    this.sql.exec(`INSERT INTO locks (ip, fails, until) VALUES (?, ?, ?) ON CONFLICT(ip) DO UPDATE SET fails = ?, until = ?`, ip, fails, until, fails, until);
  }

  passed(ip: string): void {
    this.sql.exec(`DELETE FROM locks WHERE ip = ?`, ip);
  }

  // ---- Statistics out (the admin page) ----

  /**
   * `plat`: `live` = every real platform (test play with `?dev` or a dev server, platform `dev`, left out),
   * `all` = everything, or one platform.
   */
  stats(what: string, days: number, plat = 'live'): unknown {
    if (!PLATS.includes(plat)) plat = 'live';
    const only = (col: string) => (plat === 'live' ? ` AND ${col} IS NOT 'dev'` : plat === 'all' ? '' : ` AND ${col} = '${plat}'`);
    const nd = only('p');
    const to = day(Date.now());
    const from = day(Date.now() - (Math.max(1, Math.min(120, days)) - 1) * 86_400_000);
    const ev = (e: string, cols: string, rest = '', ...b: SqlStorageValue[]) => this.all(`SELECT ${cols} FROM events WHERE e = ? AND day >= ? AND day <= ?${nd} ${rest}`, e, from, to, ...b);
    const dee = `json_extract(d, '$.`;
    switch (what) {
      case 'overview': {
        const active = this.all(`SELECT a.day, COUNT(*) AS n FROM active a JOIN installs i ON i.id = a.inst WHERE a.day >= ? AND a.day <= ?${only('i.p')} GROUP BY a.day ORDER BY a.day`, from, to);
        const fresh = this.all(`SELECT first AS day, COUNT(*) AS n FROM installs WHERE first >= ? AND first <= ?${nd} GROUP BY first ORDER BY first`, from, to);
        const play = ev('beat', `day, SUM(n) AS secs, COUNT(DISTINCT inst) AS players`, 'GROUP BY day ORDER BY day');
        const runs = ev('run_end', `day, COUNT(*) AS n, AVG(n) AS secs`, 'GROUP BY day ORDER BY day');
        const platforms = ev('start', `p, COUNT(*) AS n, COUNT(DISTINCT inst) AS players`, 'GROUP BY p ORDER BY n DESC');
        const versions = ev('start', `v, COUNT(DISTINCT inst) AS players`, 'GROUP BY v ORDER BY players DESC LIMIT 8');
        // Returning players: of those first seen on a day, how many came back 1 and 7 days later.
        const cohorts = this.all(
          `SELECT i.first AS day, COUNT(*) AS n,
             SUM(EXISTS (SELECT 1 FROM active a WHERE a.inst = i.id AND a.day = date(i.first, '+1 day'))) AS d1,
             SUM(EXISTS (SELECT 1 FROM active a WHERE a.inst = i.id AND a.day = date(i.first, '+7 day'))) AS d7
           FROM installs i WHERE i.first >= ? AND i.first <= ?${only('i.p')} GROUP BY i.first ORDER BY i.first`,
          from,
          to,
        );
        const total = this.one(`SELECT COUNT(*) AS n FROM installs`);
        const used = this.all(`SELECT day, n FROM daycount WHERE day >= ? ORDER BY day`, from);
        return { active, fresh, play, runs, platforms, versions, cohorts, installs: Number(total?.n ?? 0), used, cap: TEL_ALL_DAY, funnel: this.funnel(from, to, only) };
      }
      case 'runs': {
        const ends = ev('run_end', `k, COUNT(*) AS n, AVG(n) AS secs, AVG(x) AS cps, AVG(${dee}stars')) AS stars, AVG(${dee}takedowns')) AS tds, AVG(${dee}cash')) AS cash`, 'GROUP BY k ORDER BY n DESC');
        const worlds = ev('run_end', `${dee}world') AS world, COUNT(*) AS n, COUNT(DISTINCT inst) AS players, AVG(n) AS secs, AVG(x) AS cps, AVG(${dee}stars')) AS stars, AVG(k = 'drowned') AS drowned`, 'GROUP BY world ORDER BY n DESC');
        const cars = ev('run_end', `${dee}car') AS car, COUNT(*) AS n, COUNT(DISTINCT inst) AS players, AVG(n) AS secs, AVG(${dee}takedowns')) AS tds`, 'GROUP BY car ORDER BY n DESC');
        // By player level, in bands of 3: does the run get shorter as police get smarter?
        const levels = ev('run_end', `(${dee}level') - 1) / 3 AS band, COUNT(*) AS n, AVG(n) AS secs, AVG(x) AS cps, AVG(${dee}stars')) AS stars`, 'GROUP BY band ORDER BY band');
        const lengths = ev('run_end', `MIN(CAST(n / 30 AS INTEGER), 20) AS bucket, COUNT(*) AS n`, 'GROUP BY bucket ORDER BY bucket');
        const maxStars = ev('run_end', `${dee}stars') AS stars, COUNT(*) AS n`, 'GROUP BY stars ORDER BY stars');
        const cps = ev('cp', `k, COUNT(*) AS n, AVG(n) AS at, AVG(x) AS stars`, 'GROUP BY k ORDER BY n DESC');
        const powers = ev('power', `k, COUNT(*) AS n`, 'GROUP BY k ORDER BY n DESC');
        const starts = ev('run_start', `COUNT(*) AS n`)[0];
        const ended = ev('run_end', `COUNT(*) AS n`)[0];
        return { ends, worlds, cars, levels, lengths, maxStars, cps, powers, started: Number(starts?.n ?? 0), finished: Number(ended?.n ?? 0) };
      }
      case 'economy': {
        const earn = ev('earn', `k, COUNT(*) AS n, SUM(n) AS cash, SUM(${dee}xp')) AS xp`, 'GROUP BY k ORDER BY cash DESC');
        const spend = ev('spend', `k, COUNT(*) AS n, SUM(n) AS cash`, 'GROUP BY k ORDER BY n DESC LIMIT 60');
        const byDay = this.all(
          `SELECT day, SUM(CASE WHEN e = 'earn' THEN n ELSE 0 END) AS earned, SUM(CASE WHEN e = 'spend' THEN n ELSE 0 END) AS spent
           FROM events WHERE e IN ('earn', 'spend') AND day >= ? AND day <= ?${nd} GROUP BY day ORDER BY day`,
          from,
          to,
        );
        const levels = this.all(`SELECT lvl, COUNT(*) AS n FROM installs WHERE last >= ?${nd} GROUP BY lvl ORDER BY lvl`, from);
        const wallets = this.all(`SELECT cash FROM installs WHERE last >= ?${nd} ORDER BY cash`, from);
        const pick = (q: number) => (wallets.length ? Number(wallets[Math.min(wallets.length - 1, Math.floor(q * wallets.length))].cash) : 0);
        const ups = ev('level_up', `n AS lvl, COUNT(*) AS n`, 'GROUP BY lvl ORDER BY lvl');
        const worlds = ev('world', `k, COUNT(*) AS n, COUNT(DISTINCT inst) AS players`, 'GROUP BY k ORDER BY n DESC');
        // Cars bought: on average, how many runs the player had finished before buying each one.
        const firstBuys = this.all(
          `SELECT s.k, COUNT(*) AS n, AVG((SELECT COUNT(*) FROM events r WHERE r.inst = s.inst AND r.e = 'run_end' AND r.t < s.t)) AS runsBefore
           FROM events s WHERE s.e = 'spend' AND s.k LIKE 'car:%' AND s.day >= ? AND s.day <= ?${only('s.p')} GROUP BY s.k ORDER BY runsBefore`,
          from,
          to,
        );
        return { earn, spend, byDay, levels, wallet: { players: wallets.length, p25: pick(0.25), p50: pick(0.5), p75: pick(0.75), p90: pick(0.9) }, ups, worlds, firstBuys };
      }
      case 'tech': {
        const errors = ev('error', `k, COUNT(*) AS n, COUNT(DISTINCT inst) AS players, MAX(v) AS v, MAX(${dee}at')) AS at, MAX(${dee}stack')) AS stack`, 'GROUP BY k ORDER BY n DESC LIMIT 40');
        const perf = ev('perf', `k, COUNT(*) AS n, AVG(n) AS fps, SUM(n < 30) AS slow, AVG(${dee}p50')) AS p50, AVG(${dee}p95')) AS p95, SUM(${dee}long')) AS long`, 'GROUP BY k ORDER BY n DESC');
        const devices = ev('start', `${dee}touch') AS touch, COUNT(DISTINCT inst) AS players`, 'GROUP BY touch');
        // Frame rate by graphics chip: each install's chip (from its session starts) against its frame-rate reports.
        const gpus = this.all(
          `SELECT g.gpu, COUNT(DISTINCT g.inst) AS players, COUNT(p.inst) AS n, AVG(p.n) AS fps, AVG(json_extract(p.d, '$.p95')) AS p95, AVG(g.mem) AS mem
           FROM (SELECT inst, MAX(json_extract(d, '$.gpu')) AS gpu, MAX(json_extract(d, '$.mem')) AS mem FROM events WHERE e = 'start' AND day >= ? AND day <= ?${nd} GROUP BY inst) g
           LEFT JOIN events p ON p.inst = g.inst AND p.e = 'perf' AND p.day >= ? AND p.day <= ?
           GROUP BY g.gpu ORDER BY players DESC LIMIT 30`,
          from,
          to,
          from,
          to,
        );
        const loads = this.spread(ev('load', `k, n`, 'ORDER BY t DESC LIMIT 20000'));
        const settings = ev('setting', `k, ${dee}to') AS val, COUNT(*) AS n, COUNT(DISTINCT inst) AS players`, 'GROUP BY k, val ORDER BY n DESC LIMIT 40');
        return { errors, perf, devices, gpus, loads, settings };
      }
      default:
        return { error: 'unknown' };
    }
  }

  /** Rows of `k`, `n` → per `k`: how many, the median and the 90th percentile of `n`. */
  private spread(rows: Row[]): { k: string; n: number; p50: number; p90: number }[] {
    const by = new Map<string, number[]>();
    for (const r of rows) {
      const v = Number(r.n);
      if (!Number.isFinite(v)) continue;
      const k = String(r.k ?? '');
      (by.get(k) ?? by.set(k, []).get(k)!).push(v);
    }
    return [...by].map(([k, vs]) => {
      vs.sort((a, b) => a - b);
      const at = (q: number) => vs[Math.min(vs.length - 1, Math.floor(q * vs.length))];
      return { k, n: vs.length, p50: at(0.5), p90: at(0.9) };
    });
  }

  /**
   * New players' first steps: of the installs first seen in the range, how many started a run, finished one, played
   * three, and came back another day; and the typical time from opening the game to the first run.
   */
  private funnel(from: string, to: string, only: (col: string) => string): { n: number; started: number; finished: number; third: number; returned: number; toFirst: number | null } {
    const fresh = this.all(`SELECT id FROM installs WHERE first >= ? AND first <= ?${only('p')}`, from, to).map((r) => String(r.id));
    if (!fresh.length) return { n: 0, started: 0, finished: 0, third: 0, returned: 0, toFirst: null };
    const ids = new Set(fresh);
    const firstOf = (e: string) => new Map(this.all(`SELECT inst, MIN(t) AS t FROM events WHERE e = ? AND day >= ? AND day <= ? GROUP BY inst`, e, from, to).filter((r) => ids.has(String(r.inst))).map((r) => [String(r.inst), Number(r.t)]));
    const opened = firstOf('start');
    const started = firstOf('run_start');
    const runs = new Map(this.all(`SELECT inst, COUNT(*) AS n FROM events WHERE e = 'run_end' AND day >= ? AND day <= ? GROUP BY inst`, from, to).filter((r) => ids.has(String(r.inst))).map((r) => [String(r.inst), Number(r.n)]));
    const back = new Set(this.all(`SELECT a.inst FROM active a JOIN installs i ON i.id = a.inst WHERE a.day > i.first AND a.day <= ? AND i.first >= ? AND i.first <= ?`, to, from, to).map((r) => String(r.inst)));
    const waits = [...started].map(([id, t]) => t - (opened.get(id) ?? t)).filter((w) => w >= 0).sort((a, b) => a - b);
    return {
      n: fresh.length,
      started: started.size,
      finished: [...runs.values()].filter((n) => n >= 1).length,
      third: [...runs.values()].filter((n) => n >= 3).length,
      returned: fresh.filter((id) => back.has(id)).length,
      toFirst: waits.length ? Math.round(waits[Math.floor(waits.length / 2)] / 1000) : null,
    };
  }
}
