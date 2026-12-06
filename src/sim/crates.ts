import type { BoostId, Run } from './state';
import { CRATE } from './Tuning';

/** Run-only boosts offered by heist crates: names and card text. */
export const BOOSTS: Record<BoostId, { name: string; about: string; colour: string; icon: string }> = {
  repair: { name: 'Repair', about: `Fix ${Math.round(CRATE.repair * 100)}% of your health now`, colour: '#30d07a', icon: '+' },
  nitro: { name: 'Nitro', about: `+${Math.round(CRATE.nitro * 100)}% top speed for this run`, colour: '#3fb8ff', icon: 'N' },
  shield: { name: 'Shield', about: `Blocks the next ${CRATE.shield} hits`, colour: '#c46bff', icon: 'S' },
  overdrive: { name: 'Overdrive', about: `Weapons fire ${Math.round(CRATE.overdrive * 100)}% faster this run`, colour: '#ffb020', icon: 'O' },
  plating: { name: 'Plating', about: `Take ${Math.round(CRATE.plating * 100)}% less damage this run`, colour: '#8c96a8', icon: 'P' },
  grip: { name: 'Grip', about: `Turn ${Math.round(CRATE.grip * 100)}% tighter this run`, colour: '#ff6a8a', icon: 'G' },
};

const ALL = Object.keys(BOOSTS) as BoostId[];

/** Three different boosts for a crate (no Overdrive without weapons, no Repair at full health). */
export function dealCrate(run: Run): BoostId[] {
  const pool = ALL.filter((id) => {
    if (id === 'overdrive') return Object.keys(run.loadout.weapons).length > 0;
    if (id === 'repair') return run.car.hp < run.car.maxHp;
    return true;
  });
  const out: BoostId[] = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(run.rng() * pool.length), 1)[0]);
  return out;
}

/** Takes a crate's boost, then deals the next crate if another is waiting. */
export function chooseCrate(run: Run, index: number): void {
  if (run.mode !== 'crate') return;
  const id = run.cards[index];
  if (!id) return;
  if (id === 'repair') run.car.hp = Math.min(run.car.maxHp, run.car.hp + run.car.maxHp * CRATE.repair);
  else if (id === 'shield') run.car.shields += CRATE.shield;
  else run.boosts[id] = (run.boosts[id] ?? 0) + 1;
  run.pendingCrates--;
  if (run.pendingCrates > 0) run.cards = dealCrate(run);
  else {
    run.cards = [];
    run.mode = 'playing';
  }
}
