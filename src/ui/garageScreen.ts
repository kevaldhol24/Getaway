import { CAR_IDS, CARS, GARAGE, POLICE_SKILL, WORLDS, WORLD_ORDER, type CarId, type WorldId } from '../sim/Tuning';
import { missionText } from '../sim/missions';
import { policeSkill, type CarUpgradeId, type RunOptions, type WeaponId } from '../sim/state';
import {
  CAR_INFO, CAR_ORDER, MAX_LEVEL, WEAPON_INFO, WEAPON_ORDER, carPrice, weaponPrice, weaponState, worldOpen, xpToNext, type Profile,
} from '../sim/garage';
import type { Showroom } from '../world/Showroom';

/** What a garage button asks for: buy/upgrade a weapon, (un)equip one, upgrade the car, pick (buy) a car, pick a world. */
export type GarageAct = { kind: 'weapon' | 'equip' | 'car' | 'pick' | 'world'; id: string };

/** The garage's three steps (Keval, 9 Dec 2026: option C, like a hill-climb game's garage in our look). */
type Step = 'car' | 'tune' | 'world';
const STEPS: Step[] = ['car', 'tune', 'world'];
const NEXT_LABEL: Record<Step, string> = { car: 'Next: Tune-up ›', tune: 'Next: World ›', world: '' };

/** A quick horizontal swipe flips the carousel (px, ms); a slower drag on the car step turns the turntable. */
const SWIPE_PX = 50;
const SWIPE_MS = 350;
/** The screen the garage is laid out for; larger ones zoom it. */
const DESIGN = { w: 844, h: 390 };

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const pips = (n: number) => `<span class="pips">${Array.from({ length: MAX_LEVEL }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
const money = (n: number) => `$${n.toLocaleString('en-US')}`;

/** The police rank for a player level (POLICE_SKILL.names by skill quarters). */
export const policeName = (level: number) => POLICE_SKILL.names[Math.min(POLICE_SKILL.names.length - 1, Math.floor(policeSkill(level) * 4))];

/** Upgrade pictures (flat neon, drawn here so there's nothing to load). */
const PART_ICON: Record<CarUpgradeId, string> = {
  engine: '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="#ffe35c" stroke="#07051a" stroke-width="1"/></svg>',
  grip: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#2a2a3a" stroke="#22e6ff" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="#b8c0d8"/></svg>',
  turbo: '<svg viewBox="0 0 24 24"><path d="M12 2c3 4 7 7 7 12a7 7 0 0 1-14 0c0-3 2-5 3-7 1 2 2 3 3 3-1-3 0-6 1-8z" fill="#ff5f6d"/><path d="M12 12c2 2 3 3 3 5a3 3 0 0 1-6 0c0-2 2-3 3-5z" fill="#ffe35c"/></svg>',
  health: '<svg viewBox="0 0 24 24"><path d="M12 21s-8-5-8-11a5 5 0 0 1 8-3 5 5 0 0 1 8 3c0 6-8 11-8 11z" fill="#ff2bd6"/></svg>',
  armour: '<svg viewBox="0 0 24 24"><path d="M12 2 4 5v6c0 6 4 9 8 11 4-2 8-5 8-11V5z" fill="#22e6ff" opacity=".85"/></svg>',
};
const WEAPON_ICON = (c: string, t: string) => `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="${c}"/><text x="12" y="16.5" text-anchor="middle" font-size="12" fill="#07051a" font-family="sans-serif" font-weight="700">${t}</text></svg>`;

/** What an upgrade does at a level, for "now → next" on the big card. */
function partEffect(id: CarUpgradeId, lvl: number): string {
  const per = GARAGE.car[id].per;
  const pct = (k: number) => `${Math.round(k * 100)}%`;
  switch (id) {
    case 'health': return `+${per * lvl} health`;
    case 'armour': return `${pct(per * lvl)} less damage`;
    case 'engine': return `+${pct(per * lvl)} top speed`;
    case 'grip': return `+${pct(per * lvl)} grip`;
    case 'turbo': return `+${pct(per * lvl)}/s turbo refill`;
  }
}

/** One item on the Tune-up step: a car part, or (Heist mode) a weapon. */
type TuneItem = { kind: 'part'; id: CarUpgradeId } | { kind: 'weapon'; id: WeaponId };

/**
 * The garage (Neon Street, v0.30.0): three steps, Car → Tune-up → World, each a carousel with one big card in the
 * middle and its neighbours either side. Drive is on every step (Next only walks you on). The car step's big card is
 * see-through in the middle: the live 3D car on the turntable (`Showroom`) shows there; the side cards use pictures
 * the Showroom renders once per car.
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
    showroom.onThumb = () => this.step === 'car' && this.draw();
    this.bindSwipe($('#g-stage'));
    // The layout is drawn for a landscape phone (844 × 390); bigger screens scale it all up together.
    const fit = () => ($('#garage').style.zoom = String(Math.max(1, Math.min(innerHeight / DESIGN.h, innerWidth / DESIGN.w))));
    addEventListener('resize', fit);
    fit();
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
    $('#garage .xpbar .fill').style.width = `${(p.xp / xpToNext(p.level)) * 100}%`;
    $('#garage .g-cash').textContent = p.cash.toLocaleString('en-US');
    $('#garage .g-best').textContent = p.best ? `BEST ${p.best}` : '';
    $('#garage .g-best').style.display = p.best ? '' : 'none';
    $('#garage .chase-tip').style.display = mode === 'chase' && p.runs < 3 ? '' : 'none';
    $('#garage .heist-tip').style.display = mode === 'heist' && p.runs < 3 ? '' : 'none';
    $('#g-missions').innerHTML = p.missions.map((m) => {
      const k = Math.min(1, m.progress / m.goal);
      return `<div class="g-mission"><div class="g-mrow"><span>${missionText(m)}</span><b>$${m.reward}</b></div><div class="g-mbar"><div style="width:${k * 100}%"></div></div></div>`;
    }).join('');
    this.draw();
  }

  private go(step: Step): void {
    this.step = step;
    this.missions(false);
    this.draw();
  }

  private missions(on: boolean): void {
    $('#g-missions-panel').classList.toggle('hidden', !on);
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

  /** Draws the step bar, the three cards, the dots and the bottom buttons. */
  private draw(): void {
    if (!this.last) return;
    const { p } = this.last;
    const at = STEPS.indexOf(this.step);
    document.querySelectorAll<HTMLButtonElement>('.g-steps button').forEach((b, i) => {
      b.classList.toggle('on', i === at);
      b.classList.toggle('done', i < at);
    });
    $('#garage').dataset.step = this.step;
    $('#btn-gback').firstElementChild!.textContent = this.step === 'car' ? 'Missions' : '‹ Back';
    $('#btn-gnext').firstElementChild!.textContent = NEXT_LABEL[this.step];
    $('#btn-gnext').style.visibility = this.step === 'world' ? 'hidden' : '';
    this.showroom.show(this.viewed, this.kit());

    let n = 0;
    let i = 0;
    let card: (k: number) => string;
    if (this.step === 'car') {
      n = CAR_IDS.length;
      i = CAR_IDS.indexOf(this.viewed);
      card = (k) => this.carCard(CAR_IDS[k], k === i);
    } else if (this.step === 'tune') {
      const items = this.tuneItems();
      n = items.length;
      i = this.tuneAt = Math.min(this.tuneAt, n - 1);
      card = (k) => this.tuneCard(items[k], k === i);
    } else {
      n = WORLD_ORDER.length;
      i = this.worldAt;
      card = (k) => this.worldCard(WORLD_ORDER[k], k === i);
    }
    const prev = (i - 1 + n) % n;
    const next = (i + 1) % n;
    $('#g-row').innerHTML = `<div class="g-side" data-flip="-1">${card(prev)}</div>${card(i)}<div class="g-side" data-flip="1">${card(next)}</div>`;
    $('#garage .g-dots').innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
    $('#g-row').querySelectorAll<HTMLElement>('[data-flip]').forEach((el) => el.addEventListener('click', () => this.flip(Number(el.dataset.flip))));
    $('#g-row').querySelectorAll<HTMLButtonElement>('.g-mid [data-kind]').forEach((b) =>
      b.addEventListener('click', () => this.last!.act({ kind: b.dataset.kind as GarageAct['kind'], id: b.dataset.id! })),
    );
    void p;
  }

  /** The big card's action button: skewed with the card (its edges parallel to the card's border). */
  private button(label: string, cls: string, act?: { kind: GarageAct['kind']; id: string }, disabled = false): string {
    const data = act ? ` data-kind="${act.kind}" data-id="${act.id}"` : '';
    return `<button class="g-cta ${cls}"${data}${disabled ? ' disabled' : ''}><span>${label}</span></button>`;
  }

  private carCard(id: CarId, mid: boolean): string {
    const p = this.last!.p;
    const c = CARS[id];
    const own = p.cars.includes(id);
    const bar = (label: string, v: number) => `<div class="g-stat"><span>${label}</span><i><b style="width:${Math.min(100, v * 55)}%"></b></i></div>`;
    const stats = bar('Speed', (c.speed + c.accel) / 2) + bar('Handling', c.turn) + bar('Tough', (c.hp + c.mass) / 2);
    let cta: string;
    if (p.carId === id) cta = this.button('Driving this', 'ok');
    else if (own) cta = this.button('Select', 'go', { kind: 'pick', id });
    else cta = this.button(`Buy ${money(c.price)}`, 'buy', { kind: 'pick', id }, p.cash < c.price);
    const pic = this.showroom.thumb(id, this.kit());
    // The big card leaves its middle clear for the live 3D car on the turntable.
    const look = mid ? '<div class="g-hole"></div>' : `<div class="g-pic">${pic ? `<img src="${pic}" alt="" class="${own || p.cash >= c.price ? '' : 'dim'}">` : ''}</div>`;
    return `<div class="g-card ${mid ? 'g-mid g-carmid' : ''}"><div class="g-head"><b>${c.name}</b>${own ? '<em class="own">Owned</em>' : ''}</div><div class="g-about">${c.about}</div>${look}<div class="g-stats">${stats}</div>${cta}</div>`;
  }

  private tuneCard(item: TuneItem, mid: boolean): string {
    const p = this.last!.p;
    if (item.kind === 'part') {
      const id = item.id;
      const lvl = p.car[id];
      const price = carPrice(p, id);
      const info = CAR_INFO[id];
      const cta = price === null ? this.button('Maxed out', 'ok') : this.button(mid ? `Upgrade ${money(price)}` : money(price), 'buy', { kind: 'car', id }, p.cash < price);
      const change = mid ? `<div class="g-change">${price === null ? partEffect(id, lvl) : `${partEffect(id, lvl)} → <b>${partEffect(id, lvl + 1)}</b>`}</div>` : '';
      return `<div class="g-card ${mid ? 'g-mid' : ''}"><div class="g-head"><b>${info.name}</b><em>LV ${lvl}/${MAX_LEVEL}</em></div><div class="g-icon">${PART_ICON[id]}</div><div class="g-about">${info.about}</div>${change}${pips(lvl)}${cta}</div>`;
    }
    const id = item.id;
    const info = WEAPON_INFO[id];
    const state = weaponState(p, id);
    const price = weaponPrice(p, id);
    const on = p.equipped.includes(id);
    let cta: string;
    if (state === 'locked') cta = this.button(`Level ${GARAGE.weapons[id].unlock}`, 'no', undefined, true);
    else if (state === 'buy') cta = this.button(`Buy ${money(price!)}`, 'buy', { kind: 'weapon', id }, p.cash < price!);
    else cta = this.button(on ? 'Equipped' : 'Equip', on ? 'ok' : 'go', { kind: 'equip', id }) + (price !== null && mid ? this.button(`Upgrade ${money(price)}`, 'buy', { kind: 'weapon', id }, p.cash < price) : '');
    return `<div class="g-card ${mid ? 'g-mid' : ''}"><div class="g-head"><b>${info.name}</b><em>LV ${p.weapons[id] ?? 0}/${MAX_LEVEL}</em></div><div class="g-icon">${WEAPON_ICON(info.colour, info.icon)}</div><div class="g-about">${info.about}</div>${pips(p.weapons[id] ?? 0)}${cta}</div>`;
  }

  private worldCard(id: WorldId, mid: boolean): string {
    const p = this.last!.p;
    const w = WORLDS[id];
    const open = worldOpen(p, id);
    const line = open ? w.about : `Unlocks at level ${w.level}`;
    const tag = mid ? (open ? '<em class="own">Driving here</em>' : '<em class="lock">Locked</em>') : '';
    return `<div class="g-card g-world ${mid ? 'g-mid' : ''}"><img src="worlds/${id}.jpg" alt="" class="${open ? '' : 'dim'}"><div class="g-head"><b>${w.name}</b>${tag}</div><div class="g-about">${line}</div></div>`;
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
