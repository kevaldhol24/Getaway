import { OPS_URL } from './ops';
import { TEL_ID, TEL_KEY, TEL_MAX_EVENTS, type TelBatch, type TelEvent } from '../net/telemetry';

/**
 * Anonymous play statistics (adapted from Fart Rafting): events wait on the device (`getaway.tel.q`, so offline play
 * counts and a closed tab loses nothing) and go to the ops Worker's `/events` in batches every minute and when the
 * page is hidden. An install is a random id and key (`getaway.tel`), nothing else about the player.
 * Settings → "Share anonymous play stats" turns it off (and clears what's waiting).
 */
const ID_KEY = 'getaway.tel';
const QUEUE_KEY = 'getaway.tel.q';
/** At most this many events wait on the device (the oldest go first). */
const MAX_QUEUE = 3000;
/** Playing time is counted in beats of this many seconds while the page is visible, sent every 5 minutes. */
const BEAT = 30;

const hex = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
// Dev servers and `?dev` say so, so test play can be told apart on the admin page.
const PLATFORM: TelBatch['p'] = import.meta.env.DEV || new URLSearchParams(location.search).has('dev') ? 'dev' : 'web';
const VERSION: string = __APP_VERSION__;

export class Telemetry {
  private queue: TelEvent[] = [];
  private session = hex(8);
  private busy = false;
  private errors = 0;
  private beatSecs = 0;
  /** What's true of the player now (sent with every batch) and the live config version in use. */
  state: () => { lvl: number; cash: number; config: number } = () => ({ lvl: 0, cash: 0, config: 0 });

  constructor(private on: () => boolean) {
    try {
      this.queue = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]');
      if (!Array.isArray(this.queue)) this.queue = [];
    } catch {
      this.queue = [];
    }
    if (!OPS_URL) return;
    setInterval(() => this.tick(), BEAT * 1000);
    setInterval(() => void this.flush(), 60_000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.keepBeat();
        void this.flush(true);
      }
    });
    addEventListener('error', (e) => this.error(String(e.message || e.error), `${e.filename?.split('/').pop() ?? ''}:${e.lineno ?? 0}`, (e.error as Error | undefined)?.stack));
    addEventListener('unhandledrejection', (e) => this.error(String((e.reason as Error)?.message ?? e.reason), 'promise', (e.reason as Error | undefined)?.stack));
    setTimeout(() => void this.flush(), 10_000);
  }

  log(e: TelEvent['e'], k?: string, n?: number, x?: number, d?: TelEvent['d']): void {
    if (!this.on() || !OPS_URL) return;
    const ev: TelEvent = { t: Date.now(), e };
    if (k !== undefined) ev.k = String(k).slice(0, 80);
    if (n !== undefined && Number.isFinite(n)) ev.n = Math.round(n * 100) / 100;
    if (x !== undefined && Number.isFinite(x)) ev.x = Math.round(x * 100) / 100;
    if (d) ev.d = d;
    this.queue.push(ev);
    if (this.queue.length > MAX_QUEUE) this.queue.splice(0, this.queue.length - MAX_QUEUE);
    this.keep();
  }

  private tick(): void {
    if (document.visibilityState !== 'visible') return;
    this.beatSecs += BEAT;
    if (this.beatSecs >= 300) this.keepBeat();
  }
  private keepBeat(): void {
    if (this.beatSecs <= 0) return;
    this.log('beat', undefined, this.beatSecs);
    this.beatSecs = 0;
  }

  private error(msg: string, at: string, stack?: string): void {
    // A few a session: a loop that throws every frame shouldn't fill the queue.
    if (++this.errors > 8) return;
    // The stack's first few calls, file names only (no addresses or query strings), to find where it broke.
    const lines = (stack ?? '')
      .split('\n')
      .map((l) => l.trim().replace(/\(?(?:https?|file|capacitor):\/\/[^\s)]*\/([^/\s?)]+)(?:\?[^\s):]*)?/g, '$1').replace(/^at /, ''))
      .filter((l) => l && !l.includes(msg.slice(0, 30)))
      .slice(0, 4);
    this.log('error', msg.slice(0, 160), undefined, undefined, { at: at.slice(0, 60), ...(lines.length ? { stack: lines.join(' < ').slice(0, 300) } : {}) });
  }

  private keep(): void {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(this.queue));
    } catch {
      /* in memory only */
    }
  }

  private me(): { id: string; key: string } {
    try {
      const m = JSON.parse(localStorage.getItem(ID_KEY) ?? '{}');
      if (TEL_ID.test(m.id) && TEL_KEY.test(m.key)) return m;
    } catch {
      /* a new one */
    }
    const m = { id: hex(16), key: hex(24) };
    try {
      localStorage.setItem(ID_KEY, JSON.stringify(m));
    } catch {
      /* this session only */
    }
    return m;
  }

  /** Sends what's waiting, a batch at a time. */
  async flush(leaving = false): Promise<void> {
    if (!OPS_URL || this.busy || !this.queue.length) return;
    if (!this.on()) return this.clear();
    if (!navigator.onLine) return;
    this.busy = true;
    try {
      for (let round = 0; round < (leaving ? 1 : 5) && this.queue.length; round++) {
        const ev = this.queue.slice(0, TEL_MAX_EVENTS);
        const s = this.state();
        const batch: TelBatch = { ...this.me(), s: this.session, v: VERSION, c: s.config, p: PLATFORM, lvl: s.lvl, cash: s.cash, ev };
        const res = await fetch(`${OPS_URL}/events`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(batch), keepalive: leaving });
        // Anything but a network failure or a server error: those events are done with (sent, over the cap, or refused).
        if (res.status >= 500) break;
        this.queue.splice(0, ev.length);
        this.keep();
      }
    } catch {
      /* offline (or no Worker yet): they wait */
    } finally {
      this.busy = false;
    }
  }

  /** This install's stats id as shown in Settings → Privacy (null = none made yet). */
  shownId(): string | null {
    try {
      const m = JSON.parse(localStorage.getItem(ID_KEY) ?? '{}');
      return TEL_ID.test(m.id) ? m.id : null;
    } catch {
      return null;
    }
  }

  /**
   * "Delete my stats": asks the ops Worker to delete everything kept for this install, then forgets the id and what's
   * waiting, so anything sent later starts a new, unlinked install. False if the server couldn't be reached.
   */
  async forget(): Promise<boolean> {
    let m: { id: string; key: string } | null = null;
    try {
      const saved = JSON.parse(localStorage.getItem(ID_KEY) ?? '{}');
      if (TEL_ID.test(saved.id) && TEL_KEY.test(saved.key)) m = saved;
    } catch {
      /* none */
    }
    if (m && OPS_URL) {
      try {
        const res = await fetch(`${OPS_URL}/forget`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(m) });
        if (!res.ok) return false;
      } catch {
        return false;
      }
    }
    this.clear();
    try {
      localStorage.removeItem(ID_KEY);
    } catch {
      /* fine */
    }
    return true;
  }

  /** Statistics turned off: nothing waits any more. */
  clear(): void {
    this.queue = [];
    try {
      localStorage.removeItem(QUEUE_KEY);
    } catch {
      /* fine */
    }
  }
}
