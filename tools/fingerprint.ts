/**
 * Sim fingerprint: `npm run fingerprint`. Plays 72 seeded runs (both modes, drift on and off, three loadouts, with and
 * without rocks) with scripted steering and turbo, and prints one hash of everything that happened.
 *
 * For refactors: run it before and after. The same hash means the game plays exactly the same. Any change to rules or
 * Tuning.ts changes the hash, which is expected then.
 */
import { createHash } from 'node:crypto';
import { EMPTY_LOADOUT, newRun, type Loadout, type RunOptions } from '../src/sim/state';
import { step } from '../src/sim/step';

const h = createHash('sha256');
const loadouts: Loadout[] = [
  EMPTY_LOADOUT,
  { carId: 'rhino', weapons: { oil: 3, mines: 2 }, car: { health: 2, armour: 2, engine: 1, grip: 1, turbo: 2 } },
  { carId: 'bolt', weapons: { gun: 5, emp: 5 }, car: { health: 5, armour: 5, engine: 5, grip: 5, turbo: 5 } },
];
let n = 0;
for (const mode of ['chase', 'heist'] as RunOptions['mode'][])
  for (const drift of [true, false])
    for (const [li, lo] of loadouts.entries())
      for (let s = 0; s < 6; s++) {
        const run = newRun(4242 + s * 17 + li, lo, { mode, obstacles: s % 3 !== 2, drift });
        if (s % 2) { run.alerted = true; run.heat = 60 + s * 30; }
        let i = 0;
        while (run.mode !== 'busted' && run.time < 240) {
          const ph = Math.floor(i / (37 + s * 5));
          run.steer = [0, 1, 1, 0, -1, 0, -1, -1][ph % 8];
          run.boost = ph % 5 === 3;
          // steer towards the checkpoint half the time so checkpoints get done
          if (run.checkpoint && ph % 3 === 0) {
            const a = Math.atan2(run.checkpoint.z - run.car.z, run.checkpoint.x - run.car.x);
            const d = Math.atan2(Math.sin(a - run.car.heading), Math.cos(a - run.car.heading));
            run.steer = Math.abs(d) < 0.1 ? 0 : Math.sign(d);
          }
          step(run);
          if (i % 30 === 0) h.update(JSON.stringify([run.car, run.police.map((p) => [p.id, p.x, p.z, p.hp, p.role]), run.heat, run.stars, run.cash, run.checkpoint, run.heli, run.drops, run.spikes.length, run.mines.length, run.bullets.length]));
          h.update(JSON.stringify(run.events));
          run.events.length = 0;
          i++;
        }
        h.update(JSON.stringify([run.time, run.cash, run.xp, run.takedowns, run.checkpoints, run.kindsDone, run.bestCombo, run.maxStars, run.bustedBy]));
        n++;
      }
console.log(n, 'runs', h.digest('hex'));
