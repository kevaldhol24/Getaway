/** Player settings, kept in this browser (localStorage). The camera ones are the prototype's toggles. */
export interface Settings {
  tilt: 90 | 60 | 45;
  rotate: boolean;
  zoom: 'near' | 'mid' | 'far';
  shake: boolean;
  stats: boolean;
  /** Send anonymous play statistics to the ops Worker (src/core/Telemetry.ts). */
  share: boolean;
  /** Graphics: 'high' (sharp, dust and plants) or 'low' (for slower phones: lower resolution, fewer effects). */
  quality: 'high' | 'low';
  /** Music and sound volumes: 0 off, 1 low, 2 mid, 3 high (src/audio/Sound.ts VOLUME_STEPS). */
  music: 0 | 1 | 2 | 3;
  sound: 0 | 1 | 2 | 3;
  /** Police radio chatter in runs (src/audio/radio.ts). */
  radio: boolean;
  /** Experiments (Settings → Experiments): apply from the next run. */
  mode: 'chase' | 'heist';
  drift: boolean;
  obstacles: boolean;
  gun: boolean;
  /** Lakes: water on the map that drowns you (experiment, 8 Dec 2026). */
  lakes: boolean;
  /** Pebbles: small stones that bump the car but never hurt (experiment, 9 Dec 2026). */
  pebbles: boolean;
  /** Handbrake: hold both sides of the screen to slow down (experiment, 10 Dec 2026). */
  handbrake: boolean;
  /** Worlds on trial in the garage (EXPERIMENT_WORLDS in Tuning.ts; experiment). */
  trialWorlds: boolean;
  /** Kenney Car Kit models for all vehicles, or the old code-made toy cars. */
  models: 'kenney' | 'classic';
}

const KEY = 'getaway.settings';
export const DEFAULTS: Settings = { tilt: 45, rotate: true, zoom: 'far', shake: true, stats: false, share: true, quality: 'high', music: 2, sound: 3, radio: true, mode: 'chase', drift: true, obstacles: true, gun: false, lakes: true, pebbles: true, handbrake: false, trialWorlds: false, models: 'kenney' };

/**
 * Experiments locked for release (Keval, 10 Dec 2026): Chase, drift steering, lakes, pebbles, rocks and trees, new car
 * models, no roof gun. The Experiments tab is hidden and these always win over what's saved. `?exp` in the URL brings
 * the tab back and lets the saved switches through again, for trying something new (the code paths are all kept).
 */
export const EXPERIMENTS_OPEN = typeof location !== 'undefined' && new URLSearchParams(location.search).has('exp');
const LOCKED: Pick<Settings, 'mode' | 'drift' | 'obstacles' | 'gun' | 'lakes' | 'pebbles' | 'handbrake' | 'trialWorlds' | 'models'> = { mode: 'chase', drift: true, obstacles: true, gun: false, lakes: true, pebbles: true, handbrake: false, trialWorlds: false, models: 'kenney' };

export function loadSettings(): Settings {
  try {
    const s = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}'), ...(EXPERIMENTS_OPEN ? {} : LOCKED) };
    if (new URLSearchParams(location.search).has('stats')) s.stats = true;
    return s;
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode: settings last for this visit only */
  }
}
