import type { Checkpoint, Run, WeaponId, CarUpgradeId } from '../sim/state';
import { missionText, type Mission } from '../sim/missions';
import { BUST, CAR_IDS, CARS, GARAGE, HEAT, POLICE_SKILL } from '../sim/Tuning';
import { policeSkill, type PowerKind, type RunOptions } from '../sim/state';
import {
  CAR_INFO, CAR_ORDER, MAX_LEVEL, WEAPON_INFO, WEAPON_ORDER, carPrice, weaponPrice, weaponState, xpToNext, type Profile,
} from '../sim/garage';

/** Game speed (m/s) to the km/h shown: top speed (24 m/s) reads ~125, like the arcade games it's modelled on. */
const SPEEDO_SCALE = 5.2;

/** The police rank for a player level (POLICE_SKILL.names by skill quarters). */
const policeName = (level: number) => POLICE_SKILL.names[Math.min(POLICE_SKILL.names.length - 1, Math.floor(policeSkill(level) * 4))];

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const time = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t) % 60).padStart(2, '0')}`;
const pips = (n: number) => `<span class="pips">${Array.from({ length: MAX_LEVEL }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;

/** What an edge arrow points at: a chaser, loot, the checkpoint, or a power-up (by kind). */
export type ArrowKind = 'police' | 'loot' | 'cp' | PowerKind;

export type ScreenId = 'garage' | 'busted' | 'pause';

/** The HUD and the screens (garage, heist crate, busted, pause): plain DOM over the canvas. */
export class Hud {
  private hp = $('.bar.hp');
  private hpFill = $('.bar.hp .fill');
  private cp = $('.cp');
  private cpFill = $('.cp .fill');
  private cpLabel = $('.cp span');
  private turbo = $('#btn-turbo .fill');
  private speedo = $('.speedo');
  private speedNum = $('.speedo b');
  private speedFill = $('.speedo .arc .fill');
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
  private starCount = -1;
  private toastTimer = 0;
  private toastAt = 0;
  private toastQueue: [string, '' | 'bad' | 'cool'][] = [];

  update(run: Run): void {
    const car = run.car;
    const hp = car.hp / car.maxHp;
    this.hpFill.style.width = `${Math.max(0, hp) * 100}%`;
    this.hp.classList.toggle('low', hp < 0.3);
    this.bustBar.classList.toggle('on', run.bust > 0.05);
    this.bustFill.style.width = `${Math.min(1, run.bust / BUST.time) * 100}%`;
    if (this.starCount !== run.stars) {
      this.starCount = run.stars;
      this.stars.innerHTML = [1, 2, 3, 4, 5].map((_, i) => `<span class="${i < run.stars ? '' : 'off'}">★</span>`).join('');
    }
    const cooling = run.stars > 0 && run.calm > HEAT.calmAfter;
    const chase = run.options.mode === 'chase';
    this.heat.textContent = chase ? `Checkpoints ${run.checkpoints}${run.checkpoint ? `  ·  ${cpLabel(run.checkpoint)}  ${Math.round(Math.hypot(run.checkpoint.x - run.car.x, run.checkpoint.z - run.car.z))} m` : ''}` : run.stars === 0 ? 'Not wanted' : cooling ? 'Cooling down' : 'Wanted';
    const c = run.checkpoint;
    const inside = !!c && Math.hypot(run.car.x - c.x, run.car.z - c.z) < c.r;
    this.cp.classList.toggle('on', chase && !!c && c.kind !== 'grab' && (inside || c.fill > 0));
    if (c) this.cpLabel.textContent = c.kind === 'drift' ? 'DRIFT!' : c.kind === 'smash' ? 'SMASH!' : 'CHECKPOINT';
    this.cpFill.style.width = `${(c?.fill ?? 0) * 100}%`;
    this.turbo.style.width = `${run.turbo * 100}%`;
    const powers = (run.shield > 0 ? `<span class="shield">SHIELD ${Math.ceil(run.shield)}</span>` : '') + (run.freeTurbo > 0 ? `<span class="boost">BOOST ${Math.ceil(run.freeTurbo)}</span>` : '');
    if (powers !== this.powersText) this.powers.innerHTML = this.powersText = powers;
    // Arcade speedometer: game m/s shown ×5.2 as km/h (top ~125, turbo ~180).
    const kmh = Math.round(Math.hypot(run.car.vx, run.car.vz) * SPEEDO_SCALE);
    this.speedNum.textContent = String(kmh);
    this.speedFill.style.width = `${Math.min(100, (kmh / 190) * 100)}%`;
    this.speedo.classList.toggle('boost', run.freeTurbo > 0 || (run.boost && run.turbo > 0));
    this.heat.classList.toggle('cool', cooling || run.stars === 0);
    this.clock.textContent = time(run.time);
    this.cash.textContent = `$${run.cash}`;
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
      el.style.transform = `translate(${a.x}px, ${a.y}px) rotate(${a.angle + Math.PI / 2}rad)`;
    });
  }

  setPerf(text: string | null): void {
    this.perf.classList.toggle('on', text !== null);
    if (text !== null) this.perf.textContent = text;
  }

  show(id: ScreenId | null): void {
    for (const s of ['garage', 'busted', 'pause']) $(`#${s}`).classList.toggle('hidden', s !== id);
    $('#hud').classList.toggle('hidden', id === 'garage' || (id === 'pause' && $('#pause').dataset.from === 'garage'));
  }

  busted(run: Run, score: number, best: number, levels: number, level: number, unlocked: WeaponId[], missions: Mission[]): void {
    $('#busted h1').textContent = run.bustedBy === 'cornered' ? 'Boxed in!' : run.options.mode === 'chase' ? 'Wrecked' : 'Busted';
    $('#busted .result').innerHTML = `
      <span>Survived</span><b>${time(run.time)}</b>
      ${run.options.mode === 'chase' ? `<span>Checkpoints</span><b>${run.checkpoints}</b>` : `<span>Robberies</span><b>${run.robberies}</b>`}
      <span>Police wrecked</span><b>${run.takedowns}</b>
      <span>Most wanted</span><b>${run.maxStars ? '★'.repeat(run.maxStars) : 'none'}</b>
      <span>Best combo</span><b>x${Math.max(1, run.bestCombo)}</b>
      <span>XP earned</span><b>+${run.xp}</b>
      <span class="score">Cash banked</span><b class="score">$${run.cash}</b>
      <span>Score</span><b>${score}${score >= best && score > 0 ? ' (best)' : ''}</b>`;
    const lines: string[] = [];
    for (const m of missions) lines.push(`<span class="mdone">Mission done: ${missionText(m)} +$${m.reward}</span>`);
    if (levels > 0) lines.push(`Level up! You're level ${level}.`);
    // The police get better as you level up: say so when they move up a rank.
    if (levels > 0 && run.options.mode === 'chase' && policeName(level) !== policeName(level - levels))
      lines.push(`<span class="cops">The police are getting smarter: ${policeName(level)}.</span>`);
    for (const id of unlocked) lines.push(`${WEAPON_INFO[id].name} unlocked: buy it in the garage.`);
    $('#busted .unlocks').innerHTML = lines.join('<br />');
    this.show('busted');
  }

  /** Fills the garage screen from the profile; `act` is called with what was pressed. */
  garage(p: Profile, hidden: WeaponId[], mode: RunOptions['mode'], act: (a: { kind: 'weapon' | 'equip' | 'car' | 'pick'; id: string }) => void): void {
    $('#garage .lvl').innerHTML = mode === 'chase' ? `Level ${p.level} <span class="cops">· Police: ${policeName(p.level)}</span>` : `Level ${p.level}`;
    $<HTMLElement>('#garage .xpbar .fill').style.width = `${(p.xp / xpToNext(p.level)) * 100}%`;
    $('#garage .xptext').textContent = `${p.xp} / ${xpToNext(p.level)} XP`;
    $('#garage .g-cash').textContent = `$${p.cash}`;
    $('#garage .slots').textContent = `${p.equipped.length} of ${GARAGE.slots} on the car`;
    $('#garage .best').textContent = p.best ? `Best score ${p.best}` : '';
    $('#garage .chase-tip').style.display = mode === 'chase' && p.runs < 3 ? '' : 'none';
    $('#garage .heist-tip').style.display = mode === 'heist' && p.runs < 3 ? '' : 'none';
    // Chase mode has no weapons (like the game it's modelled on): the section is hidden.
    $('#g-weapons').style.display = mode === 'chase' ? 'none' : '';
    $<HTMLElement>('#garage .w-head').style.display = mode === 'chase' ? 'none' : '';

    $('#g-missions').innerHTML = p.missions.map((m) => {
      const k = Math.min(1, m.progress / m.goal);
      return `<div class="g-row mission"><div class="txt"><div class="nm">${missionText(m)}</div><div class="mbar"><div style="width:${k * 100}%"></div></div></div><div class="acts"><span class="mprog">${Math.min(m.progress, m.goal)}/${m.goal}</span><span class="mpay">$${m.reward}</span></div></div>`;
    }).join('');

    $('#g-cars').innerHTML = CAR_IDS.map((id) => {
      const c = CARS[id];
      const owned = p.cars.includes(id);
      const on = p.carId === id;
      const bar = (label: string, v: number) => `<div class="stat"><span>${label}</span><div class="sbar"><div style="width:${Math.min(100, v * 55)}%"></div></div></div>`;
      const hex = '#' + c.look.body.toString(16).padStart(6, '0');
      const btn = on ? '<span class="driving">Driving</span>' : owned ? `<button class="equip" data-kind="pick" data-id="${id}">Drive</button>` : `<button class="buy" data-kind="pick" data-id="${id}" ${p.cash < c.price ? 'disabled' : ''}>$${c.price}</button>`;
      return `<div class="car ${on ? 'on' : ''}"><div class="swatch" style="background:${hex}"></div><div class="nm">${c.name}</div><div class="ab">${c.about}</div>${bar('Speed', (c.speed + c.accel) / 2)}${bar('Handling', c.turn)}${bar('Tough', (c.hp + c.mass) / 2)}${btn}</div>`;
    }).join('');

    $('#g-weapons').innerHTML = WEAPON_ORDER.filter((id) => !hidden.includes(id)).map((id: WeaponId) => {
      const info = WEAPON_INFO[id];
      const state = weaponState(p, id);
      const lvl = p.weapons[id] ?? 0;
      const price = weaponPrice(p, id);
      const on = p.equipped.includes(id);
      let acts = '';
      if (state === 'locked') acts = `<span class="ab">Level ${GARAGE.weapons[id].unlock}</span>`;
      else if (state === 'buy') acts = `<button class="buy" data-kind="weapon" data-id="${id}" ${p.cash < price! ? 'disabled' : ''}>Buy $${price}</button>`;
      else {
        acts = `<button class="equip ${on ? 'on' : ''}" data-kind="equip" data-id="${id}">${on ? 'On car' : 'Equip'}</button>`;
        acts += price === null ? '' : `<button class="buy" data-kind="weapon" data-id="${id}" ${p.cash < price ? 'disabled' : ''}>$${price}</button>`;
      }
      return `<div class="g-row ${state === 'locked' ? 'locked' : ''} ${on ? 'on' : ''}"><div class="badge" style="background:${info.colour}">${info.icon}</div><div class="txt"><div class="nm">${info.name}${lvl ? pips(lvl) : ''}</div><div class="ab">${info.about}</div></div><div class="acts">${acts}</div></div>`;
    }).join('');

    $('#g-car').innerHTML = CAR_ORDER.map((id: CarUpgradeId) => {
      const info = CAR_INFO[id];
      const price = carPrice(p, id);
      const btn = price === null ? '<span class="ab">Max</span>' : `<button class="buy" data-kind="car" data-id="${id}" ${p.cash < price ? 'disabled' : ''}>$${price}</button>`;
      return `<div class="g-row"><div class="txt"><div class="nm">${info.name}${pips(p.car[id])}</div><div class="ab">${info.about}</div></div><div class="acts">${btn}</div></div>`;
    }).join('');

    document.querySelectorAll<HTMLButtonElement>('#garage .g-list button, #garage .g-cars button').forEach((b) =>
      b.addEventListener('click', () => act({ kind: b.dataset.kind as 'weapon' | 'equip' | 'car' | 'pick', id: b.dataset.id! })),
    );
    this.show('garage');
  }
}

/** The checkpoint's kind in the top line (a grab shows its seconds left). */
const TOAST_MIN = 1100;

function cpLabel(c: Checkpoint): string {
  if (c.kind === 'drift') return 'DRIFT ZONE';
  if (c.kind === 'smash') return 'SMASH';
  if (c.kind === 'grab') return `GRAB ${Math.ceil(c.timeLeft)} s`;
  return 'PARK';
}
