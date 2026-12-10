import type { Run } from '../sim/state';
import type { Hud } from './Hud';

/** What each power-up did (POWERUPS in Tuning.ts). */
const POWER_NEWS = {
  repair: 'Repaired!',
  boost: 'Turbo boost!',
  shield: 'Shield on!',
  star: 'Lost a star!',
};

/** Chase mode: what the next checkpoint wants. */
const CP_NEWS = {
  park: 'Next: park in the green circle',
  drift: 'Next: drift inside the pink zone',
  smash: 'Next: ram the crate pile, hard!',
  grab: 'Next: grab the cash bag, quick!',
};

/** Chase mode: what each new star brings (ESCALATION in Tuning.ts), told as it arrives. */
const STAR_NEWS: Record<number, string> = {
  1: 'Wanted! Police are coming',
  2: 'More police!',
  3: 'Interceptors and spike strips!',
  4: 'Armoured vans and roadblocks!',
  5: 'Maximum heat!',
};

/** Toasts and the hit flash for what happened this step (the run's events). */
export function announce(run: Run, hud: Hud): void {
  for (const e of run.events) {
    if (e.type === 'hit') hud.hit();
    else if (e.type === 'rob') hud.toast(`Gold! +$${e.cash}`);
    else if (e.type === 'checkpoint') hud.toast(`Checkpoint! +$${e.cash}`);
    else if (e.type === 'cpNew') hud.toast(CP_NEWS[e.kind]);
    else if (e.type === 'cpMissed') hud.toast('Too slow! The cash got away', 'bad');
    else if (e.type === 'star' && e.up && run.options.mode === 'heist') hud.toast(`${'★'.repeat(e.stars)} Wanted`, 'bad');
    else if (e.type === 'star' && e.up) hud.toast(STAR_NEWS[e.stars] ?? 'More police!', 'bad');
    else if (e.type === 'heli') hud.toast(`${run.options.world === 'moon' ? 'Lander' : 'Helicopter'}! Dodge the red rings`, 'bad');
    else if (e.type === 'star' && e.stars === 0) hud.toast('Lost them!', 'cool');
    else if (e.type === 'oil') hud.toast('Your own oil!', 'bad');
    else if (e.type === 'air') hud.toast(`${e.secs >= 1.5 ? 'Huge air' : 'Big air'}! +$${e.cash}`, 'cool');
    else if (e.type === 'power') hud.toast(POWER_NEWS[e.kind], 'cool');
  }
}
