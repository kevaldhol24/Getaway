import { WORLDS, WORLD_ORDER } from '../sim/Tuning';
import { worldOpen } from '../sim/garage';
import { missionText } from '../sim/missions';
import { CAR_IDS, CARS, GARAGE, POLICE_SKILL, type CarId } from '../sim/Tuning';
import { policeSkill, type CarUpgradeId, type RunOptions, type WeaponId } from '../sim/state';
import {
  CAR_INFO, CAR_ORDER, MAX_LEVEL, WEAPON_INFO, WEAPON_ORDER, carPrice, weaponPrice, weaponState, xpToNext, type Profile,
} from '../sim/garage';
import type { Showroom } from '../world/Showroom';

/** What a garage button asks for: buy/upgrade a weapon, (un)equip one, upgrade the car, or pick (buy) a car. */
export type GarageAct = { kind: 'weapon' | 'equip' | 'car' | 'pick' | 'world'; id: string };

/** A quick horizontal swipe on the turntable switches car (px, ms); anything slower turns the turntable. */
const SWIPE_PX = 50;
const SWIPE_MS = 350;

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const pips = (n: number) => `<span class="pips">${Array.from({ length: MAX_LEVEL }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;

/** The police rank for a player level (POLICE_SKILL.names by skill quarters). */
export const policeName = (level: number) => POLICE_SKILL.names[Math.min(POLICE_SKILL.names.length - 1, Math.floor(policeSkill(level) * 4))];

/**
 * The garage (UI step 2, Neon Street): your car on the 3D turntable (`Showroom`) with the cars to flip through,
 * missions on the left, the car's stats on the right, upgrade cards along the bottom and a big Drive button.
 */
export class GarageScreen {
  /** The car on the turntable (may be one you don't own yet). */
  private viewed: CarId = 'getaway';
  private last: { p: Profile; hidden: WeaponId[]; mode: RunOptions['mode']; act: (a: GarageAct) => void } | null = null;

  /** `kit`: whether the Kenney car models are switched on (Settings → Experiments). */
  constructor(private showroom: Showroom, private kit: () => boolean) {
    $('#btn-world').addEventListener('click', () => this.last?.act({ kind: 'world', id: '' }));
    $('#garage .g-nav.prev').addEventListener('click', () => this.flip(-1));
    $('#garage .g-nav.next').addEventListener('click', () => this.flip(1));
    this.bindSwipe($('#g-stage'));
  }

  /** The car being looked at; Drive takes it if you own it. */
  viewedCar(): CarId {
    return this.viewed;
  }

  /** Arrow keys flip through the cars (keyboard play on the portals). */
  key(code: string): void {
    if (code === 'ArrowLeft') this.flip(-1);
    else if (code === 'ArrowRight') this.flip(1);
  }

  /** Fills the garage from the profile. `fresh` (coming into the garage) puts your own car on the turntable. */
  fill(p: Profile, hidden: WeaponId[], mode: RunOptions['mode'], act: (a: GarageAct) => void, fresh: boolean): void {
    this.last = { p, hidden, mode, act };
    if (fresh) this.viewed = p.carId;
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

    // Upgrade cards: the whole card is the buy button. Heist mode adds the weapons after them.
    let cards = CAR_ORDER.map((id: CarUpgradeId) => {
      const info = CAR_INFO[id];
      const price = carPrice(p, id);
      const tag = price === null ? '<span class="g-price max">MAX</span>' : `<span class="g-price">$${price}</span>`;
      return `<button class="g-card" data-kind="car" data-id="${id}" ${price === null || p.cash < price ? 'disabled' : ''}><span class="g-cname">${info.name}</span><span class="g-cabout">${info.about}</span>${pips(p.car[id])}${tag}</button>`;
    }).join('');
    if (mode === 'heist')
      cards += WEAPON_ORDER.filter((id) => !hidden.includes(id)).map((id: WeaponId) => {
        const info = WEAPON_INFO[id];
        const state = weaponState(p, id);
        const price = weaponPrice(p, id);
        const on = p.equipped.includes(id);
        let acts = '';
        if (state === 'locked') acts = `<span class="g-price max">LEVEL ${GARAGE.weapons[id].unlock}</span>`;
        else if (state === 'buy') acts = `<button class="g-mini buy" data-kind="weapon" data-id="${id}" ${p.cash < price! ? 'disabled' : ''}>$${price}</button>`;
        else {
          acts = `<button class="g-mini ${on ? 'on' : ''}" data-kind="equip" data-id="${id}">${on ? 'ON' : 'EQUIP'}</button>`;
          if (price !== null) acts += `<button class="g-mini buy" data-kind="weapon" data-id="${id}" ${p.cash < price ? 'disabled' : ''}>$${price}</button>`;
        }
        return `<div class="g-card weapon ${on ? 'on' : ''} ${state === 'locked' ? 'locked' : ''}"><span class="g-cname">${info.name}</span>${pips(p.weapons[id] ?? 0)}<span class="g-acts">${acts}</span></div>`;
      }).join('');
    $('#g-cards').innerHTML = cards;
    // World picker: the picked world, and the next one still locked.
    $('#garage .g-wname').textContent = WORLDS[p.world].name;
    const locked = WORLD_ORDER.find((w) => !worldOpen(p, w));
    $('#garage .g-wnext').textContent = locked ? `Next: ${WORLDS[locked].name} at level ${WORLDS[locked].level}` : '';
    document.querySelectorAll<HTMLButtonElement>('#g-cards [data-kind]').forEach((b) =>
      b.addEventListener('click', () => act({ kind: b.dataset.kind as GarageAct['kind'], id: b.dataset.id! })),
    );
    this.showCar();
  }

  /** The car part: name, stats, dots, and the Select / Buy / Driving state under the turntable. */
  private showCar(): void {
    if (!this.last) return;
    const { p, act } = this.last;
    const id = this.viewed;
    const c = CARS[id];
    this.showroom.show(id, this.kit());
    $('#garage .g-name').textContent = c.name;
    $('#garage .g-about').textContent = c.about;
    const bar = (label: string, v: number) => `<div class="g-srow"><span>${label}</span></div><div class="g-sbar"><div style="width:${Math.min(100, v * 55)}%"></div></div>`;
    $('#g-stats').innerHTML = bar('Speed', (c.speed + c.accel) / 2) + bar('Handling', c.turn) + bar('Tough', (c.hp + c.mass) / 2);
    $('#garage .g-dots').innerHTML = CAR_IDS.map((k) => `<i class="${k === id ? 'on' : ''} ${p.cars.includes(k) ? 'own' : ''}"></i>`).join('');
    const pick = $('#garage .g-pick');
    if (p.carId === id) pick.innerHTML = '<span class="g-driving">DRIVING</span>';
    else if (p.cars.includes(id)) pick.innerHTML = '<button class="secondary g-select">SELECT</button>';
    else pick.innerHTML = `<button class="primary g-buy" ${p.cash < c.price ? 'disabled' : ''}>BUY $${c.price.toLocaleString('en-US')}</button>`;
    pick.querySelector('button')?.addEventListener('click', () => act({ kind: 'pick', id }));
  }

  private flip(d: number): void {
    const i = CAR_IDS.indexOf(this.viewed);
    this.viewed = CAR_IDS[(i + d + CAR_IDS.length) % CAR_IDS.length];
    this.showCar();
  }

  /** Drag on the turntable spins it; a quick flick flips to the next or previous car. */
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
      this.showroom.drag(e.clientX - x);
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
