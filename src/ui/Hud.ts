import type { Card, Run } from '../sim/state';
import { WANTED } from '../sim/Tuning';
import { UPGRADES } from '../sim/upgrades';

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;

/** The HUD and the screens (start, level-up cards, busted, pause): plain DOM over the canvas. */
export class Hud {
  private hp = $('.bar.hp');
  private hpFill = $('.bar.hp .fill');
  private xpFill = $('.xp .fill');
  private lvl = $('.xp .lvl');
  private stars = $('.stars');
  private time = $('.time');
  private coins = $('.coins');
  private takedowns = $('.takedowns');
  private combo = $('.combo');
  private flash = $('.flash');
  private arrows = $('.arrows');
  private perf = $('.perf');
  private arrowEls: HTMLElement[] = [];
  private lastCombo = 0;
  private starCount = 0;

  update(run: Run): void {
    const car = run.car;
    const hp = car.hp / car.maxHp;
    this.hpFill.style.width = `${Math.max(0, hp) * 100}%`;
    this.hp.classList.toggle('low', hp < 0.3);
    this.xpFill.style.width = `${(run.xp / run.xpNext) * 100}%`;
    this.lvl.textContent = `Lv ${run.level}`;
    if (this.starCount !== run.stars) {
      this.starCount = run.stars;
      this.stars.innerHTML = WANTED.map((_, i) => `<span class="${i < run.stars ? '' : 'off'}">★</span>`).join('');
    }
    const s = Math.floor(run.time);
    this.time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    this.coins.textContent = String(run.coins);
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

  hit(): void {
    this.flash.classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => this.flash.classList.remove('on')));
  }

  /** Arrows at the screen edge pointing at things off screen. */
  setArrows(list: { x: number; y: number; angle: number; bag: boolean }[]): void {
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
      el.classList.toggle('bag', a.bag);
      el.style.transform = `translate(${a.x}px, ${a.y}px) rotate(${a.angle + Math.PI / 2}rad)`;
    });
  }

  setPerf(text: string | null): void {
    this.perf.classList.toggle('on', text !== null);
    if (text !== null) this.perf.textContent = text;
  }

  show(id: 'start' | 'levelup' | 'busted' | 'pause' | null): void {
    for (const s of ['start', 'levelup', 'busted', 'pause']) $(`#${s}`).classList.toggle('hidden', s !== id);
    $('#hud').classList.toggle('hidden', id === 'start');
  }

  cards(cards: Card[], pick: (i: number) => void): void {
    const box = $('#levelup .cards');
    box.innerHTML = cards
      .map((c, i) => {
        const u = UPGRADES[c.id];
        const tag = c.level === 1 ? `<span class="tag">NEW ${u.kind.toUpperCase()}</span>` : `<span class="tag up">LEVEL ${c.level}</span>`;
        return `<button class="card" data-i="${i}"><div class="badge" style="background:${u.colour}">${u.icon}</div><div class="text"><span class="name">${u.name}</span>${tag}<span class="about">${c.level === 1 ? u.about : u.perLevel}</span></div><span class="key">Press ${i + 1}</span></button>`;
      })
      .join('');
    box.querySelectorAll<HTMLButtonElement>('.card').forEach((b) => b.addEventListener('click', () => pick(Number(b.dataset.i))));
    this.show('levelup');
  }

  busted(run: Run, score: number, best: number, isNew: boolean): void {
    const s = Math.floor(run.time);
    $('#busted .result').innerHTML = `
      <span>Survived</span><b>${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</b>
      <span>Takedowns</span><b>${run.takedowns}</b>
      <span>Best combo</span><b>x${run.bestCombo}</b>
      <span>Wanted</span><b>${'★'.repeat(run.stars)}</b>
      <span>Coins</span><b>${run.coins}</b>
      <span>Level</span><b>${run.level}</b>
      <span class="score">Score</span><b class="score">${score}</b>
      ${isNew ? '<span class="new">New best!</span>' : `<span>Best</span><b>${best}</b>`}`;
    this.show('busted');
  }
}
