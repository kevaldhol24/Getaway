import './ui/style.css';
import { Input } from './core/Input';
import { loadBest, loadSettings, saveBest, saveSettings, type Settings } from './core/Settings';
import { newRun, scoreOf, type Run } from './sim/state';
import { step } from './sim/step';
import { SCORE, STEP } from './sim/Tuning';
import { chooseCard } from './sim/upgrades';
import { Hud } from './ui/Hud';
import { View } from './world/View';

const gameEl = document.getElementById('game')!;
const view = new View(gameEl);
const hud = new Hud();
const input = new Input(gameEl);
const settings: Settings = loadSettings();
const touchHint = document.getElementById('touch-hint')!;

let run: Run = newRun(1);
let phase: 'start' | 'playing' | 'paused' | 'levelup' | 'busted' = 'start';
let acc = 0;
let last = performance.now();
let firstRun = true;

function resize(): void {
  view.resize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();

function start(): void {
  run = newRun((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  view.reset();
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

function pick(i: number): void {
  if (phase !== 'levelup') return;
  chooseCard(run, i);
  if (run.mode === 'levelup') hud.cards(run.cards, pick);
  else {
    phase = 'playing';
    hud.show(null);
    input.clearTouches();
  }
}

function pause(on: boolean): void {
  if (on && phase === 'playing') {
    phase = 'paused';
    syncSettings();
    hud.show('pause');
  } else if (!on && phase === 'paused') {
    phase = 'playing';
    hud.show(null);
    input.clearTouches();
  }
}

input.onKey = (code) => {
  if ((code === 'Space' || code === 'Enter') && (phase === 'start' || phase === 'busted')) start();
  else if (code === 'KeyP') pause(phase === 'playing');
  else if (phase === 'levelup' && /^Digit[1-3]$/.test(code)) pick(Number(code.slice(5)) - 1);
};
document.getElementById('btn-start')!.addEventListener('click', start);
document.getElementById('btn-again')!.addEventListener('click', start);
document.getElementById('btn-pause')!.addEventListener('click', () => pause(true));
document.getElementById('btn-resume')!.addEventListener('click', () => pause(false));
document.getElementById('btn-quit')!.addEventListener('click', start);
document.addEventListener('visibilitychange', () => document.hidden && pause(true));

// Settings: segmented buttons in the pause screen.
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

const best = loadBest();
if (best) document.querySelector('#start .best')!.textContent = `Best score: ${best}`;

// Performance read-out (?stats or Settings).
let fpsFrames = 0;
let fpsTime = 0;
let fps = 0;

/** Arrows at the screen edge for police and coin bags out of view. */
function edgeArrows(): void {
  const w = innerWidth;
  const h = innerHeight;
  const cx = w / 2;
  const cy = h / 2;
  const list: { x: number; y: number; angle: number; bag: boolean }[] = [];
  const add = (x: number, z: number, bag: boolean) => {
    const p = view.project(x, z, w, h);
    if (p.on) return;
    let dx = p.x - cx;
    let dy = p.y - cy;
    if (p.behind) { dx = -dx; dy = -dy; }
    const m = 24;
    const k = Math.min((w / 2 - m) / Math.abs(dx || 1e-3), (h / 2 - m) / Math.abs(dy || 1e-3));
    list.push({ x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx), bag });
  };
  const car = run.car;
  for (const p of run.police) if (!p.parked && p.wreck <= 0 && Math.hypot(p.x - car.x, p.z - car.z) < 75) add(p.x, p.z, false);
  // Only the nearest few bags, so arrows don't clutter the edges.
  const bags = run.bags.map((b) => ({ b, d: Math.hypot(b.x - car.x, b.z - car.z) })).filter((e) => e.d < 55).sort((a, b) => a.d - b.d);
  for (const { b } of bags.slice(0, 3)) add(b.x, b.z, true);
  hud.setArrows(list);
}

function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (phase === 'playing') {
    run.steer = input.steer();
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps++ < 6 && run.mode === 'playing') {
      step(run);
      acc -= STEP;
    }
    if (steps >= 6) acc = 0;
    for (const e of run.events) if (e.type === 'hit') hud.hit();
    if (run.mode === 'levelup') {
      phase = 'levelup';
      hud.cards(run.cards, pick);
    } else if (run.mode === 'busted') {
      phase = 'busted';
      const score = scoreOf(run, SCORE.perSecond, SCORE.perTakedown, SCORE.perCoin);
      const prev = loadBest();
      if (score > prev) saveBest(score);
      document.querySelector('#start .best')!.textContent = `Best score: ${Math.max(score, prev)}`;
      hud.busted(run, score, Math.max(score, prev), score > prev && prev > 0);
    }
  }

  view.render(run, settings, phase === 'playing' ? dt : phase === 'busted' ? dt : 0);
  run.events.length = 0;
  if (phase !== 'start') {
    hud.update(run);
    edgeArrows();
  }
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

// A first step builds the world round the start, so it shows behind the start screen.
step(run);
run.events.length = 0;
hud.show('start');
requestAnimationFrame(frame);
