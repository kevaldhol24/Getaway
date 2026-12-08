/**
 * Bot runs in Node with the real sim: `npm run sim -- [runs] [skill]`, env `LOADOUT=none|oil|gun|mid|max` (garage
 * set-ups to compare), `OBSTACLES=0` (no rocks and trees), `DRIFT=0` (old grippy steering) and `MAX_MIN` (cap a run, default 12). Prints each run (length, stars, robberies, takedowns,
 * cash, damage by source) and medians. The bot drives to the nearest loot, robs it, and dodges what it sees.
 * skill 0..1: how far ahead the bot looks and how often it decides.
 */
import { EMPTY_LOADOUT, newRun, type Loadout, type Run } from '../src/sim/state';
import { step } from '../src/sim/step';
import { nearObstacles } from '../src/sim/world';
import { CAR, STEP } from '../src/sim/Tuning';

const runs = Number(process.argv[2] ?? 20);
const skill = Number(process.argv[3] ?? 0.7);
const MAX_TIME = Number(process.env.MAX_MIN ?? 12) * 60;
/** Car upgrade levels, all at `n` (the car itself stays the starter). */
const upgrades = (health: number, armour: number, engine: number, grip: number, turbo = 0) => ({ health, armour, engine, grip, turbo });
const LOADOUTS: Record<string, Loadout> = {
  none: EMPTY_LOADOUT,
  oil: { ...EMPTY_LOADOUT, weapons: { oil: 1 } },
  gun: { ...EMPTY_LOADOUT, weapons: { gun: 1 }, car: upgrades(1, 0, 0, 0) },
  mid: { ...EMPTY_LOADOUT, weapons: { oil: 3, mines: 2 }, car: upgrades(2, 2, 1, 1, 1) },
  max: { ...EMPTY_LOADOUT, weapons: { mines: 5, emp: 5 }, car: upgrades(5, 5, 5, 5, 5) },
};
/** `LEVEL=n`: the player level (sets how good the police are; POLICE_SKILL). Default 1. */
const loadout = { ...LOADOUTS[process.env.LOADOUT ?? 'none'], level: Number(process.env.LEVEL ?? 1) };
const options = { mode: (process.env.MODE ?? 'chase') as 'chase' | 'heist', obstacles: process.env.OBSTACLES !== '0', drift: process.env.DRIFT !== '0' };

/** Scores where the car would be if it held `steer` for a moment: obstacles, police and mines bad, loot good. */
function rate(run: Run, steer: number): number {
  const car = run.car;
  let h = car.heading;
  let x = car.x;
  let z = car.z;
  const speed = Math.max(8, Math.hypot(car.vx, car.vz));
  let score = 0;
  const horizon = 0.6 + skill * 0.9;
  const cp = run.checkpoint;
  // A power-up close by beats the checkpoint (a player would grab it on the way).
  const power = run.powerups.filter((u) => Math.hypot(u.x - x, u.z - z) < 45 && (u.x - x) * Math.cos(car.heading) + (u.z - z) * Math.sin(car.heading) > 5).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  const loot = process.env.EVADE ? undefined : power ?? cp ?? [...run.loot].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  const d0 = loot ? Math.hypot(loot.x - x, loot.z - z) : 0;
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
      if (p.wreck > 0) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < 4) score -= (4 - d) * (p.role === 'block' ? 8 : 3) * w;
      if (process.env.EVADE && d < 12) score -= (12 - d) * 0.6 * w;
    }
    for (const m of run.mines) if (m.arm <= 0 && Math.hypot(m.x - x, m.z - z) < 3) score -= 8 * w;
    for (const s of run.spikes) if (!s.used && Math.hypot(s.x - x, s.z - z) < s.half + 1) score -= 6 * w;
  }
  if (loot) score += (d0 - Math.hypot(loot.x - x, loot.z - z)) * 0.8;
  return score;
}

function play(seed: number) {
  const run = newRun(seed, loadout, options);
  // Evading only: never goes for a checkpoint, so start it wanted.
  if (process.env.EVADE && run.options.mode === 'chase') { run.alerted = true; run.heat = Number(process.env.HEAT ?? 10); }
  let think = 0;
  const dmg: Record<string, number> = {};
  let selfWrecks = 0;
  const powers: Record<string, number> = {};
  while (run.mode !== 'busted' && run.time < MAX_TIME) {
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
    for (const e of run.events) {
      if (e.type === 'hit') dmg[e.source] = Math.round((dmg[e.source] ?? 0) + e.amount);
      if (e.type === 'wreck') selfWrecks++;
      if (e.type === 'power') powers[e.kind] = (powers[e.kind] ?? 0) + 1;
    }
    run.events.length = 0;
  }
  return { powers, selfWrecks, cps: run.checkpoints, by: run.bustedBy, time: run.time, stars: run.maxStars, robs: run.robberies, takedowns: run.takedowns, cash: run.cash, xp: run.xp, dmg };
}

const results = Array.from({ length: runs }, (_, i) => play(1000 + i));
const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
for (const r of results)
  console.log(`${(r.time / 60).toFixed(1).padStart(5)} min  ${String(r.by).padEnd(8)} max ${r.stars}*  robs ${String(r.robs).padStart(2)}  cps ${String(r.cps).padStart(2)}  takedowns ${String(r.takedowns).padStart(3)}  self-wrecks ${String(r.selfWrecks).padStart(3)}  cash ${String(r.cash).padStart(4)}  xp ${String(r.xp).padStart(3)}  dmg ${JSON.stringify(r.dmg)}  power-ups ${JSON.stringify(r.powers)}`);
console.log(`\n[${options.mode} ${process.env.LOADOUT ?? 'none'} level ${loadout.level}] median run ${(med(results.map((r) => r.time)) / 60).toFixed(2)} min, checkpoints ${med(results.map((r) => r.cps))}, robs ${med(results.map((r) => r.robs))}, takedowns ${med(results.map((r) => r.takedowns))}, self-wrecks ${med(results.map((r) => r.selfWrecks))}, cash ${med(results.map((r) => r.cash))}, xp ${med(results.map((r) => r.xp))}, max stars ${med(results.map((r) => r.stars))}, cornered ${results.filter((r) => r.by === 'cornered').length}/${runs}`);
