/** Player settings, kept in this browser (localStorage). The camera ones are the prototype's toggles. */
export interface Settings {
  tilt: 90 | 60 | 45;
  rotate: boolean;
  zoom: 'near' | 'mid' | 'far';
  shake: boolean;
  stats: boolean;
  /** Experiments (Settings → Experiments): apply from the next run. */
  mode: 'chase' | 'heist';
  drift: boolean;
  obstacles: boolean;
  gun: boolean;
  /** Hills and lakes: uneven ground with jumps, and lakes that slow you (experiment, 8 Dec 2026). */
  terrain: boolean;
  /** Kenney Car Kit models for all vehicles, or the old code-made toy cars. */
  models: 'kenney' | 'classic';
}

const KEY = 'getaway.settings';
export const DEFAULTS: Settings = { tilt: 45, rotate: true, zoom: 'far', shake: true, stats: false, mode: 'chase', drift: true, obstacles: true, gun: false, terrain: true, models: 'kenney' };

export function loadSettings(): Settings {
  try {
    const s = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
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
