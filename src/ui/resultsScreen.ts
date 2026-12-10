import { WORLDS, type WorldId } from '../sim/Tuning';
import { missionText, type Mission } from '../sim/missions';
import type { Run, WeaponId } from '../sim/state';
import { WEAPON_INFO } from '../sim/garage';
import { ICONS } from './icons';
import { policeName } from './garageScreen';

/** How long the cash and score count up, and when the XP bar starts filling (ms). */
const COUNT_MS = 900;
const XP_DELAY = 350;

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const time = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t) % 60).padStart(2, '0')}`;

/** What the results screen needs besides the run. `xp`/`xpNext`: the level bar after banking. */
export interface Results {
  score: number;
  best: number;
  levels: number;
  level: number;
  xp: number;
  xpNext: number;
  unlocked: WeaponId[];
  worlds: WorldId[];
  missions: Mission[];
}

/**
 * Fills the results screen (Night Shift, v0.32.0): stat tiles, cash and score counting up, the XP bar filling
 * (with a LEVEL UP badge), missions done and what the level-up changed. The caller shows the screen.
 */
export function fillResults(run: Run, r: Results): void {
  const chase = run.options.mode === 'chase';
  const lava = !!WORLDS[run.options.world ?? 'grass'].lava;
  $('#busted .r-title').textContent = run.bustedBy === 'cornered' ? 'Busted' : run.bustedBy === 'drowned' ? (lava ? 'Burned' : 'Drowned') : chase ? 'Wrecked' : 'Busted';
  $('#busted .r-cause').textContent = run.bustedBy === 'cornered' ? 'Boxed in by police' : run.bustedBy === 'drowned' ? (lava ? 'Drove into lava' : 'Drove into water') : 'Too much damage';

  const tile = (label: string, value: string) => `<div class="r-tile"><span>${label}</span><b>${value}</b></div>`;
  const stars = Array.from({ length: 5 }, (_, i) => `<i class="${i < run.maxStars ? 'on' : ''}">${ICONS.star}</i>`).join('');
  $('#busted .r-tiles').innerHTML =
    tile('Survived', time(run.time)) +
    (chase ? tile('Checkpoints', String(run.checkpoints)) : tile('Robberies', String(run.robberies))) +
    tile('Police wrecked', String(run.takedowns)) +
    tile('Best combo', `x${Math.max(1, run.bestCombo)}`) +
    `<div class="r-tile r-stars"><span>Most wanted</span><b>${stars}</b></div>`;

  const isBest = r.score >= r.best && r.score > 0;
  $('#busted .r-best').style.display = isBest ? '' : 'none';
  countUp($('#busted .r-cashnum'), run.cash, (n) => `$${n.toLocaleString('en-US')}`);
  countUp($('#busted .r-scorenum'), r.score, (n) => n.toLocaleString('en-US'));

  // XP bar: from where it was to where it is now (from empty after a level-up).
  $('#busted .r-lvl').textContent = String(r.level);
  $('#busted .r-xpgain').textContent = `+${run.xp} XP`;
  const fill = $('#busted .r-xpbar .fill');
  const to = Math.min(1, r.xp / r.xpNext);
  const from = r.levels > 0 ? 0 : Math.max(0, (r.xp - run.xp) / r.xpNext);
  fill.style.transition = 'none';
  fill.style.width = `${from * 100}%`;
  void fill.offsetWidth;
  fill.style.transition = '';
  window.setTimeout(() => (fill.style.width = `${to * 100}%`), XP_DELAY);
  $('#busted .r-levelup').style.display = r.levels > 0 ? '' : 'none';

  const lines: string[] = [];
  for (const m of r.missions) lines.push(`<span class="mdone">Mission done: ${missionText(m)} +$${m.reward}</span>`);
  // The police get better as you level up: say so when they move up a rank.
  if (r.levels > 0 && chase && policeName(r.level) !== policeName(r.level - r.levels))
    lines.push(`<span class="cops">The police are getting smarter: ${policeName(r.level)}</span>`);
  for (const id of r.worlds) lines.push(`<span class="mdone">New world unlocked: ${WORLDS[id].name}! Pick it in the garage.</span>`);
  for (const id of r.unlocked) lines.push(`${WEAPON_INFO[id].name} unlocked: buy it in the garage.`);
  $('#busted .unlocks').innerHTML = lines.join('<br />');
}

/** Counts a number up from 0 with an ease-out. */
function countUp(el: HTMLElement, to: number, fmt: (n: number) => string): void {
  const t0 = performance.now();
  const tick = (now: number) => {
    const k = Math.min(1, (now - t0) / COUNT_MS);
    el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
