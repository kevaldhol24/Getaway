import { newProfile, type Profile } from '../sim/garage';

/** The player's garage and progress, kept in this browser. */
const KEY = 'getaway.profile';

export function loadProfile(): Profile {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (raw && raw.version === 2) return { ...newProfile(), ...raw, car: { ...newProfile().car, ...raw.car } };
  } catch {
    /* no save, or unreadable: start fresh */
  }
  return newProfile();
}

export function saveProfile(p: Profile): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* private mode: progress lasts for this visit only */
  }
}
