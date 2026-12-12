import './ui/style.css';
import './ui/hud.css';
import './ui/garage.css';
import './ui/screens.css';
import { Input } from './core/Input';
import { autoFullscreen, goFullscreen } from './core/fullscreen';
import { stayAwake } from './core/wakeLock';
import { fitUi } from './core/fit';
import { loadProfile, saveProfile } from './core/Profile';
import { loadSettings, type Settings } from './core/Settings';
import { bankRun, buyCar, buyWorld, claimMission, nextWorld, worldOpen, buyWeapon, loadoutOf, pickCar, toggleEquip, xpToNext } from './sim/garage';
import { newRun, scoreOf, type CarUpgradeId, type Run, type WeaponId } from './sim/state';
import { step } from './sim/step';
import { inWater } from './sim/lakes';
import { SCORE, STEP, WORLDS, WORLD_ORDER, openExperimentWorlds, type CarId, type WorldId } from './sim/Tuning';
import { Hud } from './ui/Hud';
import { GarageScreen } from './ui/garageScreen';
import { fillResults } from './ui/resultsScreen';
import { Showroom } from './world/Showroom';
import { edgeArrows } from './ui/edgeArrows';
import { announce } from './ui/news';
import { settingsMenu } from './ui/settingsMenu';
import { View } from './world/View';
import { loadKenney } from './world/kenney';
import { LiveConfig } from './core/LiveConfig';
import { Telemetry } from './core/Telemetry';
import { Sound } from './audio/Sound';
import { Music } from './audio/music';
import { RunSounds } from './audio/runSounds';
import { Radio } from './audio/radio';
import { TutorialHint } from './ui/tutorialHint';

const gameEl = document.getElementById('game')!;
const view = new View(gameEl);
const hud = new Hud();
const showroom = new Showroom();
const garage = new GarageScreen(showroom, () => settings.models === 'kenney');
const input = new Input(gameEl);
const settings: Settings = loadSettings();
openExperimentWorlds(settings.trialWorlds);
/** Audio: music and sounds (src/audio/), volumes from Settings → Sound. Files load in the background after boot. */
const sound = new Sound();
sound.setVolumes(settings);
const music = new Music(sound);
const runSounds = new RunSounds(sound);
const radio = new Radio(sound, music);
radio.on = settings.volRadio > 0;
runSounds.onEvent = (ev) => radio.event(ev);
// Every button taps: settings switches and tabs a lighter click than the rest.
addEventListener('pointerdown', (e) => {
  const b = (e.target as Element | null)?.closest?.('button');
  if (b) sound.play(b.closest('.seg, .p-tabs') ? 'tap2' : 'tap', 0.6);
}, { capture: true });
/** Live tuning from the admin page (applied now, and between runs when a new one comes), and play statistics. */
const live = new LiveConfig();
const tel = new Telemetry(() => settings.share);
/**
 * `?dev` in the URL: unlimited cash to try every car and upgrade. It uses its own save, so the real one (and its cash)
 * is untouched; open the game without `?dev` to get back to it.
 */
const DEV = new URLSearchParams(location.search).has('dev');
const DEV_CASH = 1_000_000;
const profile = loadProfile(DEV);
tel.state = () => ({ lvl: profile.level, cash: profile.cash, config: live.version });
const touchHint = document.getElementById('touch-hint')!;
const pauseEl = document.getElementById('pause')!;
const tutorialHint = new TutorialHint();

let run: Run = newRun(1);
let phase: 'garage' | 'playing' | 'paused' | 'wrecked' | 'busted' = 'garage';
/** Busted cinematic: seconds it lasts, when a tap may skip it, and how slow the world moves meanwhile. */
const WRECK = { time: 2.8, skipAfter: 0.9, slowmo: 0.3 };
let wreckT = 0;
let acc = 0;
let last = performance.now();
let firstRun = true;
/** The last run raised the level (the results screen plays a fanfare). */
let levelledUp = false;
/** The run was left from the pause menu (for the statistics), and its frame times (ms, for the frame rate report). */
let quitting = false;
const frameMs: number[] = [];
const MAX_FRAMES = 20_000;

const resize = () => {
  fitUi();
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
    const cash = profile.cash;
    if (a.kind === 'weapon') buyWeapon(profile, a.id as WeaponId);
    else if (a.kind === 'equip') toggleEquip(profile, a.id as WeaponId);
    else if (a.kind === 'pick') pickCar(profile, a.id as CarId);
    else if (a.kind === 'buyWorld') buyWorld(profile, a.id as WorldId);
    else if (a.kind === 'claim') {
      const paid = claimMission(profile, Number(a.id));
      if (paid) tel.log('earn', 'mission', paid);
    }
    else if (a.kind === 'world') profile.world = a.id && worldOpen(profile, a.id as WorldId) ? (a.id as WorldId) : nextWorld(profile);
    else buyCar(profile, a.id as CarUpgradeId);
    // Upgrades confirm; buying a car or a world rings the coin.
    if (profile.cash < cash) sound.play(a.kind === 'car' ? 'confirm' : 'buy', 0.8);
    if (profile.cash < cash) tel.log('spend', `${a.kind === 'pick' ? 'car' : a.kind === 'car' ? 'upgrade' : a.kind === 'buyWorld' ? 'world' : a.kind}:${a.id}`, cash - profile.cash);
    if (a.kind === 'world') tel.log('world', profile.world);
    saveProfile(profile);
    showGarage(false);
  }, fresh);
  hud.show('garage');
  if (fresh) music.toGarage();
}

function start(): void {
  void goFullscreen();
  document.body.classList.remove('wrecked');
  // Drive takes the car on the turntable when you own it.
  if (phase === 'garage' && profile.cars.includes(garage.viewedCar()) && profile.carId !== garage.viewedCar()) {
    profile.carId = garage.viewedCar();
    saveProfile(profile);
  }
  // A config published since the last run takes effect now, never mid-run.
  live.beforeRun();
  const loadout = loadoutOf(profile);
  for (const id of hiddenWeapons()) delete loadout.weapons[id];
  const world = worldOpen(profile, profile.world) && WORLD_ORDER.includes(profile.world) ? profile.world : 'grass';
  // The first run teaches the controls (src/sim/tutorial.ts) until it's been finished once. That run has no lakes, so
  // a new player can't drown before the field fills up.
  const tutorial = !profile.tutorial && settings.mode === 'chase';
  run = newRun((Date.now() ^ (Math.random() * 1e9)) >>> 0, loadout, { mode: settings.mode, obstacles: settings.obstacles, drift: settings.drift, lakes: settings.lakes && WORLDS[world].water && !tutorial, pebbles: settings.pebbles, handbrake: settings.handbrake, world, tutorial });
  view.reset(loadout.carId, settings.models === 'kenney');
  input.clearTouches();
  phase = 'playing';
  hud.show(null);
  music.toChase();
  runSounds.start(loadout.carId);
  radio.reset();
  acc = 0;
  quitting = false;
  frameMs.length = 0;
  tel.log('run_start', run.options.world ?? 'grass', undefined, undefined, { car: loadout.carId, level: profile.level });
  if (firstRun && !tutorial) {
    firstRun = false;
    touchHint.classList.add('intro');
    setTimeout(() => touchHint.classList.remove('intro'), 4000);
  }
}

/** Busted: the run is banked at once (so closing the tab loses nothing), then the cinematic plays. */
function endRun(): void {
  phase = 'wrecked';
  runSounds.stop(1.2);
  music.bust();
  wreckT = 0;
  const score = scoreOf(run, SCORE.perSecond, SCORE.perTakedown, SCORE.perCash);
  const levelBefore = profile.level;
  const { levels, unlocked, worlds, cars, bonus, levelCash } = bankRun(profile, run, score);
  saveProfile(profile);
  logRunEnd(score, levelBefore, bonus + levelCash);
  levelledUp = profile.level > levelBefore;
  fillResults(run, {
    score, best: profile.best, levels, level: profile.level, xp: profile.xp, xpNext: xpToNext(profile.level),
    unlocked: unlocked.filter((id) => !hiddenWeapons().includes(id)), worlds, cars, bonus, levelCash,
  });
  const takedowns = `${run.takedowns} takedown${run.takedowns === 1 ? '' : 's'}`;
  hud.wrecked(run.bustedBy ?? 'damage', `${Math.floor(run.time / 60)}:${String(Math.floor(run.time) % 60).padStart(2, '0')}  ·  ${takedowns}`, !!WORLDS[run.options.world ?? 'grass'].lava);
}

/** Play statistics for a finished run: how it went, what it paid, and the frame rate over it. */
function logRunEnd(score: number, levelBefore: number, levelCash: number): void {
  const world = run.options.world ?? 'grass';
  tel.log('run_end', quitting ? 'quit' : run.bustedBy ?? 'damage', run.time, run.checkpoints, {
    stars: run.maxStars, takedowns: run.takedowns, cash: run.cash, score, world, car: run.loadout.carId, level: levelBefore, combo: run.bestCombo,
  });
  tel.log('earn', 'run', run.cash, undefined, { xp: run.xp });
  if (levelCash > 0) tel.log('earn', 'level', levelCash);
  for (let l = levelBefore + 1; l <= profile.level; l++) tel.log('level_up', undefined, l);
  if (frameMs.length > 30) {
    const sorted = [...frameMs].sort((a, b) => a - b);
    const avg = frameMs.reduce((a, b) => a + b, 0) / frameMs.length;
    const at = (q: number) => Math.round(sorted[Math.floor(q * (sorted.length - 1))]);
    tel.log('perf', settings.quality, 1000 / avg, undefined, { p50: at(0.5), p95: at(0.95), long: frameMs.filter((m) => m > 50).length, world });
  }
}

/** After the cinematic (or a tap), the score card. */
function showResults(): void {
  if (phase !== 'wrecked') return;
  phase = 'busted';
  hud.wrecked(null);
  // The score card sits over the grey, close-up world.
  document.body.classList.add('wrecked');
  hud.show('busted');
  music.toGarage();
  if (levelledUp) sound.play('levelUp', 0.8, 0, 1, 0.3);
}
addEventListener('pointerdown', () => phase === 'wrecked' && wreckT > WRECK.skipAfter && showResults());

// ---------- pause and settings ----------

const menu = settingsMenu(settings, profile, hud, { shownId: () => tel.shownId(), forget: () => tel.forget() }, (key, value, live) => {
  if (key.startsWith('vol')) sound.setVolumes(settings);
  radio.on = settings.volRadio > 0;
  // A slider being dragged changes the sound at once; only where it lands is logged.
  if (live) return;
  if (key === 'trialWorlds') openExperimentWorlds(settings.trialWorlds);
  tel.log('setting', key, undefined, undefined, { to: String(value) });
});

function pause(on: boolean): void {
  if (on && phase === 'playing') {
    phase = 'paused';
    runSounds.stop(0.1);
    music.pause(true);
    menu.open('run');
  } else if (!on && phase === 'paused') {
    phase = 'playing';
    hud.show(null);
    music.pause(false);
    runSounds.start();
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
  quitting = true;
  run.car.hp = 0;
  run.mode = 'busted';
  endRun();
  showResults();
});
document.addEventListener('visibilitychange', () => document.hidden && pause(true));
autoFullscreen();
stayAwake();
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
    run.brake = input.brake();
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps++ < 6 && run.mode === 'playing') {
      // Slow motion (first-run tutorial): still 60 steps a second, each a shorter slice of game time, so the car glides
      // slowly instead of jumping a few times a second.
      step(run, STEP * (run.tutorial?.scale ?? 1));
      acc -= STEP;
    }
    if (steps >= 6) acc = 0;
    if (run.options.tutorial && !run.tutorial && !profile.tutorial) {
      profile.tutorial = true;
      saveProfile(profile);
    }
    announce(run, hud);
    music.update(run.stars, run.alerted && run.stars > 0);
    runSounds.update(run, settings.rotate);
    for (const e of run.events) {
      if (e.type === 'checkpoint') tel.log('cp', run.lastKind ?? '?', run.time, run.stars);
      else if (e.type === 'power') tel.log('power', e.kind);
    }
    if (frameMs.length < MAX_FRAMES) frameMs.push(dt * 1000);
    if (run.mode === 'busted') endRun();
  }

  if (phase === 'wrecked') {
    wreckT += dt;
    view.cinematic = Math.min(1, wreckT / WRECK.time);
    if (wreckT >= WRECK.time) showResults();
  }

  // The garage shows the car on its turntable instead of the world.
  if (phase === 'garage') showroom.render(view.renderer, dt);
  else view.render(run, settings, phase === 'playing' ? dt * (run.tutorial?.scale ?? 1) : phase === 'busted' ? dt : phase === 'wrecked' ? dt * WRECK.slowmo : 0);
  run.events.length = 0;
  tutorialHint.update(phase === 'playing' ? run : null);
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

/** What the device is like, for the Tech tab (no names, no account): touch, screen, graphics chip, memory, cores. */
function deviceInfo(): Record<string, string | number | boolean | null> {
  let gpu: string | null = null;
  try {
    const gl = view.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 80);
  } catch {
    /* unknown */
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  return { touch: matchMedia('(pointer: coarse)').matches, w: screen.width, h: screen.height, dpr: devicePixelRatio, gpu, mem: nav.deviceMemory ?? null, cores: navigator.hardwareConcurrency ?? null, quality: settings.quality };
}

// Dev hooks for headless checks (?dev): window.__run() is the current run; __inWater(x, z) finds a lake.
if (new URLSearchParams(location.search).has('dev')) {
  (window as unknown as { __run: () => Run }).__run = () => run;
  (window as unknown as { __inWater: (x: number, z: number) => boolean }).__inWater = (x, z) => inWater(run, x, z);
}

// A first step builds the world round the start, so it shows behind the garage.
step(run);
run.events.length = 0;
// Load the Kenney models first (a second or so); the game falls back to its own models if they fail.
const loading = document.getElementById('loading')!;
const loadFill = loading.querySelector<HTMLElement>('.l-fill')!;
const TIPS = ['Drift through corners to shake the police.', 'Lure the police into lakes. Just don\'t follow them in.', 'Hold Turbo with one thumb, steer with the other.', 'Takedowns pay. Rocks don\'t.', 'New worlds open as you level up. Then buy them in the garage.'];
loading.querySelector('.l-tip')!.textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
await loadKenney((k) => (loadFill.style.width = `${10 + k * 90}%`));
showGarage();
tel.log('load', 'boot', performance.now());
tel.log('start', undefined, undefined, undefined, deviceInfo());
loading.classList.add('done');
// Sounds and music load after the garage is up, so they never hold up the start.
void sound.load();
setTimeout(() => loading.remove(), 500);
requestAnimationFrame(frame);
