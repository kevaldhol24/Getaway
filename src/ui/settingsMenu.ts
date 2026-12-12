import { saveProfile } from '../core/Profile';
import { EXPERIMENTS_OPEN, saveSettings, type Settings } from '../core/Settings';
import { privacyHtml } from '../legal/privacy';
import { creditsHtml } from '../legal/credits';
import { newProfile, refundAll, type Profile } from '../sim/garage';
import type { Hud } from './Hud';

/** Where the settings screen was opened from: mid-run it's the pause screen; from the garage it can reset progress. */
export type SettingsFrom = 'run' | 'garage';

/** What the Privacy tab needs from the statistics (src/core/Telemetry.ts). */
export interface PrivacyHooks {
  shownId: () => string | null;
  forget: () => Promise<boolean>;
}

/**
 * The settings / pause screen (`#pause` in index.html): the segmented switches (`.seg[data-key]`) write straight into
 * `settings` and save it; the Progress buttons reset purchases or wipe the save. Returns `open`, which shows it.
 */
export function settingsMenu(settings: Settings, profile: Profile, hud: Hud, privacy: PrivacyHooks, onChange: (key: string, value: unknown, live?: boolean) => void = () => {}): { open: (from: SettingsFrom) => void } {
  const pauseEl = document.getElementById('pause')!;

  // Tabs: Camera, Sound, Game, Experiments, Progress (only from the garage), Privacy.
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

  // Volume sliders (Settings → Sound): the sound follows the thumb; saved when it's let go.
  document.querySelectorAll<HTMLInputElement>('.vol input').forEach((input) => {
    const key = input.dataset.key as 'volMusic' | 'volSound' | 'volSiren' | 'volRadio';
    const label = input.nextElementSibling as HTMLElement;
    const show = () => {
      input.value = String(settings[key]);
      label.textContent = settings[key] ? String(settings[key]) : 'Off';
      input.style.setProperty('--v', `${settings[key]}%`);
    };
    show();
    input.addEventListener('input', () => { settings[key] = Number(input.value); show(); onChange(key, settings[key], true); });
    input.addEventListener('change', () => { saveSettings(settings); onChange(key, settings[key]); });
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

  // Privacy: the whole policy (the same text as the public privacy.html), the stats ID and "Delete my stats".
  const ppText = document.getElementById('pp-text')!;
  const ppId = document.getElementById('pp-id')!;
  const showId = () => (ppId.textContent = privacy.shownId() ?? 'none yet');
  const forgetBtn = document.getElementById('btn-forget') as HTMLButtonElement;
  const forgetLabel = forgetBtn.textContent!;
  let forgetArmed = 0;
  forgetBtn.addEventListener('click', async () => {
    if (forgetBtn.disabled) return;
    if (!forgetArmed) {
      forgetBtn.textContent = 'Tap again to delete';
      forgetArmed = window.setTimeout(() => { forgetArmed = 0; forgetBtn.textContent = forgetLabel; }, 3000);
      return;
    }
    clearTimeout(forgetArmed);
    forgetArmed = 0;
    forgetBtn.disabled = true;
    forgetBtn.textContent = 'Deleting...';
    forgetBtn.textContent = (await privacy.forget()) ? 'Deleted' : 'No connection: try later';
    showId();
    window.setTimeout(() => { forgetBtn.textContent = forgetLabel; forgetBtn.disabled = false; }, 2500);
  });
  const tabBtn = pauseEl.querySelector<HTMLElement>('.p-tabs button[data-tab=privacy]')!;
  tabBtn.addEventListener('click', () => {
    if (!ppText.childElementCount) {
      ppText.innerHTML = privacyHtml();
      // Links leave the game in a new tab (the mail app for the contact address).
      ppText.querySelectorAll('a').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
    }
    showId();
  });

  // Credits: every third-party track, sound, model and font with its licence (src/legal/credits.ts).
  const creditsText = document.getElementById('credits-text')!;
  pauseEl.querySelector<HTMLElement>('.p-tabs button[data-tab=credits]')!.addEventListener('click', () => {
    if (creditsText.childElementCount) return;
    creditsText.innerHTML = creditsHtml();
    creditsText.querySelectorAll('a').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
  });

  // Game → Controls tutorial: the thumb hints play again at the start of the next run.
  const tutBtn = document.getElementById('btn-tutorial')!;
  tutBtn.addEventListener('click', () => {
    profile.tutorial = false;
    saveProfile(profile);
    tutBtn.textContent = 'Next run';
  });

  const open = (from: SettingsFrom) => {
    tutBtn.textContent = profile.tutorial ? 'Show again' : 'Next run';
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
