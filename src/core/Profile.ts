import { newProfile, noUpgrades, type Profile } from '../sim/garage';

/** The player's garage and progress, kept in this browser. Dev mode (`?dev`) keeps its own save apart. */
const KEY = 'getaway.profile';
const DEV_KEY = 'getaway.profile.dev';
let key = KEY;

export function loadProfile(dev = false): Profile {
  key = dev ? DEV_KEY : KEY;
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (raw && raw.version === 2) {
      const p: Profile = { ...newProfile(), ...raw };
      // Saves from before per-car upgrades (v0.36.0) had one set for every car: each owned car keeps it.
      if (raw.car && !raw.upgrades) for (const id of p.cars) p.upgrades[id] = { ...noUpgrades(), ...raw.car };
      delete (p as Partial<Profile> & { car?: unknown }).car;
      return p;
    }
  } catch {
    /* no save, or unreadable: start fresh */
  }
  return newProfile();
}

export function saveProfile(p: Profile): void {
  try {
    localStorage.setItem(key, JSON.stringify(p));
  } catch {
    /* private mode: progress lasts for this visit only */
  }
}
