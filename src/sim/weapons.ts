/** Your weapons from the garage (heist mode; hidden in chase): roof gun, oil, mines, EMP. */
import { CRASH, DAMAGE, POLICE_AI as AI, WEAPONS } from './Tuning';
import { hurt, takedown } from './damage';
import { fwdX, fwdZ } from './motion';
import type { Police, Run } from './state';

function nearestPolice(run: Run, range: number, skip?: Police): Police | null {
  let best: Police | null = null;
  let bestD = range;
  for (const p of run.police) {
    // Weapons only go after police that are after you (or block your way): no starting fights by accident.
    if (p.wreck > 0 || p === skip || (p.role !== 'chase' && p.role !== 'block')) continue;
    const d = Math.hypot(p.x - run.car.x, p.z - run.car.z);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function damagePolice(run: Run, p: Police, amount: number): void {
  if (p.wreck > 0) return;
  if (p.role === 'patrol') p.role = 'chase';
  p.blame = AI.blameTime;
  p.hp -= amount;
  if (p.hp <= 0) takedown(run, p);
}

/** Counts a weapon's cooldown down; true when it fires (and restarts the cooldown). */
function ready(run: Run, id: 'gun' | 'oil' | 'mines' | 'emp', base: number, perLevel: number, dt: number): boolean {
  const level = run.loadout.weapons[id] ?? 0;
  if (!level) return false;
  const left = (run.cooldowns[id] ?? 0) - dt;
  if (left > 0) {
    run.cooldowns[id] = left;
    return false;
  }
  run.cooldowns[id] = Math.max(0.15, base + perLevel * (level - 1));
  return true;
}

/** Lets a weapon's cooldown run down while it has nothing to fire at. */
function idle(run: Run, id: 'gun' | 'emp', dt: number): void {
  run.cooldowns[id] = Math.max(0, (run.cooldowns[id] ?? 0) - dt);
}

export function weapons(run: Run, dt: number): void {
  const car = run.car;
  const W = run.loadout.weapons;
  const back = { x: car.x - fwdX(car.heading) * 2.4, z: car.z - fwdZ(car.heading) * 2.4 };

  const G = WEAPONS.gun;
  if (W.gun) {
    const first = nearestPolice(run, G.range);
    if (!first) idle(run, 'gun', dt);
    else if (ready(run, 'gun', G.cooldown, G.perLevel, dt)) {
      const targets = [first];
      if (W.gun >= G.twinAt) {
        const second = nearestPolice(run, G.range, first);
        if (second) targets.push(second);
      }
      for (const t of targets) {
        const lead = Math.hypot(t.x - car.x, t.z - car.z) / G.bulletSpeed;
        const a = Math.atan2(t.z + t.vz * lead - car.z, t.x + t.vx * lead - car.x);
        run.bullets.push({ x: car.x, z: car.z, vx: Math.cos(a) * G.bulletSpeed, vz: Math.sin(a) * G.bulletSpeed, life: 0.8, damage: G.damage + G.damagePerLevel * (W.gun - 1) });
      }
      run.events.push({ type: 'shot', x: car.x, z: car.z });
    }
  }
  for (const b of run.bullets) {
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.life -= dt;
    for (const p of run.police) {
      if (p.wreck > 0 || Math.hypot(p.x - b.x, p.z - b.z) >= 1.4) continue;
      damagePolice(run, p, b.damage);
      b.life = 0;
      break;
    }
  }
  run.bullets = run.bullets.filter((b) => b.life > 0);

  const O = WEAPONS.oil;
  if (ready(run, 'oil', O.cooldown, O.perLevel, dt))
    run.slicks.push({ x: back.x, z: back.z, r: O.radius + O.radiusPerLevel * ((W.oil ?? 1) - 1), life: O.life, age: 0 });
  for (const s of run.slicks) {
    s.life -= dt;
    s.age += dt;
    for (const p of run.police) {
      if (p.wreck > 0 || p.role === 'block' || p.spin > 0) continue;
      if (Math.hypot(p.x - s.x, p.z - s.z) < s.r + 0.6) {
        p.spin = CRASH.spinout * 1.3;
        p.spinRate = (run.rng() < 0.5 ? -1 : 1) * (5 + run.rng() * 3);
        damagePolice(run, p, O.damage);
      }
    }
    // Your own oil spins you out too (once it's behind you).
    if (s.age > O.selfSafe && car.spin <= -0.5 && Math.hypot(car.x - s.x, car.z - s.z) < s.r + 0.4) {
      car.spin = DAMAGE.ownOilSpin;
      car.spinRate = (run.rng() < 0.5 ? -1 : 1) * 5;
      run.events.push({ type: 'oil', x: car.x, z: car.z });
    }
  }
  run.slicks = run.slicks.filter((s) => s.life > 0);

  const M = WEAPONS.mines;
  const mineLevel = W.mines ?? 0;
  if (mineLevel && run.mines.length < M.maxOut + mineLevel - 1 && ready(run, 'mines', M.cooldown, M.perLevel, dt))
    run.mines.push({ x: back.x, z: back.z, arm: M.arm });
  for (const m of run.mines) {
    m.arm -= dt;
    if (m.arm > 0) continue;
    const near = (x: number, z: number) => Math.hypot(x - m.x, z - m.z) < M.trigger;
    if (!near(car.x, car.z) && !run.police.some((p) => p.wreck <= 0 && near(p.x, p.z))) continue;
    const r = M.blast + M.blastPerLevel * (mineLevel - 1);
    for (const p of run.police) {
      const d = Math.hypot(p.x - m.x, p.z - m.z);
      if (d > r || p.wreck > 0) continue;
      if (p.role !== 'block') {
        const k = (r - d) / r;
        p.vx += ((p.x - m.x) / (d || 1)) * 12 * k;
        p.vz += ((p.z - m.z) / (d || 1)) * 12 * k;
        p.spin = CRASH.spinout;
        p.spinRate = 6;
      }
      damagePolice(run, p, M.damage + M.damagePerLevel * (mineLevel - 1));
    }
    // Your own mine hurts you too.
    if (Math.hypot(car.x - m.x, car.z - m.z) < r) {
      car.invuln = 0;
      hurt(run, DAMAGE.ownMine, 'mine');
    }
    run.events.push({ type: 'blast', x: m.x, z: m.z, r });
    m.arm = -999;
  }
  run.mines = run.mines.filter((m) => m.arm > -999);

  const E = WEAPONS.emp;
  const empLevel = W.emp ?? 0;
  if (empLevel) {
    const r = E.radius + E.radiusPerLevel * (empLevel - 1);
    if (!nearestPolice(run, r)) idle(run, 'emp', dt);
    else if (ready(run, 'emp', E.cooldown, E.perLevel, dt)) {
      for (const p of run.police) {
        if (p.wreck > 0 || p.role !== 'chase' || Math.hypot(p.x - car.x, p.z - car.z) > r) continue;
        p.stun = E.stun + E.stunPerLevel * (empLevel - 1);
        p.blame = AI.blameTime;
        damagePolice(run, p, E.damage);
      }
      run.events.push({ type: 'emp', x: car.x, z: car.z, r });
    }
  }
}
