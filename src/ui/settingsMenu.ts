import { saveProfile } from '../core/Profile';
import { EXPERIMENTS_OPEN, saveSettings, type Settings } from '../core/Settings';
import { newProfile, refundAll, type Profile } from '../sim/garage';
import type { Hud } from './Hud';

/** Where the settings screen was opened from: mid-run it's the pause screen; from the garage it can reset progress. */
export type SettingsFrom = 'run' | 'garage';

/**
 * The settings / pause screen (`#pause` in index.html): the segmented switches (`.seg[data-key]`) write straight into
 * `settings` and save it; the Progress buttons reset purchases or wipe the save. Returns `open`, which shows it.
 */
export function settingsMenu(settings: Settings, profile: Profile, hud: Hud, onChange: (key: string, value: unknown) => void = () => {}): { open: (from: SettingsFrom) => void } {
  const pauseEl = document.getElementById('pause')!;

  // Tabs: Camera, Game, Experiments, Progress (Progress only from the garage).
  const tab = (name: string) => {
    pauseEl.querySelectorAll<HTMLElement>('.p-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    pauseEl.querySelectorAll<HTMLElement>('.p-panel').forEach((el) => el.classList.toggle('on', el.dataset.tab === name));
  };
  pauseEl.querySelectorAll<HTMLElement>('.p-tabs button').forEach((b) => b.addEventListener('click', () => tab(b.dataset.tab!)));
  // Experiments are locked for release (src/core/Settings.ts); the tab only shows with ?exp in the URL.
  if (!EXPERIMENTS_OPEN) pauseEl.querySelector<HTMLElement>('.p-tabs button[data-tab=exp]')?.remove();

  const sync = () =>
    document.querySelectorAll<HTMLElement>('.seg').forEach((seg) => {
      const key = seg.dataset.key as keyof Settings;
      seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('on', String(settings[key]) === b.dataset.v));
    });

  document.querySelectorAll<HTMLElement>('.seg').forEach((seg) => {
    const key = seg.dataset.key as keyof Settings;
    seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
      b.addEventListener('click', () => {
        const v = b.dataset.v!;
        const value = v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? Number(v) : v;
        (settings as unknown as Record<string, unknown>)[key] = value;
        saveSettings(settings);
        onChange(key, value);
        sync();
      }),
    );
  });

  /** A button that needs a second tap within 3 s to act (so a stray tap can't wipe anything). */
  const confirmTap = (id: string, act: () => string) => {
    const b = document.getElementById(id) as HTMLButtonElement;
    const label = b.textContent!;
    let armed = 0;
    b.addEventListener('click', () => {
      if (!armed) {
        b.textContent = 'Tap again to confirm';
        armed = window.setTimeout(() => { armed = 0; b.textContent = label; }, 3000);
        return;
      }
      clearTimeout(armed);
      armed = 0;
      b.textContent = act();
      saveProfile(profile);
      window.setTimeout(() => (b.textContent = label), 2000);
    });
  };
  confirmTap('btn-refund', () => `Done: $${refundAll(profile)} back`);
  confirmTap('btn-wipe', () => {
    Object.assign(profile, newProfile());
    return 'Done: fresh start';
  });

  const open = (from: SettingsFrom) => {
    pauseEl.dataset.from = from;
    pauseEl.querySelector('.pause-title')!.textContent = from === 'run' ? 'Paused' : 'Settings';
    document.getElementById('btn-resume')!.textContent = from === 'run' ? 'Resume' : 'Close';
    document.getElementById('btn-resume')!.classList.toggle('no-arrow', from !== 'run');
    document.getElementById('btn-quit')!.style.display = from === 'run' ? '' : 'none';
    // Resetting progress only from the garage, never mid-run (its tab is hidden by CSS when from = run).
    tab('camera');
    sync();
    hud.show('pause');
  };
  return { open };
}
