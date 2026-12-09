import { applyConfig, type GameConfig } from '../net/config';
import { OPS_URL } from './ops';

/**
 * Live tuning from the admin page: the last published config is kept on the device (`getaway.config`) and applied at
 * boot, then fetched again at boot and every `EVERY` ms. A new one waits and is applied by `beforeRun()`, so a run
 * never changes under the player (and stays replayable from its seed).
 */
const KEY = 'getaway.config';
const EVERY = 15 * 60_000;

export class LiveConfig {
  private pending: GameConfig | null | undefined;
  /** The version in use (0 = the built-in tuning). */
  version = 0;

  constructor() {
    try {
      this.use(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
    } catch {
      this.use(null);
    }
    if (!OPS_URL) return;
    void this.fetch();
    setInterval(() => void this.fetch(), EVERY);
  }

  /** Applies a config that came in since the last run. Call just before a run starts. */
  beforeRun(): void {
    if (this.pending === undefined) return;
    this.use(this.pending);
    this.pending = undefined;
  }

  private use(c: GameConfig | null): void {
    applyConfig(c && typeof c === 'object' && c.values ? c : null);
    this.version = c?.v ?? 0;
  }

  private async fetch(): Promise<void> {
    try {
      const res = await fetch(`${OPS_URL}/config`, { cache: 'no-store' });
      if (!res.ok) return;
      const { config } = (await res.json()) as { config: GameConfig | null };
      if ((config?.v ?? 0) === this.version) return;
      localStorage.setItem(KEY, JSON.stringify(config));
      this.pending = config;
    } catch {
      /* offline or no Worker yet: keep what we have */
    }
  }
}
