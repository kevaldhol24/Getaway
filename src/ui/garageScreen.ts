import { CAR_IDS, CARS, GARAGE, POLICE_SKILL, WORLDS, WORLD_ORDER, type CarId } from '../sim/Tuning';
import { missionText } from '../sim/missions';
import { policeSkill, type CarUpgradeId, type RunOptions, type WeaponId } from '../sim/state';
import {
  CAR_INFO, CAR_ORDER, MAX_LEVEL, WEAPON_INFO, missionReady, WEAPON_ORDER, carPrice, carReached, partsOf, weaponPrice, weaponState, worldOpen, worldReached, xpToNext, type Profile,
} from '../sim/garage';
import type { Showroom } from '../world/Showroom';
import { ICONS, fillIcons, type IconName } from './icons';

/** What a garage button asks for: buy/upgrade a weapon, (un)equip one, upgrade the car, pick (buy) a car, pick a world. */
export type GarageAct = { kind: 'weapon' | 'equip' | 'car' | 'pick' | 'world' | 'buyWorld' | 'claim'; id: string };

/** The garage's three steps (Keval, 9 Dec 2026: option C, like a hill-climb game's garage in our look). */
type Step = 'car' | 'tune' | 'world';
const STEPS: Step[] = ['car', 'tune', 'world'];
const NEXT_LABEL: Record<Step, string> = { car: 'Tune-up', tune: 'World', world: '' };

/** A quick horizontal swipe flips the carousel (px, ms); a slower drag on the car step turns the turntable. */
const SWIPE_PX = 50;
const SWIPE_MS = 350;

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const pips = (n: number) => `<span class="pips">${Array.from({ length: MAX_LEVEL }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
const money = (n: number) => `$${n.toLocaleString('en-US')}`;

/** The police rank for a player level (POLICE_SKILL.names by skill quarters). */
export const policeName = (level: number) => POLICE_SKILL.names[Math.min(POLICE_SKILL.names.length - 1, Math.floor(policeSkill(level) * 4))];

/** Upgrade pictures: one-colour line icons (CSS colours them), drawn here so there's nothing to load. */
const line = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const PART_ICON: Record<CarUpgradeId, string> = {
  engine: line('<path d="M13 2L4.5 13.5H11L10 22l8.5-11.5H12z"/>'),
  grip: line('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/>'),
  turbo: line('<path d="M12 2.5c3 4 6 6.5 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3-1-3 0-5 0-7z"/>'),
  health: line('<path d="M12 20.5s-8-5-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 6-8 11-8 11z"/>'),
  armour: line('<path d="M12 2.5L4.5 5.5v5.5c0 5.5 3.5 8.5 7.5 10.5 4-2 7.5-5 7.5-10.5V5.5z"/>'),
};
const WEAPON_ICON = (t: string) => `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2.2"/><text x="12" y="16.3" text-anchor="middle" font-size="11" fill="currentColor" font-family="sans-serif" font-weight="700">${t}</text></svg>`;
/** What each part improves (the big title on the Tune-up step). */
const PART_TITLE: Record<CarUpgradeId, string> = { engine: 'Top speed', grip: 'Grip', turbo: 'Turbo refill', health: 'Health', armour: 'Armour' };
/** A short class for each car, shown under its name. */
const CAR_CLASS: Record<CarId, string> = { getaway: 'All-rounder', cabbie: 'Taxi', zippy: 'Hatchback', mule: 'Pickup', brute: 'Muscle car', hauler: 'Delivery truck', bolt: 'Supercar', rhino: 'Armoured truck', comet: 'Racer' };
/** Mission icons (from the HUD's icon set). */
const MISSION_ICON: Record<string, IconName> = { takedowns: 'wreck', checkpoints: 'flag', drift: 'drift', smash: 'smash', grab: 'grab', stars: 'star', survive: 'clock', combo: 'bolt', cash: 'cash' };

/** What an upgrade gives at a level, as a short value for "now → next" on the Tune-up step. */
function partValue(id: CarUpgradeId, lvl: number): string {
  const per = GARAGE.car[id].per;
  const pct = (k: number) => `${Math.round(k * 100)}%`;
  switch (id) {
    case 'health': return `+${per * lvl}`;
    case 'armour': return `-${pct(per * lvl)}`;
    case 'engine': case 'grip': return `+${pct(per * lvl)}`;
    case 'turbo': return `+${pct(per * lvl)}/s`;
  }
}

/** A car's stat (0-100) from its multipliers, shown as a number and ten segments. */
const statOf = (v: number) => Math.min(100, Math.round(v * 55));
const segs = (n: number) => `<span class="segs">${Array.from({ length: 10 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
const ico = (name: IconName) => `<i class="ico">${ICONS[name]}</i>`;

/** One item on the Tune-up step: a car part, or (Heist mode) a weapon. */
type TuneItem = { kind: 'part'; id: CarUpgradeId } | { kind: 'weapon'; id: WeaponId };

/**
 * The garage (Night Shift, v0.32.0; three steps since v0.30.0): Car → Tune-up → World. Car: the live 3D car on the
 * turntable (`Showroom`) with its name, class and stats beside it; arrows and a swipe change car. Tune-up: a parts
 * list, the picked part's next level and its Upgrade button, the car slid to the right. World: a carousel of world
 * pictures. Drive is on every step (Next only walks you on).
 */
export class GarageScreen {
  private step: Step = 'car';
  /** The car on the turntable (may be one you don't own yet), the tune item and the world in the middle. */
  private viewed: CarId = 'getaway';
  private tuneAt = 0;
  private worldAt = 0;
  private last: { p: Profile; hidden: WeaponId[]; mode: RunOptions['mode']; act: (a: GarageAct) => void } | null = null;

  /** `kit`: whether the Kenney car models are switched on (Settings → Experiments). */
  constructor(private showroom: Showroom, private kit: () => boolean) {
    $('#garage .g-nav.prev').addEventListener('click', () => this.flip(-1));
    $('#garage .g-nav.next').addEventListener('click', () => this.flip(1));
    document.querySelectorAll<HTMLButtonElement>('.g-steps button').forEach((b) => b.addEventListener('click', () => this.go(b.dataset.step as Step)));
    $('#btn-gnext').addEventListener('click', () => this.go(STEPS[Math.min(2, STEPS.indexOf(this.step) + 1)]));
    $('#btn-gback').addEventListener('click', () => (this.step === 'car' ? this.missions(true) : this.go(STEPS[STEPS.indexOf(this.step) - 1])));
    $('#btn-missions-close').addEventListener('click', () => this.missions(false));
    this.bindSwipe($('#g-stage'));
    $('#garage .g-shade').addEventListener('click', () => this.missions(false));
    fillIcons($('#garage'));
  }

  /** The car being looked at; Drive takes it if you own it. */
  viewedCar(): CarId {
    return this.viewed;
  }

  /** Arrow keys flip the carousel; Tab-like keys aren't bound (portals). */
  key(code: string): void {
    if (code === 'ArrowLeft') this.flip(-1);
    else if (code === 'ArrowRight') this.flip(1);
    else if (code === 'ArrowUp') this.go(STEPS[Math.max(0, STEPS.indexOf(this.step) - 1)]);
    else if (code === 'ArrowDown') this.go(STEPS[Math.min(2, STEPS.indexOf(this.step) + 1)]);
  }

  /** Fills the garage from the profile. `fresh` (coming into the garage) starts on the Car step with your own car. */
  fill(p: Profile, hidden: WeaponId[], mode: RunOptions['mode'], act: (a: GarageAct) => void, fresh: boolean): void {
    this.last = { p, hidden, mode, act };
    if (fresh) {
      this.viewed = p.carId;
      this.step = 'car';
      this.worldAt = Math.max(0, WORLD_ORDER.indexOf(p.world));
      this.missions(false);
    }
    $('#garage .lvlnum').textContent = String(p.level);
    $('#garage .lvl').innerHTML = mode === 'chase' ? `Level ${p.level} <span class="cops">· Police: ${policeName(p.level)}</span>` : `Level ${p.level}`;
    // The badge counts missions ready to claim (none: no badge).
    const ready = p.missions.filter(missionReady).length;
    $('#garage .g-badge-count').textContent = ready ? String(ready) : '';
    $('#garage .xpbar .fill').style.width = `${(p.xp / xpToNext(p.level)) * 100}%`;
    $('#garage .g-cash').textContent = p.cash.toLocaleString('en-US');
    $('#garage .g-best b').textContent = p.best ? p.best.toLocaleString('en-US') : '';
    $('#garage .g-best').style.display = p.best ? '' : 'none';
    $('#garage .chase-tip').style.display = mode === 'chase' && p.runs < 3 ? '' : 'none';
    $('#garage .heist-tip').style.display = mode === 'heist' && p.runs < 3 ? '' : 'none';
    $('#g-missions').innerHTML = p.missions.map((m, at) => {
      const k = Math.min(1, m.progress / m.goal);
      const done = missionReady(m);
      // Done: a Claim button pays it and deals the next mission.
      const pay = done ? `<button class="primary g-claim" data-claim="${at}">Claim $${m.reward}</button>` : `<b>$${m.reward}</b>`;
      return `<div class="g-mission ${done ? 'done' : ''}">${ico(MISSION_ICON[m.kind] ?? 'flag')}<div class="g-mtext"><span>${missionText(m)}</span><div class="g-mbarrow"><div class="meter"><div style="width:${k * 100}%"></div></div><span>${Math.min(m.progress, m.goal)}/${m.goal}</span></div></div>${pay}</div>`;
    }).join('');
    document.querySelectorAll<HTMLButtonElement>('#g-missions [data-claim]').forEach((b) => b.addEventListener('click', () => act({ kind: 'claim', id: b.dataset.claim! })));
    this.draw();
  }

  private go(step: Step): void {
    this.step = step;
    this.missions(false);
    // Tune-up and World are for a car you own (Keval, 11 Dec 2026: a car you hadn't bought looked tunable). An owned
    // car on the turntable becomes the one you drive and tune; a car not bought goes back to the one you drive.
    const p = this.last?.p;
    if (p && step !== 'car' && this.viewed !== p.carId) {
      if (p.cars.includes(this.viewed)) return this.last!.act({ kind: 'pick', id: this.viewed });
      this.viewed = p.carId;
    }
    this.draw();
  }

  private missions(on: boolean): void {
    $('#g-missions-panel').classList.toggle('hidden', !on);
    $('#garage .g-shade').classList.toggle('hidden', !on);
  }

  private tuneItems(): TuneItem[] {
    const items: TuneItem[] = CAR_ORDER.map((id) => ({ kind: 'part', id }));
    if (this.last?.mode === 'heist') for (const id of WEAPON_ORDER) if (!this.last.hidden.includes(id)) items.push({ kind: 'weapon', id });
    return items;
  }

  private flip(d: number): void {
    if (this.step === 'car') {
      const i = CAR_IDS.indexOf(this.viewed);
      this.viewed = CAR_IDS[(i + d + CAR_IDS.length) % CAR_IDS.length];
    } else if (this.step === 'tune') {
      const n = this.tuneItems().length;
      this.tuneAt = (this.tuneAt + d + n) % n;
    } else {
      this.worldAt = (this.worldAt + d + WORLD_ORDER.length) % WORLD_ORDER.length;
      // The world in the middle is the one you'll drive in, once it's unlocked.
      const w = WORLD_ORDER[this.worldAt];
      if (this.last && worldOpen(this.last.p, w) && this.last.p.world !== w) return this.last.act({ kind: 'world', id: w });
    }
    this.draw();
  }

  /** Draws the step bar, the step's content and the bottom buttons. */
  private draw(): void {
    if (!this.last) return;
    const at = STEPS.indexOf(this.step);
    document.querySelectorAll<HTMLButtonElement>('.g-steps button').forEach((b, i) => {
      b.classList.toggle('on', i === at);
      b.classList.toggle('done', i < at);
    });
    $('#garage').dataset.step = this.step;
    $('#btn-gback').firstElementChild!.textContent = this.step === 'car' ? 'Missions' : this.step === 'tune' ? 'Car' : 'Tune-up';
    $('#btn-gback').classList.toggle('g-backarrow', this.step !== 'car');
    $('#garage .g-badge-count').style.display = this.step === 'car' ? '' : 'none';
    $('#btn-gnext').firstElementChild!.textContent = NEXT_LABEL[this.step];
    $('#btn-gnext').style.visibility = this.step === 'world' ? 'hidden' : '';
    this.showroom.show(this.viewed, this.kit());
    this.showroom.frame(this.step);

    const row = $('#g-row');
    $('#garage .g-ctaslot').innerHTML = '';
    if (this.step === 'car') row.innerHTML = this.carStep();
    else if (this.step === 'tune') row.innerHTML = this.tuneStep();
    else row.innerHTML = this.worldStep();
    row.querySelectorAll<HTMLElement>('[data-flip]').forEach((el) => el.addEventListener('click', () => this.flip(Number(el.dataset.flip))));
    row.querySelectorAll<HTMLElement>('[data-at]').forEach((el) => el.addEventListener('click', () => { this.tuneAt = Number(el.dataset.at); this.draw(); }));
    document.querySelectorAll<HTMLButtonElement>('#g-row [data-kind], #garage .g-ctaslot [data-kind]').forEach((b) =>
      b.addEventListener('click', () => this.last!.act({ kind: b.dataset.kind as GarageAct['kind'], id: b.dataset.id! })),
    );
  }

  /** A yellow action button (Buy, Select, Upgrade). */
  private button(label: string, act?: { kind: GarageAct['kind']; id: string }, disabled = false, quiet = false): string {
    const data = act ? ` data-kind="${act.kind}" data-id="${act.id}"` : '';
    return `<button class="${quiet ? 'secondary' : 'primary'} g-cta"${data}${disabled ? ' disabled' : ''}>${label}</button>`;
  }

  /** Car step: name, class, stats and Buy / Select on the left; the car itself is the 3D one on the turntable. */
  private carStep(): string {
    const p = this.last!.p;
    const id = this.viewed;
    const c = CARS[id];
    const own = p.cars.includes(id);
    const at = CAR_IDS.indexOf(id);
    const next = CAR_IDS[(at + 1) % CAR_IDS.length];
    $('#garage .g-nextname').textContent = CARS[next].name;
    $('#garage .g-dots').innerHTML = CAR_IDS.map((_, k) => `<i class="${k === at ? 'on' : ''}"></i>`).join('');
    const stat = (label: string, v: number) => {
      const n = statOf(v);
      return `<div class="g-stat"><span>${label}</span>${segs(Math.round(n / 10))}<b>${n}</b></div>`;
    };
    const reached = carReached(p, id);
    const tag = p.carId === id ? '<span class="g-tag">Driving</span>' : own ? '<span class="g-tag">Owned</span>' : reached ? '' : `<span class="g-tag">${ico('lock')} Level ${c.level}</span>`;
    let cta = '';
    // Cars unlock by level, then are bought (11 Dec 2026), like worlds.
    if (p.carId !== id) cta = own ? this.button('Select', { kind: 'pick', id }) : reached ? this.button(`Buy ${money(c.price)}`, { kind: 'pick', id }, p.cash < c.price) : this.button(`Level ${c.level} · ${money(c.price)}`, undefined, true, true);
    // Buy / Select sits in the bottom bar next to Missions (Keval, 10 Dec 2026: under the stats it hit Missions).
    $('#garage .g-ctaslot').innerHTML = cta;
    return `<section class="g-info"><div class="g-kicker">Car ${at + 1}/${CAR_IDS.length}${tag}</div><h1>${c.name}</h1><div class="g-class">${CAR_CLASS[id]}</div>
      <div class="g-stats">${stat('Speed', (c.speed + c.accel) / 2)}${stat('Handling', c.turn)}${stat('Tough', (c.hp + c.mass) / 2)}</div></section>`;
  }

  /** Tune-up step: the parts list (and weapons in Heist), and what the picked one does next. */
  private tuneStep(): string {
    const p = this.last!.p;
    const items = this.tuneItems();
    const i = (this.tuneAt = Math.min(this.tuneAt, items.length - 1));
    const rows = items.map((it, k) => {
      const lvl = it.kind === 'part' ? partsOf(p)[it.id] : p.weapons[it.id] ?? 0;
      const icon = it.kind === 'part' ? PART_ICON[it.id] : WEAPON_ICON(WEAPON_INFO[it.id].icon);
      const name = it.kind === 'part' ? CAR_INFO[it.id].name.replace('Max ', '') : WEAPON_INFO[it.id].name;
      return `<button class="g-part ${k === i ? 'on' : ''}" data-at="${k}"><i class="ico">${icon}</i><b>${name}</b>${pips(lvl)}</button>`;
    }).join('');
    return `<div class="g-parts">${rows}</div><section class="g-detail">${this.tuneDetail(items[i])}</section>`;
  }

  private tuneDetail(item: TuneItem): string {
    const p = this.last!.p;
    if (item.kind === 'part') {
      const id = item.id;
      const lvl = partsOf(p)[id];
      const price = carPrice(p, id);
      const change = price === null
        ? `<div class="g-change"><em>${partValue(id, lvl)}</em></div>`
        : `<div class="g-change"><s>${partValue(id, lvl)}</s>${ico('chevron')}<em>${partValue(id, lvl + 1)}</em></div>`;
      const cta = price === null ? this.button('Maxed out', undefined, true, true) : this.button(`Upgrade ${money(price)}`, { kind: 'car', id }, p.cash < price);
      return `<div class="g-kicker">${CARS[p.carId].name} · ${CAR_INFO[id].name} · LV ${lvl}/${MAX_LEVEL}</div><h2>${PART_TITLE[id]}</h2>${change}<div class="g-about">${CAR_INFO[id].about}</div>${cta}`;
    }
    const id = item.id;
    const info = WEAPON_INFO[id];
    const state = weaponState(p, id);
    const price = weaponPrice(p, id);
    const on = p.equipped.includes(id);
    let cta: string;
    if (state === 'locked') cta = this.button(`Level ${GARAGE.weapons[id].unlock}`, undefined, true, true);
    else if (state === 'buy') cta = this.button(`Buy ${money(price!)}`, { kind: 'weapon', id }, p.cash < price!);
    else cta = this.button(on ? 'Equipped' : 'Equip', { kind: 'equip', id }, false, on) + (price !== null ? this.button(`Upgrade ${money(price)}`, { kind: 'weapon', id }, p.cash < price) : '');
    return `<div class="g-kicker">Weapon · LV ${p.weapons[id] ?? 0}/${MAX_LEVEL}</div><h2>${info.name}</h2><div class="g-about">${info.about}</div>${cta}`;
  }

  /** World step: the picked world big in the middle, its neighbours either side. */
  private worldStep(): string {
    const p = this.last!.p;
    const n = WORLD_ORDER.length;
    const i = this.worldAt;
    const id = WORLD_ORDER[i];
    const w = WORLDS[id];
    ($('#garage .g-scene') as HTMLElement).style.backgroundImage = `url(worlds/${id}.jpg)`;
    const card = (k: number, flip: number) => {
      const wid = WORLD_ORDER[(k + n) % n];
      const wd = WORLDS[wid];
      const open = worldOpen(p, wid);
      const reached = worldReached(p, wid);
      const mid = flip === 0;
      // Locked: the level it needs; reached but not bought: its price.
      const lock = open ? '' : `<div class="g-lock">${ico('lock')}<span>${reached ? money(wd.price) : `Level ${wd.level}`}</span></div>`;
      const tag = mid && open ? '<span class="g-tag y">Selected</span>' : '';
      const about = mid ? `<span>${open || reached ? wd.about : `Unlocks at level ${wd.level}`}</span>` : '';
      return `<div class="g-world ${mid ? 'g-mid' : ''} ${open ? '' : 'locked'}"${mid ? '' : ` data-flip="${flip}"`}><img src="worlds/${wid}.jpg" alt="">${lock}${tag}<div class="g-wname"><b>${wd.name}</b>${about}</div></div>`;
    };
    const grip = w.grip >= 1 ? 'Normal' : w.grip >= 0.9 ? 'Sandy' : 'Slippery';
    // Reached but not bought: Buy sits in the bottom bar (like a car's).
    if (worldReached(p, id) && !worldOpen(p, id)) $('#garage .g-ctaslot').innerHTML = this.button(`Buy ${money(w.price)}`, { kind: 'buyWorld', id }, p.cash < w.price);
    const cost = w.price === 0 ? 'Free' : worldOpen(p, id) ? 'Owned' : money(w.price);
    return `<div class="g-worlds">${card(i - 1, -1)}${card(i, 0)}${card(i + 1, 1)}</div><div class="g-wmeta"><span>World <b>${i + 1}/${n}</b></span><span>Grip <b>${grip}</b></span><span>Unlocks <b>Level ${w.level}</b></span><span>Price <b>${cost}</b></span></div>`;
  }

  /** On the Car step a slow drag turns the turntable; on every step a quick flick flips the carousel. */
  private bindSwipe(el: HTMLElement): void {
    let id = -1;
    let x0 = 0;
    let x = 0;
    let t0 = 0;
    el.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      id = e.pointerId;
      x0 = x = e.clientX;
      t0 = performance.now();
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      if (this.step === 'car') this.showroom.drag(e.clientX - x);
      x = e.clientX;
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      this.showroom.drag(0, true);
      const dx = e.clientX - x0;
      if (Math.abs(dx) > SWIPE_PX && performance.now() - t0 < SWIPE_MS) this.flip(dx < 0 ? 1 : -1);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }
}
