import './ui/style.css';
import { Input } from './core/Input';
import { loadProfile, saveProfile } from './core/Profile';
import { loadSettings, saveSettings, type Settings } from './core/Settings';
import { bankRun, buyCar, buyWeapon, loadoutOf, newProfile, pickCar, refundAll, toggleEquip } from './sim/garage';
import { newRun, scoreOf, type CarUpgradeId, type Run, type WeaponId } from './sim/state';
import { step } from './sim/step';
import { SCORE, STEP, type CarId } from './sim/Tuning';
import { Hud } from './ui/Hud';
import { View } from './world/View';

const gameEl = document.getElementById('game')!;
const view = new View(gameEl);
const hud = new Hud();
const input = new Input(gameEl);
const settings: Settings = loadSettings();
/**
 * `?dev` in the URL: unlimited cash to try every car and upgrade. It uses its own save, so the real one (and its cash)
 * is untouched; open the game without `?dev` to get back to it.
 */
const DEV = new URLSearchParams(location.search).has('dev');
const DEV_CASH = 1_000_000;
const profile = loadProfile(DEV);
const touchHint = document.getElementById('touch-hint')!;
const pauseEl = document.getElementById('pause')!;

let run: Run = newRun(1);
let phase: 'garage' | 'playing' | 'paused' | 'busted' = 'garage';
let acc = 0;
let last = performance.now();
let firstRun = true;

addEventListener('resize', () => view.resize(innerWidth, innerHeight));
view.resize(innerWidth, innerHeight);

// ---------- garage ----------

/** Weapons switched off in Settings → Experiments: hidden in the garage and never put on the car. */
const hiddenWeapons = (): WeaponId[] => (settings.mode === 'chase' ? ['gun', 'oil', 'mines', 'emp'] : settings.gun ? [] : ['gun']);

function showGarage(): void {
  phase = 'garage';
  // A hidden weapon frees its slot (it stays owned, so switching it back on restores it).
  const hidden = hiddenWeapons();
  profile.equipped = profile.equipped.filter((id) => !hidden.includes(id));
  if (DEV) profile.cash = Math.max(profile.cash, DEV_CASH);
  hud.garage(profile, hidden, settings.mode, (a) => {
    if (a.kind === 'weapon') buyWeapon(profile, a.id as WeaponId);
    else if (a.kind === 'equip') toggleEquip(profile, a.id as WeaponId);
    else if (a.kind === 'pick') pickCar(profile, a.id as CarId);
    else buyCar(profile, a.id as CarUpgradeId);
    saveProfile(profile);
    showGarage();
  });
}

function start(): void {
  const loadout = loadoutOf(profile);
  for (const id of hiddenWeapons()) delete loadout.weapons[id];
  run = newRun((Date.now() ^ (Math.random() * 1e9)) >>> 0, loadout, { mode: settings.mode, obstacles: settings.obstacles, drift: settings.drift });
  view.reset(loadout.carId);
  input.clearTouches();
  phase = 'playing';
  hud.show(null);
  acc = 0;
  if (firstRun) {
    firstRun = false;
    touchHint.classList.add('intro');
    setTimeout(() => touchHint.classList.remove('intro'), 4000);
  }
}

function endRun(): void {
  phase = 'busted';
  const score = scoreOf(run, SCORE.perSecond, SCORE.perTakedown, SCORE.perCash);
  const { levels, unlocked, missions } = bankRun(profile, run, score);
  saveProfile(profile);
  hud.busted(run, score, profile.best, levels, profile.level, unlocked.filter((id) => !hiddenWeapons().includes(id)), missions);
}

/** Chase mode: what the next checkpoint wants. */
const CP_NEWS = {
  park: 'Next: park in the green circle',
  drift: 'Next: drift inside the pink zone',
  smash: 'Next: smash the crates',
  grab: 'Next: grab the cash bag, quick!',
};

/** Chase mode: what each new star brings (ESCALATION in Tuning.ts), told as it arrives. */
const STAR_NEWS: Record<number, string> = {
  1: 'Wanted! Police are coming',
  2: 'More police!',
  3: 'Interceptors and spike strips!',
  4: 'Armoured vans and roadblocks!',
  5: 'Maximum heat!',
};

// ---------- pause and settings ----------

function openSettings(from: 'run' | 'garage'): void {
  pauseEl.dataset.from = from;
  pauseEl.querySelector('.pause-title')!.textContent = from === 'run' ? 'Paused' : 'Settings';
  document.getElementById('btn-resume')!.textContent = from === 'run' ? 'Resume' : 'Close';
  document.getElementById('btn-quit')!.style.display = from === 'run' ? '' : 'none';
  // Resetting progress only from the garage, never mid-run.
  (pauseEl.querySelector('.progress') as HTMLElement).style.display = from === 'garage' ? '' : 'none';
  syncSettings();
  hud.show('pause');
}

function pause(on: boolean): void {
  if (on && phase === 'playing') {
    phase = 'paused';
    openSettings('run');
  } else if (!on && phase === 'paused') {
    phase = 'playing';
    hud.show(null);
    input.clearTouches();
  }
}

function syncSettings(): void {
  document.querySelectorAll<HTMLElement>('.seg').forEach((seg) => {
    const key = seg.dataset.key as keyof Settings;
    seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('on', String(settings[key]) === b.dataset.v));
  });
}
document.querySelectorAll<HTMLElement>('.seg').forEach((seg) => {
  const key = seg.dataset.key as keyof Settings;
  seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
    b.addEventListener('click', () => {
      const v = b.dataset.v!;
      const value = v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? Number(v) : v;
      (settings as unknown as Record<string, unknown>)[key] = value;
      saveSettings(settings);
      syncSettings();
    }),
  );
});

input.onKey = (code) => {
  if ((code === 'Space' || code === 'Enter') && phase === 'garage') start();
  else if ((code === 'Space' || code === 'Enter') && phase === 'busted') showGarage();
  else if (code === 'KeyP') pause(phase === 'playing');
};
document.getElementById('btn-drive')!.addEventListener('click', start);
document.getElementById('btn-again')!.addEventListener('click', start);
document.getElementById('btn-garage')!.addEventListener('click', showGarage);
document.getElementById('btn-pause')!.addEventListener('click', () => pause(true));
input.bindTurbo(document.getElementById('btn-turbo')!);
document.getElementById('btn-settings')!.addEventListener('click', () => openSettings('garage'));
document.getElementById('btn-resume')!.addEventListener('click', () => (pauseEl.dataset.from === 'garage' ? showGarage() : pause(false)));
/** A button that needs a second tap within 3 s to act (so a stray tap can't wipe anything). */
function confirmTap(id: string, act: () => string): void {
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
}
confirmTap('btn-refund', () => `Done: $${refundAll(profile)} back`);
confirmTap('btn-wipe', () => {
  Object.assign(profile, newProfile());
  return 'Done: fresh start';
});

document.getElementById('btn-quit')!.addEventListener('click', () => {
  run.car.hp = 0;
  run.mode = 'busted';
  endRun();
});
document.addEventListener('visibilitychange', () => document.hidden && pause(true));

// ---------- per-frame ----------

/** Arrows at the screen edge for loot vans and nearby chasers out of view. */
function edgeArrows(): void {
  const w = innerWidth;
  const h = innerHeight;
  const cx = w / 2;
  const cy = h / 2;
  const list: { x: number; y: number; angle: number; kind: 'police' | 'loot' | 'cp' }[] = [];
  const add = (x: number, z: number, kind: 'police' | 'loot' | 'cp') => {
    const p = view.project(x, z, w, h);
    if (p.on) return;
    let dx = p.x - cx;
    let dy = p.y - cy;
    if (p.behind) { dx = -dx; dy = -dy; }
    const m = 26;
    const k = Math.min((w / 2 - m) / Math.abs(dx || 1e-3), (h / 2 - m) / Math.abs(dy || 1e-3));
    list.push({ x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx), kind });
  };
  const car = run.car;
  for (const p of run.police) if (p.role === 'chase' && p.wreck <= 0 && Math.hypot(p.x - car.x, p.z - car.z) < 75) add(p.x, p.z, 'police');
  for (const l of run.loot) add(l.x, l.z, 'loot');
  if (run.checkpoint) add(run.checkpoint.x, run.checkpoint.z, 'cp');
  hud.setArrows(list);
}

function reactTo(run: Run): void {
  for (const e of run.events) {
    if (e.type === 'hit') hud.hit();
    else if (e.type === 'rob') hud.toast(`Gold! +$${e.cash}`);
    else if (e.type === 'checkpoint') hud.toast(`Checkpoint! +$${e.cash}`);
    else if (e.type === 'cpNew') hud.toast(CP_NEWS[e.kind]);
    else if (e.type === 'cpMissed') hud.toast('Too slow! The cash got away', 'bad');
    else if (e.type === 'star' && e.up && run.options.mode === 'heist') hud.toast(`${'★'.repeat(e.stars)} Wanted`, 'bad');
    else if (e.type === 'star' && e.up) hud.toast(STAR_NEWS[e.stars] ?? 'More police!', 'bad');
    else if (e.type === 'heli') hud.toast('Helicopter! Dodge the red rings', 'bad');
    else if (e.type === 'star' && e.stars === 0) hud.toast('Lost them!', 'cool');
    else if (e.type === 'oil') hud.toast('Your own oil!', 'bad');
  }
}

let fpsFrames = 0;
let fpsTime = 0;
let fps = 0;

function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (phase === 'playing') {
    run.steer = input.steer();
    run.boost = input.boost();
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps++ < 6 && run.mode === 'playing') {
      step(run);
      acc -= STEP;
    }
    if (steps >= 6) acc = 0;
    reactTo(run);
    if (run.mode === 'busted') endRun();
  }

  view.render(run, settings, phase === 'playing' || phase === 'busted' ? dt : 0);
  run.events.length = 0;
  if (phase !== 'garage') {
    hud.update(run);
    edgeArrows();
  } else hud.setArrows([]);
  const held = input.held();
  touchHint.querySelector('.left')!.classList.toggle('on', phase === 'playing' && held.left);
  touchHint.querySelector('.right')!.classList.toggle('on', phase === 'playing' && held.right);

  fpsFrames++;
  fpsTime += dt;
  if (fpsTime > 0.5) {
    fps = fpsFrames / fpsTime;
    fpsFrames = 0;
    fpsTime = 0;
  }
  if (settings.stats) {
    const s = view.stats();
    hud.setPerf(`${fps.toFixed(0)} fps  ${s.calls} draws  ${(s.tris / 1000).toFixed(1)}k tris  police ${run.police.length}`);
  } else hud.setPerf(null);

  requestAnimationFrame(frame);
}

// Dev hook for headless checks (?dev): window.__run() is the current run.
if (new URLSearchParams(location.search).has('dev')) (window as unknown as { __run: () => Run }).__run = () => run;

// A first step builds the world round the start, so it shows behind the garage.
step(run);
run.events.length = 0;
showGarage();
requestAnimationFrame(frame);
