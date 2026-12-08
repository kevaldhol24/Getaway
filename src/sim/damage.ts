/** Damage to your car, and police takedowns (cash, combo, XP and heat when the wreck is yours). */
import { CAR, COMBO, CRASH, GARAGE, HEAT, LOOT, XP } from './Tuning';
import { addHeat } from './heat';
import type { HitSource, Police, Run } from './state';

export function hurt(run: Run, amount: number, source: HitSource): void {
  const car = run.car;
  if (car.invuln > 0) return;
  car.invuln = CAR.invuln;
  if (run.shield > 0) {
    run.events.push({ type: 'blocked', x: car.x, z: car.z });
    return;
  }
  const armour = run.loadout.car.armour * GARAGE.car.armour.per;
  const dmg = amount * Math.max(0.3, 1 - armour);
  car.hp -= dmg;
  run.events.push({ type: 'hit', x: car.x, z: car.z, amount: dmg, source });
}

export function takedown(run: Run, p: Police): void {
  if (p.wreck > 0) return;
  p.wreck = CRASH.wreckLife;
  p.spin = 0;
  p.stun = 0;
  // Crashed on its own (into a rock, another police car): a wreck, but not yours to cash in.
  if (p.blame <= 0) {
    run.events.push({ type: 'wreck', x: p.x, z: p.z });
    return;
  }
  run.takedowns++;
  run.combo = run.comboTimer > 0 ? run.combo + 1 : 1;
  run.comboTimer = COMBO.window;
  run.bestCombo = Math.max(run.bestCombo, run.combo);
  const mult = Math.min(COMBO.max, 1 + (run.combo - 1) * COMBO.step);
  const cash = Math.round(LOOT.wreckCash * (1 + LOOT.wreckCashPerStar * run.stars) * mult);
  run.cash += cash;
  run.xp += XP.takedown;
  addHeat(run, HEAT.takedown);
  run.events.push({ type: 'takedown', x: p.x, z: p.z, combo: run.combo, cash });
}
