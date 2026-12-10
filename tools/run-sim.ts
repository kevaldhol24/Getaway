/**
 * Bot runs in Node with the real sim: `npm run sim -- [runs] [skill]`, env `LOADOUT=none|oil|gun|mid|max` (garage
 * set-ups to compare), `OBSTACLES=0` (no rocks and trees), `DRIFT=0` (old grippy steering) and `MAX_MIN` (cap a run, default 12). Prints each run (length, stars, robberies, takedowns,
 * cash, damage by source) and medians. The bot (`bot.ts`) goes for checkpoints and dodges what it sees.
 * skill 0..1: how far ahead the bot looks and how often it decides.
 */
import { EMPTY_LOADOUT, newRun, type Loadout } from '../src/sim/state';
import { step } from '../src/sim/step';
import { makeBot } from './bot';
import { STEP, type WorldId } from '../src/sim/Tuning';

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
const options = { mode: (process.env.MODE ?? 'chase') as 'chase' | 'heist', obstacles: process.env.OBSTACLES !== '0', drift: process.env.DRIFT !== '0', pebbles: process.env.PEBBLES === '1', world: (process.env.WORLD ?? 'grass') as WorldId };
/** `WORLD=moon` etc.: which world (its grip, rocks and gravity). Air = seconds your car spent in the air. */

function play(seed: number) {
  const run = newRun(seed, loadout, options);
  // Evading only: never goes for a checkpoint, so start it wanted.
  if (process.env.EVADE && run.options.mode === 'chase') { run.alerted = true; run.heat = Number(process.env.HEAT ?? 10); }
  const drive = makeBot({ skill, evade: !!process.env.EVADE });
  const dmg: Record<string, number> = {};
  let selfWrecks = 0;
  let air = 0, policeAir = 0;
  const powers: Record<string, number> = {};
  while (run.mode !== 'busted' && run.time < MAX_TIME) {
    drive(run);
    step(run);
    if (run.car.y > 0) air += STEP;
    for (const p of run.police) if (p.y > 0) policeAir += STEP;
    for (const e of run.events) {
      if (e.type === 'hit') dmg[e.source] = Math.round((dmg[e.source] ?? 0) + e.amount);
      if (e.type === 'wreck') selfWrecks++;
      if (e.type === 'power') powers[e.kind] = (powers[e.kind] ?? 0) + 1;
    }
    run.events.length = 0;
  }
  return { air, policeAir, powers, selfWrecks, cps: run.checkpoints, by: run.bustedBy, time: run.time, stars: run.maxStars, robs: run.robberies, takedowns: run.takedowns, cash: run.cash, xp: run.xp, dmg };
}

const results = Array.from({ length: runs }, (_, i) => play(1000 + i));
const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
for (const r of results)
  console.log(`${(r.time / 60).toFixed(1).padStart(5)} min  ${String(r.by).padEnd(8)} max ${r.stars}*  robs ${String(r.robs).padStart(2)}  cps ${String(r.cps).padStart(2)}  takedowns ${String(r.takedowns).padStart(3)}  self-wrecks ${String(r.selfWrecks).padStart(3)}  cash ${String(r.cash).padStart(4)}  xp ${String(r.xp).padStart(3)}  air ${r.air.toFixed(1)}s (police ${r.policeAir.toFixed(1)}s)  dmg ${JSON.stringify(r.dmg)}  power-ups ${JSON.stringify(r.powers)}`);
console.log(`\n[${options.mode} ${process.env.LOADOUT ?? 'none'} level ${loadout.level}] median run ${(med(results.map((r) => r.time)) / 60).toFixed(2)} min, checkpoints ${med(results.map((r) => r.cps))}, robs ${med(results.map((r) => r.robs))}, takedowns ${med(results.map((r) => r.takedowns))}, self-wrecks ${med(results.map((r) => r.selfWrecks))}, cash ${med(results.map((r) => r.cash))}, xp ${med(results.map((r) => r.xp))}, max stars ${med(results.map((r) => r.stars))}, cornered ${results.filter((r) => r.by === 'cornered').length}/${runs}`);
