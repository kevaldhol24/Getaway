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
}

const KEY = 'getaway.settings';
export const DEFAULTS: Settings = { tilt: 60, rotate: false, zoom: 'mid', shake: true, stats: false, mode: 'chase', drift: true, obstacles: true, gun: false };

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
