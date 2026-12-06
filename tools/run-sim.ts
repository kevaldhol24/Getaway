/**
 * Bot runs in Node with the real sim: `npm run sim -- [runs] [skill]`. Prints run length, stars reached, takedowns
 * and level per run, plus medians. Use it whenever enemies, weapons or tuning change (CLAUDE.md → Testing).
 * skill 0..1: how well the bot steers (1 = looks further ahead and reacts every step).
 */
import { newRun, type Run } from '../src/sim/state';
import { step } from '../src/sim/step';
import { chooseCard } from '../src/sim/upgrades';
import { nearObstacles } from '../src/sim/world';
import { CAR, STEP } from '../src/sim/Tuning';

const runs = Number(process.argv[2] ?? 20);
const skill = Number(process.argv[3] ?? 0.7);
const MAX_TIME = Number(process.env.MAX_MIN ?? 12) * 60;

/** Scores where the car would be if it held `steer` for a moment: obstacles and police bad, coin bags good. */
function rate(run: Run, steer: number): number {
  const car = run.car;
  let h = car.heading;
  let x = car.x;
  let z = car.z;
  const speed = Math.max(8, Math.hypot(car.vx, car.vz));
  let score = 0;
  const horizon = 0.6 + skill * 0.9;
  for (let t = 0; t < horizon; t += 0.15) {
    h += steer * CAR.turn * 0.15;
    x += Math.cos(h) * speed * 0.15;
    z += Math.sin(h) * speed * 0.15;
    const w = 1 - t / (horizon + 0.2);
    nearObstacles(run, x, z, 4, (o) => {
      const d = Math.hypot(o.x - x, o.z - z) - o.r;
      if (d < 2.5) score -= (2.5 - d) * 10 * w;
    });
    for (const p of run.police) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < 4) score -= (4 - d) * (p.parked ? 8 : 3) * w;
    }
    for (const s of run.spikes) if (!s.used && Math.hypot(s.x - x, s.z - z) < s.half + 1) score -= 6 * w;
    for (const b of run.bags) {
      const d = Math.hypot(b.x - x, b.z - z);
      if (d < 12) score += (12 - d) * 0.25 * w;
    }
  }
  return score;
}

function play(seed: number) {
  const run = newRun(seed);
  let think = 0;
  const dmg: Record<string, number> = {};
  while (run.mode !== 'busted' && run.time < MAX_TIME) {
    if (run.mode === 'levelup') {
      chooseCard(run, Math.floor(run.rng() * run.cards.length));
      continue;
    }
    if ((think -= STEP) <= 0) {
      think = skill >= 1 ? 0 : 0.05 + (1 - skill) * 0.25;
      let best = 0;
      let bestScore = -Infinity;
      for (const s of [-1, 0, 1]) {
        const v = rate(run, s) + (s === 0 ? 0.3 : 0);
        if (v > bestScore) { bestScore = v; best = s; }
      }
      run.steer = best;
    }
    step(run);
    for (const e of run.events) if (e.type === 'hit') dmg[e.source] = Math.round((dmg[e.source] ?? 0) + e.amount);
    run.events.length = 0;
  }
  return { time: run.time, stars: run.stars, takedowns: run.takedowns, level: run.level, coins: run.coins, owned: run.owned, combo: run.bestCombo, dmg };
}

const results = Array.from({ length: runs }, (_, i) => play(1000 + i));
const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
for (const r of results)
  console.log(`${(r.time / 60).toFixed(1).padStart(5)} min  ${r.stars}*  takedowns ${String(r.takedowns).padStart(3)}  level ${String(r.level).padStart(2)}  best combo ${String(r.combo).padStart(2)}  dmg ${JSON.stringify(r.dmg)}`);
console.log(`\nmedian run ${(med(results.map((r) => r.time)) / 60).toFixed(2)} min, takedowns ${med(results.map((r) => r.takedowns))}, level ${med(results.map((r) => r.level))}, 3 stars reached in ${results.filter((r) => r.stars >= 3).length}/${runs}`);
