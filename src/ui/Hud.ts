import type { BustCause, Checkpoint, Run } from '../sim/state';
import { ICONS, fillIcons, type IconName } from './icons';
import { BUST, HEAT } from '../sim/Tuning';
import type { PowerKind } from '../sim/state';

/** Game speed (m/s) to the km/h shown: top speed (24 m/s) reads ~125, like the arcade games it's modelled on. */
const SPEEDO_SCALE = 5.2;


const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const time = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t) % 60).padStart(2, '0')}`;

/** What an edge arrow points at: a chaser, loot, the checkpoint, or a power-up (by kind). */
export type ArrowKind = 'police' | 'loot' | 'cp' | PowerKind;

/** A siren glow on the screen edge for a chaser out of view: where, which colour now, how strong (0-1). */
export type Glow = { x: number; y: number; side: boolean; red: boolean; strength: number };

export type ScreenId = 'garage' | 'busted' | 'pause';

/** The HUD and the screens (garage, heist crate, busted, pause): plain DOM over the canvas. */
export class Hud {
  private hp = $('.bar.hp');
  private hpFill = $('.bar.hp .fill');
  private cp = $('.cp');
  private cpFill = $('.cp .fill');
  private cpLabel = $('.cp span');
  private turboBtns = [...document.querySelectorAll<HTMLElement>('.turbo')];
  private speedo = $('.speedo');
  private speedNum = $('.speedo b');
  private speedBar = $('.speedo .meter i');
  private goalChip = $('.goal-chip');
  private goalIcon = $('.goal-chip .ico');
  private goalKind = $('.goal-chip .goal-kind');
  private goalDist = $('.goal-dist');
  private glowBox = $('.glows');
  private glowEls: HTMLElement[] = [];
  private goalCount = $('.goal-chip .goal-count');
  private goalIconName = '';
  private bustBar = $('.bustbar');
  private bustFill = $('.bustbar .fill');
  private stars = $('.stars');
  private heat = $('.heat');
  private clock = $('.time');
  private cash = $('.cash');
  private takedowns = $('.takedowns');
  private combo = $('.combo');
  private toastEl = $('.toast');
  private flash = $('.flash');
  private arrows = $('.arrows');
  private perf = $('.perf');
  private powers = $('.powers');
  private powersText = '';
  private arrowEls: HTMLElement[] = [];
  private lastCombo = 0;
  /** -1 until the first update, so the run's starting cash doesn't bounce. */
  private lastCash = -1;
  private starCount = -1;
  private toastTimer = 0;
  private toastAt = 0;
  private toastQueue: [string, '' | 'bad' | 'cool'][] = [];

  constructor() {
    fillIcons();
  }

  update(run: Run): void {
    const car = run.car;
    const hp = car.hp / car.maxHp;
    this.hpFill.style.width = `${Math.max(0, hp) * 100}%`;
    this.hp.classList.toggle('low', hp < 0.3);
    this.bustBar.classList.toggle('on', run.bust > 0.05);
    this.bustFill.style.width = `${Math.min(1, run.bust / BUST.time) * 100}%`;
    if (this.starCount !== run.stars) {
      this.starCount = run.stars;
      this.stars.innerHTML = [1, 2, 3, 4, 5].map((_, i) => `<i class="${i < run.stars ? 'on' : 'off'}">${ICONS.star}</i>`).join('');
      replay(this.stars, 'bump');
    }
    const cooling = run.stars > 0 && run.calm > HEAT.calmAfter;
    const chase = run.options.mode === 'chase';
    // Chase: the goal chip (what the checkpoint wants, how far, how many done). Heist: the wanted state line.
    this.heat.textContent = chase ? '' : run.stars === 0 ? 'Not wanted' : cooling ? 'Cooling down' : 'Wanted';
    const c = run.checkpoint;
    this.goalChip.style.display = chase && c ? '' : 'none';
    if (chase && c) {
      const icon: IconName = c.kind === 'drift' ? 'drift' : c.kind === 'smash' ? 'smash' : c.kind === 'grab' ? 'grab' : 'flag';
      if (icon !== this.goalIconName) {
        this.goalIcon.innerHTML = ICONS[icon];
        this.goalIconName = icon;
        this.goalChip.dataset.kind = c.kind;
      }
      this.goalKind.textContent = cpLabel(c);
      this.goalCount.textContent = `#${run.checkpoints + 1}`;
    }
    const inside = !!c && Math.hypot(run.car.x - c.x, run.car.z - c.z) < c.r;
    this.cp.classList.toggle('on', chase && !!c && c.kind !== 'grab' && (inside || c.fill > 0));
    if (c) this.cpLabel.textContent = c.kind === 'drift' ? 'DRIFT!' : c.kind === 'smash' ? 'SMASH!' : 'CHECKPOINT';
    this.cpFill.style.width = `${(c?.fill ?? 0) * 100}%`;
    const boosting = run.freeTurbo > 0 || (run.boost && run.turbo > 0);
    for (const b of this.turboBtns) {
      b.style.setProperty('--t', String(run.freeTurbo > 0 ? 1 : run.turbo));
      b.classList.toggle('on', boosting);
      b.classList.toggle('empty', run.turbo < 0.05 && run.freeTurbo <= 0);
    }
    const powers = (run.shield > 0 ? `<span class="shield">${ICONS.shield}${Math.ceil(run.shield)}</span>` : '') + (run.freeTurbo > 0 ? `<span class="boost">${ICONS.bolt}${Math.ceil(run.freeTurbo)}</span>` : '');
    if (powers !== this.powersText) this.powers.innerHTML = this.powersText = powers;
    // Arcade speedometer: game m/s shown ×5.2 as km/h (top ~125, turbo ~180).
    const kmh = Math.round(Math.hypot(run.car.vx, run.car.vz) * SPEEDO_SCALE);
    this.speedNum.textContent = String(kmh);
    this.speedBar.style.width = `${Math.min(100, (kmh / 190) * 100)}%`;
    this.speedo.classList.toggle('boost', boosting);
    this.heat.classList.toggle('cool', cooling || run.stars === 0);
    this.clock.textContent = time(run.time);
    if (run.cash !== this.lastCash) {
      this.cash.textContent = String(run.cash);
      if (run.cash > this.lastCash && this.lastCash >= 0) replay(this.cash.parentElement!, 'pop');
      this.lastCash = run.cash;
    }
    this.takedowns.textContent = String(run.takedowns);
    if (run.combo >= 2 && run.combo !== this.lastCombo) {
      this.combo.textContent = `x${run.combo} COMBO`;
      this.combo.classList.remove('on');
      void this.combo.offsetWidth;
      this.combo.classList.add('on');
    }
    if (run.combo < 2) this.combo.classList.remove('on');
    this.lastCombo = run.combo;
  }

  /** Shows a message; one already up stays at least `TOAST_MIN` ms and the new one follows it (two at most waiting). */
  toast(text: string, kind: '' | 'bad' | 'cool' = ''): void {
    const now = performance.now();
    if (now - this.toastAt < TOAST_MIN) {
      if (this.toastQueue.length < 2) this.toastQueue.push([text, kind]);
      if (this.toastQueue.length === 1) window.setTimeout(() => this.nextToast(), TOAST_MIN - (now - this.toastAt));
      return;
    }
    this.toastAt = now;
    this.toastEl.textContent = text;
    this.toastEl.className = `toast on ${kind}`;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('on'), 1800);
  }

  private nextToast(): void {
    const next = this.toastQueue.shift();
    if (!next) return;
    this.toastAt = 0;
    this.toast(next[0], next[1]);
    if (this.toastQueue.length) window.setTimeout(() => this.nextToast(), TOAST_MIN);
  }

  hit(): void {
    this.flash.classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => this.flash.classList.remove('on')));
  }

  /** Arrows at the screen edge pointing at things off screen. */
  setArrows(list: { x: number; y: number; angle: number; kind: ArrowKind }[]): void {
    while (this.arrowEls.length < list.length) {
      const el = document.createElement('div');
      el.className = 'arrow';
      el.innerHTML = ICONS.arrow;
      this.arrows.appendChild(el);
      this.arrowEls.push(el);
    }
    this.arrowEls.forEach((el, i) => {
      const a = list[i];
      el.style.display = a ? '' : 'none';
      if (!a) return;
      el.classList.toggle('loot', a.kind === 'loot');
      // Not 'cp': that class is the checkpoint bar's (hidden until you're inside a checkpoint).
      el.classList.toggle('goal', a.kind === 'cp');
      for (const k of ['repair', 'boost', 'shield', 'star']) el.classList.toggle(`pu-${k}`, a.kind === k);
      el.style.transform = `translate(${a.x}px, ${a.y}px) translate(-50%, -50%) rotate(${a.angle + Math.PI / 2}rad)`;
    });
  }

  /** Siren glows on the screen edges for chasers out of view. */
  setGlows(list: Glow[]): void {
    while (this.glowEls.length < list.length) {
      const el = document.createElement('div');
      el.className = 'glow';
      this.glowBox.appendChild(el);
      this.glowEls.push(el);
    }
    this.glowEls.forEach((el, i) => {
      const g = list[i];
      el.style.opacity = g ? String(g.strength) : '0';
      if (!g) return;
      el.className = `glow ${g.red ? 'red' : 'blue'}`;
      // A strip along the border: turned upright on the left and right edges.
      el.style.transform = `translate(${g.x}px, ${g.y}px)${g.side ? ' rotate(90deg)' : ''}`;
    });
  }

  /** The checkpoint distance by the arrow on the ground (null hides it). */
  setGoalDist(x: number, y: number, text: string | null): void {
    this.goalDist.classList.toggle('on', text !== null);
    if (text === null) return;
    if (this.goalDist.textContent !== text) this.goalDist.textContent = text;
    this.goalDist.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  }

  setPerf(text: string | null): void {
    this.perf.classList.toggle('on', text !== null);
    if (text !== null) this.perf.textContent = text;
  }

  /** The busted cinematic: grey world, big word (null ends it). */
  wrecked(by: BustCause | null, sub = '', lava = false): void {
    const el = $('#wrecked');
    document.body.classList.toggle('wrecked', by !== null);
    el.classList.toggle('hidden', by === null);
    $('#hud').classList.toggle('hidden', by !== null);
    if (by === null) return;
    el.dataset.by = by;
    el.classList.toggle('lava', lava);
    $('#wrecked .w-text').textContent = by === 'cornered' ? 'Busted' : by === 'drowned' ? (lava ? 'Burned' : 'Drowned') : 'Wrecked';
    $('#wrecked .w-sub').textContent = sub;
    // Restart the slam animation each time.
    el.classList.add('hidden');
    void el.offsetWidth;
    el.classList.remove('hidden');
  }

  show(id: ScreenId | null): void {
    for (const s of ['garage', 'busted', 'pause']) $(`#${s}`).classList.toggle('hidden', s !== id);
    $('#hud').classList.toggle('hidden', id === 'garage' || id === 'busted' || (id === 'pause' && $('#pause').dataset.from === 'garage'));
  }


}

/** A toast stays at least this long (ms) before the next one replaces it. */
const TOAST_MIN = 1100;

/** Replays a one-shot CSS animation class on an element (taking it off, forcing a reflow, putting it back). */
function replay(el: Element, cls: string): void {
  el.classList.toggle(cls, false);
  void (el as HTMLElement).offsetWidth;
  el.classList.toggle(cls, true);
}

/** The checkpoint's kind in the goal chip (a grab shows its seconds left). */

function cpLabel(c: Checkpoint): string {
  if (c.kind === 'drift') return 'DRIFT ZONE';
  if (c.kind === 'smash') return 'SMASH';
  if (c.kind === 'grab') return `GRAB ${Math.ceil(c.timeLeft)} s`;
  return 'PARK';
}
