/** Player settings, kept in this browser (localStorage). The camera ones are the prototype's toggles. */
export interface Settings {
  tilt: 90 | 60 | 45;
  rotate: boolean;
  zoom: 'near' | 'mid' | 'far';
  shake: boolean;
  stats: boolean;
}

const KEY = 'getaway.settings';
export const DEFAULTS: Settings = { tilt: 60, rotate: false, zoom: 'mid', shake: true, stats: false };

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

export function loadBest(): number {
  try {
    return Number(localStorage.getItem('getaway.best') ?? 0);
  } catch {
    return 0;
  }
}

export function saveBest(score: number): void {
  try {
    localStorage.setItem('getaway.best', String(score));
  } catch {
    /* ignore */
  }
}
