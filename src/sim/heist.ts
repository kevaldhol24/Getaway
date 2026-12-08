/** Heist mode: guarded loot sites, robbing them, and the boxed-in bust meter. */
import { BUST, CAR, HEAT, LOOT, XP } from './Tuning';
import { spot } from './common';
import { addHeat } from './heat';
import type { Run } from './state';
import { blocked, nearObstacles } from './world';
import { addPolice } from './police/spawn';

/** Keeps loot sites (with their guards) around the car; far ones go. */
export function keepLoot(run: Run, dt: number): void {
  const car = run.car;
  run.loot = run.loot.filter((l) => Math.hypot(l.x - car.x, l.z - car.z) < 170);
  run.lootTimer -= dt;
  if (run.loot.length >= LOOT.sites || run.lootTimer > 0) return;
  for (let tries = 0; tries < 6; tries++) {
    const at = spot(run, car.heading + (run.rng() * 2 - 1) * 1.7, LOOT.near + run.rng() * (LOOT.far - LOOT.near), LOOT.guardRing + 1);
    if (!at) continue;
    const site = { id: run.nextId++, x: at.x, z: at.z, heading: run.rng() * Math.PI * 2 };
    run.loot.push(site);
    const guards = LOOT.guards + Math.floor(run.stars / LOOT.guardsPerStars);
    for (let i = 0; i < guards; i++) {
      const a = site.heading + (i / guards) * Math.PI * 2;
      const gx = site.x + Math.cos(a) * LOOT.guardRing;
      const gz = site.z + Math.sin(a) * LOOT.guardRing;
      if (!blocked(run, gx, gz, 1.4)) addPolice(run, 'patrol', 'guard', gx, gz, a + Math.PI / 2, 0, site.id);
    }
    return;
  }
}

export function robbery(run: Run): void {
  const car = run.car;
  const site = run.loot.find((l) => Math.hypot(l.x - car.x, l.z - car.z) < LOOT.grab);
  if (!site) return;
  run.loot = run.loot.filter((l) => l !== site);
  const cash = LOOT.cash + LOOT.cashPerStar * run.stars;
  run.cash += cash;
  run.xp += XP.rob;
  run.robberies++;
  run.lootTimer = LOOT.respawn;
  for (const p of run.police) if (p.role === 'guard' && p.site === site.id) p.role = 'chase';
  addHeat(run, HEAT.rob + HEAT.robPerStar * run.stars);
  run.events.push({ type: 'rob', x: site.x, z: site.z, cash });
}

/** Fills the bust meter while police (or police and an obstacle) box you in; drive clear and it empties. */
export function cornered(run: Run, dt: number): void {
  const car = run.car;
  let pins = 0;
  for (const p of run.police) {
    if (p.wreck > 0 || p.stun > 0 || p.spin > 0 || (p.role !== 'chase' && p.role !== 'block')) continue;
    if (Math.hypot(p.x - car.x, p.z - car.z) < BUST.close) pins++;
  }
  if (pins > 0)
    nearObstacles(run, car.x, car.z, CAR.radius + 3, (o) => {
      if (Math.hypot(o.x - car.x, o.z - car.z) < o.r + CAR.radius + 0.8) pins++;
    });
  if (pins >= BUST.need) {
    const slow = Math.hypot(car.vx, car.vz) < BUST.speed ? BUST.slowBy : 1;
    run.bust += dt * (pins - BUST.need + 1) * slow * 0.5;
  } else run.bust = Math.max(0, run.bust - BUST.decay * dt);
}
