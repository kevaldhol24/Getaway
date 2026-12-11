/**
 * Anonymous play statistics: what the game sends to the ops Worker's `/events` and the Worker keeps for the admin
 * page. Shared by both, so it has no imports. (Adapted from Fart Rafting.)
 *
 * An install is a random id (with a private key that alone can add to it or delete it); no name, account, IP address
 * or cookie is ever sent or kept. Events wait on the device (so offline play counts too) and go in batches.
 */

/** One thing that happened. `k` a key (a world, a car, a cause...), `n` and `x` two numbers, `d` the rest. */
export interface TelEvent {
  /** When (ms since 1970). */
  t: number;
  e: TelName;
  k?: string;
  n?: number;
  x?: number;
  d?: Record<string, string | number | boolean | null>;
}

/** A batch of events from one install and one session, with what's true of the player now. */
export interface TelBatch {
  id: string;
  key: string;
  /** The session (a random id per start of the game). */
  s: string;
  /** The game's version and the live config version in use (0 = built-in tuning). */
  v: string;
  c: number;
  /** Where it's played (`dev` = `?dev` or a dev server: left out of the admin page's "live" numbers). */
  p: 'web' | 'crazygames' | 'poki' | 'playgama' | 'android' | 'dev';
  /** The player's level and cash now. */
  lvl: number;
  cash: number;
  ev: TelEvent[];
}

/**
 * Every event the game sends:
 * - `start` a session began (`d`: touch, screen, gpu, mem, cores, quality)
 * - `beat` playing time since the last beat (`n` seconds, only while the game is on screen)
 * - `load` opening the game to the garage (`n` ms)
 * - `run_start` a run began (`k` world; `d` car, level, stars of police skill)
 * - `run_end` a run ended (`k` how: damage / cornered / drowned / quit; `n` seconds; `x` checkpoints; `d` stars,
 *   takedowns, cash, score, world, car, level, combo)
 * - `cp` a checkpoint cleared (`k` its kind; `n` seconds into the run; `x` stars then)
 * - `power` a power-up taken (`k` its kind)
 * - `earn` cash banked (`k` run / mission / level: level bonus + level-up rewards; `n` cash; `d.xp`)
 * - `spend` cash spent in the garage (`k` what on; `n` cash)
 * - `level_up` reached level `n`
 * - `world` a world picked for the next run (`k` its id)
 * - `perf` frame rate over a run (`n` average fps, `k` quality; `d` p50 / p95 frame ms, long frames over 50 ms)
 * - `setting` a setting changed by hand (`k` its name, `d.to` the new value)
 * - `error` a script error (`k` the message; `d` where, `stack`)
 */
export type TelName = 'start' | 'beat' | 'load' | 'run_start' | 'run_end' | 'cp' | 'power' | 'earn' | 'spend' | 'level_up' | 'world' | 'perf' | 'setting' | 'error';

export const TEL_NAMES: readonly TelName[] = ['start', 'beat', 'load', 'run_start', 'run_end', 'cp', 'power', 'earn', 'spend', 'level_up', 'world', 'perf', 'setting', 'error'];

/** At most this many events a batch, and this many bytes. */
export const TEL_MAX_EVENTS = 100;
export const TEL_MAX_BYTES = 48 * 1024;
/** The Worker keeps at most this many events an install a day, and this many in all a day (the free plan's writes). */
export const TEL_PER_INSTALL_DAY = 1500;
export const TEL_ALL_DAY = 35_000;
/** Events are kept this many days. */
export const TEL_KEEP_DAYS = 120;

export const TEL_ID = /^[0-9a-f]{32}$/;
export const TEL_KEY = /^[0-9a-f]{48}$/;
