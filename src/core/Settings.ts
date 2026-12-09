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
  /** Experiments (Settings → Experiments): apply from the next run. */
  mode: 'chase' | 'heist';
  drift: boolean;
  obstacles: boolean;
  gun: boolean;
  /** Lakes: water on the map that drowns you (experiment, 8 Dec 2026). */
  lakes: boolean;
  /** Pebbles: small stones that bump the car but never hurt (experiment, 9 Dec 2026). */
  pebbles: boolean;
  /** Kenney Car Kit models for all vehicles, or the old code-made toy cars. */
  models: 'kenney' | 'classic';
}

const KEY = 'getaway.settings';
export const DEFAULTS: Settings = { tilt: 45, rotate: true, zoom: 'far', shake: true, stats: false, share: true, quality: 'high', mode: 'chase', drift: true, obstacles: true, gun: false, lakes: true, pebbles: true, models: 'kenney' };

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
