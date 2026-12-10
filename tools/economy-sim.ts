/**
 * Economy simulation: `npm run economy -- [careers] [runs]`. Plays whole careers with the real sim and garage: the bot
 * (`bot.ts`) drives each run with the car and upgrades it owns, the run is banked (cash, missions, XP, level, so the
 * police get better), then it buys the cheapest thing it can afford (next level of an upgrade, or the next car, which
 * it then drives; it saves for a car once the car costs no more than 3 (`SAVE=n`) of the cheapest upgrades) until it can't. Prints when each car was bought, how many runs went by between purchases, and cash
 * per run as the career goes on. Concept target: something new every 2-3 runs, no grind wall on cars.
 */
import { bankRun, claimMission, missionReady, carPrice, CAR_ORDER, buyCar, loadoutOf, newProfile, partsOf, pickCar, type Profile } from '../src/sim/garage';
import { newRun, scoreOf, type CarUpgradeId } from '../src/sim/state';
import { step } from '../src/sim/step';
import { CAR_IDS, CARS, SCORE, type CarId } from '../src/sim/Tuning';
import { makeBot } from './bot';

const careers = Number(process.argv[2] ?? 3);
const runsPer = Number(process.argv[3] ?? 80);
const MAX_TIME = 12 * 60;
/** The bot saves for the next car once it costs no more than this many of the cheapest upgrades (`SAVE=n`). */
const SAVE_FOR_CAR = Number(process.env.SAVE ?? 3);

type Item = { kind: 'car'; id: CarId; price: number } | { kind: 'upgrade'; id: CarUpgradeId; price: number };

/** What it could buy next: each upgrade's next level, and the cheapest car it doesn't own. */
function options(p: Profile): Item[] {
  const out: Item[] = [];
  for (const id of CAR_ORDER) {
    const price = carPrice(p, id);
    if (price !== null) out.push({ kind: 'upgrade', id, price });
  }
  const car = CAR_IDS.filter((id) => !p.cars.includes(id)).sort((a, b) => CARS[a].price - CARS[b].price)[0];
  out.sort((a, b) => a.price - b.price);
  // Like a player: once the next car costs no more than 3 of the cheapest upgrades, save for the car instead.
  if (car && (!out.length || CARS[car].price <= out[0].price * SAVE_FOR_CAR)) return [{ kind: 'car', id: car, price: CARS[car].price }];
  return out;
}

function career(c: number) {
  const p = newProfile();
  const log: { run: number; time: number; cash: number; missions: number; level: number; bought: string[] }[] = [];
  const carAt: Partial<Record<CarId, number>> = {};
  let allAt = 0;
  for (let i = 1; i <= runsPer; i++) {
    const run = newRun(77_000 + c * 1000 + i, loadoutOf(p));
    const drive = makeBot({ skill: 0.7, evade: false });
    while (run.mode !== 'busted' && run.time < MAX_TIME) {
      drive(run);
      step(run);
      run.events.length = 0;
    }
    bankRun(p, run, scoreOf(run, SCORE.perSecond, SCORE.perTakedown, SCORE.perCash));
    // The player claims every done mission in the garage.
    let missionCash = 0;
    for (let at = 0; at < p.missions.length; at++) if (missionReady(p.missions[at])) missionCash += claimMission(p, at);
    const bought: string[] = [];
    for (let next = options(p)[0]; next && next.price <= p.cash; next = options(p)[0]) {
      if (next.kind === 'car') {
        pickCar(p, next.id);
        carAt[next.id] = i;
        bought.push(CARS[next.id].name);
      } else {
        buyCar(p, next.id);
        bought.push(`${next.id} ${partsOf(p)[next.id]}`);
      }
    }
    if (!allAt && !options(p).length) allAt = i;
    log.push({ run: i, time: run.time, cash: run.cash, missions: missionCash, level: p.level, bought });
  }
  return { log, carAt, allAt };
}

const all = Array.from({ length: careers }, (_, c) => career(c));
for (const [c, r] of all.entries()) {
  console.log(`\nCareer ${c + 1}: cars at run ${JSON.stringify(r.carAt)}, everything bought by run ${r.allAt || `never (${runsPer} runs)`}`);
  for (const l of r.log.filter((l) => l.run <= 10 || l.run % 10 === 0 || l.bought.some((b) => !b.includes(' '))))
    console.log(`  run ${String(l.run).padStart(3)}  ${(l.time / 60).toFixed(1)} min  level ${String(l.level).padStart(2)}  missions $${String(l.missions).padStart(3)}  bought: ${l.bought.join(', ') || '-'}`);
}
// Runs between purchases, in blocks of 20 runs.
const blocks = Math.ceil(runsPer / 20);
for (let b = 0; b < blocks; b++) {
  const from = b * 20 + 1, to = Math.min(runsPer, (b + 1) * 20);
  const withBuy = all.flatMap((r) => r.log.filter((l) => l.run >= from && l.run <= to && l.bought.length)).length;
  const items = all.flatMap((r) => r.log.filter((l) => l.run >= from && l.run <= to)).reduce((a, l) => a + l.bought.length, 0);
  const runs = careers * (to - from + 1);
  const logs = all.flatMap((r) => r.log.filter((l) => l.run >= from && l.run <= to));
  const avg = (f: (l: (typeof logs)[number]) => number) => Math.round(logs.reduce((a, l) => a + f(l), 0) / logs.length);
  console.log(`runs ${from}-${to}: a purchase every ${(runs / Math.max(1, withBuy)).toFixed(1)} runs, ${(items / careers).toFixed(1)} items per career; per run $${avg((l) => l.cash)} from the run + $${avg((l) => l.missions)} missions; level ${avg((l) => l.level)} at the end`);
}
const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
for (const id of CAR_IDS.slice(1)) console.log(`${CARS[id].name} ($${CARS[id].price}): bought at run ${all.map((r) => r.carAt[id] ?? '-').join(' / ')}`);
console.log(`everything: run ${all.map((r) => r.allAt || '-').join(' / ')}; median run length ${(med(all.flatMap((r) => r.log.map((l) => l.time))) / 60).toFixed(2)} min`);
