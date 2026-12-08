import './ui/style.css';
import './ui/hud.css';
import './ui/garage.css';
import './ui/screens.css';
import { Input } from './core/Input';
import { autoFullscreen, goFullscreen } from './core/fullscreen';
import { loadProfile, saveProfile } from './core/Profile';
import { loadSettings, type Settings } from './core/Settings';
import { bankRun, buyCar, nextWorld, worldOpen, buyWeapon, loadoutOf, pickCar, toggleEquip, xpToNext } from './sim/garage';
import { newRun, scoreOf, type CarUpgradeId, type Run, type WeaponId } from './sim/state';
import { step } from './sim/step';
import { SCORE, STEP, type CarId } from './sim/Tuning';
import { Hud } from './ui/Hud';
import { GarageScreen } from './ui/garageScreen';
import { fillResults } from './ui/resultsScreen';
import { Showroom } from './world/Showroom';
import { edgeArrows } from './ui/edgeArrows';
import { announce } from './ui/news';
import { settingsMenu } from './ui/settingsMenu';
import { View } from './world/View';
import { loadKenney } from './world/kenney';

const gameEl = document.getElementById('game')!;
const view = new View(gameEl);
const hud = new Hud();
const showroom = new Showroom();
const garage = new GarageScreen(showroom, () => settings.models === 'kenney');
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
let phase: 'garage' | 'playing' | 'paused' | 'wrecked' | 'busted' = 'garage';
/** Busted cinematic: seconds it lasts, when a tap may skip it, and how slow the world moves meanwhile. */
const WRECK = { time: 2.8, skipAfter: 0.9, slowmo: 0.3 };
let wreckT = 0;
let acc = 0;
let last = performance.now();
let firstRun = true;

const resize = () => {
  view.resize(innerWidth, innerHeight);
  showroom.resize(innerWidth, innerHeight);
};
addEventListener('resize', resize);
resize();

// ---------- garage ----------

/** Weapons switched off in Settings → Experiments: hidden in the garage and never put on the car. */
const hiddenWeapons = (): WeaponId[] => (settings.mode === 'chase' ? ['gun', 'oil', 'mines', 'emp'] : settings.gun ? [] : ['gun']);

/** Opens (or refreshes, `fresh` false, after a purchase) the garage. */
function showGarage(fresh = true): void {
  phase = 'garage';
  document.body.classList.remove('wrecked');
  // A hidden weapon frees its slot (it stays owned, so switching it back on restores it).
  const hidden = hiddenWeapons();
  profile.equipped = profile.equipped.filter((id) => !hidden.includes(id));
  if (DEV) profile.cash = Math.max(profile.cash, DEV_CASH);
  garage.fill(profile, hidden, settings.mode, (a) => {
    if (a.kind === 'weapon') buyWeapon(profile, a.id as WeaponId);
    else if (a.kind === 'equip') toggleEquip(profile, a.id as WeaponId);
    else if (a.kind === 'pick') pickCar(profile, a.id as CarId);
    else if (a.kind === 'world') profile.world = nextWorld(profile);
    else buyCar(profile, a.id as CarUpgradeId);
    saveProfile(profile);
    showGarage(false);
  }, fresh);
  hud.show('garage');
}

function start(): void {
  void goFullscreen();
  document.body.classList.remove('wrecked');
  // Drive takes the car on the turntable when you own it.
  if (phase === 'garage' && profile.cars.includes(garage.viewedCar()) && profile.carId !== garage.viewedCar()) {
    profile.carId = garage.viewedCar();
    saveProfile(profile);
  }
  const loadout = loadoutOf(profile);
  for (const id of hiddenWeapons()) delete loadout.weapons[id];
  run = newRun((Date.now() ^ (Math.random() * 1e9)) >>> 0, loadout, { mode: settings.mode, obstacles: settings.obstacles, drift: settings.drift, lakes: settings.lakes, world: worldOpen(profile, profile.world) ? profile.world : 'grass' });
  view.reset(loadout.carId, settings.models === 'kenney');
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

/** Busted: the run is banked at once (so closing the tab loses nothing), then the cinematic plays. */
function endRun(): void {
  phase = 'wrecked';
  wreckT = 0;
  const score = scoreOf(run, SCORE.perSecond, SCORE.perTakedown, SCORE.perCash);
  const { levels, unlocked, worlds, missions } = bankRun(profile, run, score);
  saveProfile(profile);
  fillResults(run, {
    score, best: profile.best, levels, level: profile.level, xp: profile.xp, xpNext: xpToNext(profile.level),
    unlocked: unlocked.filter((id) => !hiddenWeapons().includes(id)), worlds, missions,
  });
  const takedowns = `${run.takedowns} takedown${run.takedowns === 1 ? '' : 's'}`;
  hud.wrecked(run.bustedBy ?? 'damage', `${Math.floor(run.time / 60)}:${String(Math.floor(run.time) % 60).padStart(2, '0')}  ·  ${takedowns}`);
}

/** After the cinematic (or a tap), the score card. */
function showResults(): void {
  if (phase !== 'wrecked') return;
  phase = 'busted';
  hud.wrecked(null);
  // The score card sits over the grey, close-up world.
  document.body.classList.add('wrecked');
  hud.show('busted');
}
addEventListener('pointerdown', () => phase === 'wrecked' && wreckT > WRECK.skipAfter && showResults());

// ---------- pause and settings ----------

const menu = settingsMenu(settings, profile, hud);

function pause(on: boolean): void {
  if (on && phase === 'playing') {
    phase = 'paused';
    menu.open('run');
  } else if (!on && phase === 'paused') {
    phase = 'playing';
    hud.show(null);
    input.clearTouches();
  }
}

input.onKey = (code) => {
  if ((code === 'Space' || code === 'Enter') && phase === 'garage') start();
  else if ((code === 'Space' || code === 'Enter') && phase === 'busted') showGarage();
  else if ((code === 'Space' || code === 'Enter') && phase === 'wrecked' && wreckT > WRECK.skipAfter) showResults();
  else if (code === 'KeyP') pause(phase === 'playing');
  else if (phase === 'garage') garage.key(code);
};
document.getElementById('btn-drive')!.addEventListener('click', start);
document.getElementById('btn-again')!.addEventListener('click', start);
document.getElementById('btn-garage')!.addEventListener('click', () => showGarage());
document.getElementById('btn-pause')!.addEventListener('click', () => pause(true));
for (const id of ['btn-turbo-l', 'btn-turbo-r']) input.bindTurbo(document.getElementById(id)!);
document.getElementById('btn-settings')!.addEventListener('click', () => menu.open('garage'));
document.getElementById('btn-resume')!.addEventListener('click', () => (pauseEl.dataset.from === 'garage' ? showGarage(false) : pause(false)));
document.getElementById('btn-quit')!.addEventListener('click', () => {
  run.car.hp = 0;
  run.mode = 'busted';
  endRun();
  showResults();
});
document.addEventListener('visibilitychange', () => document.hidden && pause(true));
autoFullscreen();
// Turning the phone upright mid-run pauses it (the rotate cover is showing).
matchMedia('(orientation: portrait) and (pointer: coarse)').addEventListener('change', (e) => e.matches && pause(true));

// ---------- per-frame ----------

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
    announce(run, hud);
    if (run.mode === 'busted') endRun();
  }

  if (phase === 'wrecked') {
    wreckT += dt;
    view.cinematic = Math.min(1, wreckT / WRECK.time);
    if (wreckT >= WRECK.time) showResults();
  }

  // The garage shows the car on its turntable instead of the world.
  if (phase === 'garage') showroom.render(view.renderer, dt);
  else view.render(run, settings, phase === 'playing' || phase === 'busted' ? dt : phase === 'wrecked' ? dt * WRECK.slowmo : 0);
  run.events.length = 0;
  if (phase !== 'garage') {
    hud.update(run);
    edgeArrows(run, view, hud, last / 1000);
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
// Load the Kenney models first (a second or so); the game falls back to its own models if they fail.
await loadKenney();
showGarage();
requestAnimationFrame(frame);
