/**
 * The bot driver used by `run-sim.ts` and `economy-sim.ts`. Every so often it tries steering left, straight and right
 * for a moment ahead and picks the best: rocks, police, mines and spikes bad, getting closer to its goal good. Its goal
 * is a power-up just ahead, else the checkpoint (or loot in heist mode). With `evade` it has no goal and keeps away from
 * police. `skill` 0..1: how far ahead it looks and how often it decides.
 */
import type { Run } from '../src/sim/state';
import { nearObstacles } from '../src/sim/world';
import { CAR, STEP } from '../src/sim/Tuning';

export interface BotOptions {
  skill: number;
  evade: boolean;
}

/** Scores where the car would be if it held `steer` for a moment. */
function rate(run: Run, steer: number, o: BotOptions): number {
  const car = run.car;
  let h = car.heading;
  let x = car.x;
  let z = car.z;
  const speed = Math.max(8, Math.hypot(car.vx, car.vz));
  let score = 0;
  const horizon = 0.6 + o.skill * 0.9;
  const cp = run.checkpoint;
  // A power-up close by beats the checkpoint (a player would grab it on the way).
  const power = run.powerups.filter((u) => Math.hypot(u.x - x, u.z - z) < 45 && (u.x - x) * Math.cos(car.heading) + (u.z - z) * Math.sin(car.heading) > 5).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  const loot = o.evade ? undefined : power ?? cp ?? [...run.loot].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  const d0 = loot ? Math.hypot(loot.x - x, loot.z - z) : 0;
  for (let t = 0; t < horizon; t += 0.15) {
    h += steer * CAR.turn * 0.15;
    x += Math.cos(h) * speed * 0.15;
    z += Math.sin(h) * speed * 0.15;
    const w = 1 - t / (horizon + 0.2);
    nearObstacles(run, x, z, 4, (ob) => {
      const d = Math.hypot(ob.x - x, ob.z - z) - ob.r;
      if (d < 2.5) score -= (2.5 - d) * 10 * w;
    });
    for (const p of run.police) {
      if (p.wreck > 0) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < 4) score -= (4 - d) * (p.role === 'block' ? 8 : 3) * w;
      if (o.evade && d < 12) score -= (12 - d) * 0.6 * w;
    }
    for (const m of run.mines) if (m.arm <= 0 && Math.hypot(m.x - x, m.z - z) < 3) score -= 8 * w;
    for (const s of run.spikes) if (!s.used && Math.hypot(s.x - x, s.z - z) < s.half + 1) score -= 6 * w;
  }
  if (loot) score += (d0 - Math.hypot(loot.x - x, loot.z - z)) * 0.8;
  return score;
}

/** Makes a bot: call it once per step, before `step(run)`; it sets `run.steer` when it's time to decide. */
export function makeBot(o: BotOptions): (run: Run) => void {
  let think = 0;
  return (run) => {
    if ((think -= STEP) > 0) return;
    think = o.skill >= 1 ? 0 : 0.05 + (1 - o.skill) * 0.25;
    let best = 0;
    let bestScore = -Infinity;
    for (const s of [-1, 0, 1]) {
      const v = rate(run, s, o) + (s === 0 ? 0.3 : 0);
      if (v > bestScore) { bestScore = v; best = s; }
    }
    run.steer = best;
  };
}
