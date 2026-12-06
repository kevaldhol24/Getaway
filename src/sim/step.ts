import type { HitSource, Police, Run } from './state';
import {
  BOOSTS, CAR, CRASH, DAMAGE, HAZARDS, PICKUPS, POLICE, SPAWN, STEP, TAKEDOWN_HEAT, WANTED, WEAPONS, XP,
  type PoliceKind,
} from './Tuning';
import { dealCards } from './upgrades';
import { nearObstacles, blocked, updateChunks } from './world';

/** Advances a run by one fixed step. Does nothing while the level-up cards are up or after the bust. */
export function step(run: Run, dt = STEP): void {
  if (run.mode !== 'playing') return;
  run.time += dt;
  run.heat += dt;
  updateStars(run);
  if (updateChunks(run)) run.chunkVersion++;

  moveCar(run, dt);
  spawnPolice(run, dt);
  for (const p of run.police) movePolice(run, p, dt);
  policeCollisions(run);
  carPoliceCollisions(run);
  run.police = run.police.filter((p) => !(p.wreck < 0) && !gone(run, p));

  weapons(run, dt);
  hazards(run, dt);
  pickups(run);

  if ((run.comboTimer -= dt) <= 0) run.combo = 0;
  if (run.car.hp <= 0) {
    run.car.hp = 0;
    run.mode = 'busted';
    run.events.push({ type: 'busted' });
  } else if (run.pendingLevels > 0) {
    run.mode = 'levelup';
    run.cards = dealCards(run);
    run.events.push({ type: 'levelup' });
  }
}

// ---------- helpers ----------

const lvl = (run: Run, id: keyof Run['owned']) => run.owned[id] ?? 0;
const fwdX = (h: number) => Math.cos(h);
const fwdZ = (h: number) => Math.sin(h);
/** Shortest signed angle from a to b. */
const angleTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

function updateStars(run: Run): void {
  let stars = 1;
  for (let i = 0; i < WANTED.length; i++) if (run.heat >= WANTED[i].at) stars = i + 1;
  if (stars > run.stars) {
    run.stars = stars;
    run.events.push({ type: 'star', stars });
  }
}

/** Turns velocity towards the heading (grip) and speeds up or slows down towards `top`. */
function drive(o: { heading: number; vx: number; vz: number }, top: number, accel: number, grip: number, dt: number): void {
  const speed = Math.hypot(o.vx, o.vz);
  const fx = fwdX(o.heading);
  const fz = fwdZ(o.heading);
  const k = Math.min(1, grip * dt);
  let vx = o.vx + (fx * speed - o.vx) * k;
  let vz = o.vz + (fz * speed - o.vz) * k;
  const s = Math.hypot(vx, vz);
  const want = s < top ? Math.min(top, s + accel * dt) : Math.max(top, s - accel * 1.5 * dt);
  if (s > 1e-3) {
    vx *= want / s;
    vz *= want / s;
  } else {
    vx = fx * want;
    vz = fz * want;
  }
  o.vx = vx;
  o.vz = vz;
}

function hurt(run: Run, amount: number, source: HitSource): void {
  const car = run.car;
  if (car.invuln > 0) return;
  const dmg = amount * Math.max(0.3, 1 - BOOSTS.armour * lvl(run, 'armour'));
  car.hp -= dmg;
  car.invuln = CAR.invuln;
  run.events.push({ type: 'hit', x: car.x, z: car.z, amount: dmg, source });
}

function addXp(run: Run, n: number): void {
  run.xp += n;
  while (run.xp >= run.xpNext) {
    run.xp -= run.xpNext;
    run.level++;
    run.xpNext = XP.first + XP.more * (run.level - 1);
    run.pendingLevels++;
    run.car.hp = Math.min(run.car.maxHp, run.car.hp + XP.levelHeal);
  }
}

function takedown(run: Run, p: Police): void {
  if (p.wreck > 0) return;
  p.wreck = CRASH.wreckLife;
  p.spin = 0;
  p.stun = 0;
  run.takedowns++;
  run.combo = run.comboTimer > 0 ? run.combo + 1 : 1;
  run.comboTimer = XP.comboWindow;
  run.bestCombo = Math.max(run.bestCombo, run.combo);
  const mult = Math.min(XP.comboMax, 1 + (run.combo - 1) * XP.comboStep);
  run.coins += Math.round(XP.takedownCoins * mult);
  addXp(run, XP.takedownXp * mult);
  run.heat += TAKEDOWN_HEAT;
  if (run.rng() < PICKUPS.wreckDrop) run.bags.push({ id: run.nextId++, x: p.x, z: p.z });
  run.events.push({ type: 'takedown', x: p.x, z: p.z, combo: run.combo });
}

function gone(run: Run, p: Police): boolean {
  if (p.wreck > 0) return false;
  const d = Math.hypot(p.x - run.car.x, p.z - run.car.z);
  return d > (p.parked ? 85 : SPAWN.despawn);
}

// ---------- the player's car ----------

function moveCar(run: Run, dt: number): void {
  const car = run.car;
  car.invuln = Math.max(0, car.invuln - dt);
  car.slowed = Math.max(0, car.slowed - dt);
  car.heading += run.steer * CAR.turn * dt;
  const top = CAR.speed * (1 + BOOSTS.turbo * lvl(run, 'turbo')) * (car.slowed > 0 ? DAMAGE.spikeSpeed : 1);
  drive(car, top, CAR.accel, CAR.grip, dt);
  car.x += car.vx * dt;
  car.z += car.vz * dt;

  nearObstacles(run, car.x, car.z, CAR.radius + 3, (o) => {
    const dx = car.x - o.x;
    const dz = car.z - o.z;
    const d = Math.hypot(dx, dz);
    const min = o.r + CAR.radius;
    if (d >= min || d < 1e-4) return;
    const nx = dx / d;
    const nz = dz / d;
    car.x = o.x + nx * min;
    car.z = o.z + nz * min;
    const into = car.vx * nx + car.vz * nz;
    if (into < 0) {
      car.vx = (car.vx - 2 * into * nx) * DAMAGE.bounceKeep;
      car.vz = (car.vz - 2 * into * nz) * DAMAGE.bounceKeep;
      if (Math.hypot(car.vx, car.vz) > 1) car.heading = Math.atan2(car.vz, car.vx);
      if (-into > 4) {
        hurt(run, DAMAGE.obstacle, 'obstacle');
        run.events.push({ type: 'crash', x: car.x, z: car.z });
      }
    }
  });
}

// ---------- police ----------

function spawnPolice(run: Run, dt: number): void {
  const w = WANTED[run.stars - 1];
  if ((run.spawnTimer -= dt) > 0) return;
  run.spawnTimer = w.spawnEvery;
  const chasing = run.police.filter((p) => !p.parked && p.wreck <= 0).length;
  if (chasing >= w.maxPolice) return;
  const car = run.car;
  for (let tries = 0; tries < 8; tries++) {
    // Mostly from behind and the sides, so they chase; now and then from ahead.
    const side = run.rng() < 0.8 ? Math.PI + (run.rng() * 2 - 1) * 1.9 : (run.rng() * 2 - 1) * 0.9;
    const a = car.heading + side;
    const d = SPAWN.near + run.rng() * (SPAWN.far - SPAWN.near);
    const x = car.x + Math.cos(a) * d;
    const z = car.z + Math.sin(a) * d;
    if (blocked(run, x, z, 2)) continue;
    const kind: PoliceKind = run.rng() < w.interceptors ? 'interceptor' : 'patrol';
    const t = POLICE[kind];
    const heading = Math.atan2(car.z - z, car.x - x);
    run.police.push({
      id: run.nextId++, kind, x, z, heading, vx: Math.cos(heading) * t.speed * 0.7, vz: Math.sin(heading) * t.speed * 0.7,
      hp: t.hp, spin: 0, spinRate: 0, stun: 0, wreck: 0, parked: false,
    });
    return;
  }
}

function slowDown(p: Police, rate: number, dt: number): void {
  const s = Math.hypot(p.vx, p.vz);
  if (s < 1e-3) return;
  const k = Math.max(0, s - rate * dt) / s;
  p.vx *= k;
  p.vz *= k;
}

function movePolice(run: Run, p: Police, dt: number): void {
  if (p.parked) return;
  if (p.wreck > 0) {
    slowDown(p, 14, dt);
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    if ((p.wreck -= dt) <= 0) p.wreck = -1;
    return;
  }
  const t = POLICE[p.kind];
  const car = run.car;
  let wild = false;
  if (p.stun > 0) {
    p.stun -= dt;
    slowDown(p, 10, dt);
    wild = true;
  } else if (p.spin > 0) {
    p.spin -= dt;
    p.heading += p.spinRate * dt;
    slowDown(p, 4, dt);
    wild = true;
  } else {
    const tx = car.x + car.vx * t.lead;
    const tz = car.z + car.vz * t.lead;
    let want = Math.atan2(tz - p.z, tx - p.x);
    // Feeler: steer round an obstacle straight ahead (not always well; that's how chasers crash).
    const fx = fwdX(p.heading);
    const fz = fwdZ(p.heading);
    let dodge = 0;
    nearObstacles(run, p.x + fx * 6, p.z + fz * 6, 7, (o) => {
      const ox = o.x - p.x;
      const oz = o.z - p.z;
      const ahead = ox * fx + oz * fz;
      const side = ox * -fz + oz * fx;
      if (ahead > 0 && ahead < 11 && Math.abs(side) < o.r + 1.6) dodge = side > 0 ? -1 : 1;
    });
    want += dodge * t.avoid;
    const turn = Math.max(-t.turn * dt, Math.min(t.turn * dt, angleTo(p.heading, want)));
    p.heading += turn;
    const far = Math.hypot(car.x - p.x, car.z - p.z) > 45 ? 1.2 : 1;
    drive(p, t.speed * far, t.accel, t.grip, dt);
  }
  p.x += p.vx * dt;
  p.z += p.vz * dt;

  nearObstacles(run, p.x, p.z, t.radius + 3, (o) => {
    if (p.wreck > 0) return;
    const dx = p.x - o.x;
    const dz = p.z - o.z;
    const d = Math.hypot(dx, dz);
    const min = o.r + t.radius;
    if (d >= min || d < 1e-4) return;
    const nx = dx / d;
    const nz = dz / d;
    const into = -(p.vx * nx + p.vz * nz);
    p.x = o.x + nx * min;
    p.z = o.z + nz * min;
    if (into > CRASH.wreckSpeed || (wild && into > 4)) {
      takedown(run, p);
      p.vx *= 0.2;
      p.vz *= 0.2;
      return;
    }
    if (into > 0) {
      p.vx += into * nx * 1.5;
      p.vz += into * nz * 1.5;
    }
  });
}

function policeCollisions(run: Run): void {
  const list = run.police;
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (a.wreck > 0 || b.wreck > 0 || (a.parked && b.parked)) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      const min = POLICE[a.kind].radius + POLICE[b.kind].radius;
      if (d >= min || d < 1e-4) continue;
      const nx = dx / d;
      const nz = dz / d;
      const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      const push = (min - d) / 2;
      if (!a.parked) { a.x -= nx * push * (b.parked ? 2 : 1); a.z -= nz * push * (b.parked ? 2 : 1); }
      if (!b.parked) { b.x += nx * push * (a.parked ? 2 : 1); b.z += nz * push * (a.parked ? 2 : 1); }
      if (closing <= 0) continue;
      // Into a parked roadblock car fast: the moving one is wrecked.
      if (a.parked || b.parked) {
        const mover = a.parked ? b : a;
        if (closing > CRASH.wreckSpeed) takedown(run, mover);
        else { mover.vx *= 0.4; mover.vz *= 0.4; }
        continue;
      }
      const wildA = a.spin > 0 || a.stun > 0;
      const wildB = b.spin > 0 || b.stun > 0;
      if (closing > CRASH.wreckSpeed && (wildA || wildB)) {
        // A car out of control slams another: both go.
        takedown(run, a);
        takedown(run, b);
        continue;
      }
      const imp = closing * 0.6;
      a.vx -= nx * imp; a.vz -= nz * imp;
      b.vx += nx * imp; b.vz += nz * imp;
      if (closing > CRASH.pileupSpeed) {
        for (const p of [a, b]) {
          p.spin = CRASH.spinout;
          p.spinRate = (run.rng() < 0.5 ? -1 : 1) * (4 + run.rng() * 3);
        }
      }
    }
}

function carPoliceCollisions(run: Run): void {
  const car = run.car;
  for (const p of run.police) {
    if (p.wreck > 0) continue;
    const dx = p.x - car.x;
    const dz = p.z - car.z;
    const d = Math.hypot(dx, dz);
    const min = CAR.radius + POLICE[p.kind].radius;
    if (d >= min || d < 1e-4) continue;
    const nx = dx / d;
    const nz = dz / d;
    const closing = (car.vx - p.vx) * nx + (car.vz - p.vz) * nz;
    if (p.parked) {
      car.x -= nx * (min - d);
      car.z -= nz * (min - d);
      if (closing > 3) {
        hurt(run, DAMAGE.roadblock, 'roadblock');
        run.events.push({ type: 'crash', x: car.x, z: car.z });
        const into = car.vx * nx + car.vz * nz;
        car.vx = (car.vx - 2 * into * nx) * DAMAGE.bounceKeep;
        car.vz = (car.vz - 2 * into * nz) * DAMAGE.bounceKeep;
        if (Math.hypot(car.vx, car.vz) > 1) car.heading = Math.atan2(car.vz, car.vx);
      }
      continue;
    }
    car.x -= nx * (min - d) * 0.35;
    car.z -= nz * (min - d) * 0.35;
    p.x += nx * (min - d) * 0.65;
    p.z += nz * (min - d) * 0.65;
    if (Math.abs(closing) > 2 && p.stun <= 0) hurt(run, p.kind === 'interceptor' ? DAMAGE.interceptorRam : DAMAGE.patrolRam, 'ram');
    // The police car is knocked aside; the player loses a little speed.
    const imp = Math.max(0, closing) + 4;
    p.vx += nx * imp;
    p.vz += nz * imp;
    car.vx *= 0.85;
    car.vz *= 0.85;
    if (Math.abs(closing) > 10) {
      p.spin = CRASH.spinout * 0.7;
      p.spinRate = (run.rng() < 0.5 ? -1 : 1) * 5;
    }
  }
}

// ---------- weapons ----------

function nearestPolice(run: Run, range: number, skip?: Police): Police | null {
  let best: Police | null = null;
  let bestD = range;
  for (const p of run.police) {
    if (p.wreck > 0 || p === skip) continue;
    const d = Math.hypot(p.x - run.car.x, p.z - run.car.z);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function damagePolice(run: Run, p: Police, amount: number): void {
  if (p.wreck > 0) return;
  p.hp -= amount;
  if (p.hp <= 0) takedown(run, p);
}

/** Counts a weapon's cooldown down; true when it fires (and restarts the cooldown). */
function ready(run: Run, id: 'gun' | 'oil' | 'mines' | 'emp', base: number, perLevel: number, dt: number): boolean {
  const level = lvl(run, id);
  if (!level) return false;
  const left = (run.cooldowns[id] ?? 0) - dt;
  if (left > 0) {
    run.cooldowns[id] = left;
    return false;
  }
  run.cooldowns[id] = Math.max(0.15, base + perLevel * (level - 1));
  return true;
}

function weapons(run: Run, dt: number): void {
  const car = run.car;
  const back = { x: car.x - fwdX(car.heading) * 2.4, z: car.z - fwdZ(car.heading) * 2.4 };

  const G = WEAPONS.gun;
  const gunLevel = lvl(run, 'gun');
  if (gunLevel) {
    const first = nearestPolice(run, G.range);
    if (!first) run.cooldowns.gun = Math.max(0, (run.cooldowns.gun ?? 0) - dt);
    else if (ready(run, 'gun', G.cooldown, G.perLevel, dt)) {
      const targets = [first];
      if (gunLevel >= G.twinAt) {
        const second = nearestPolice(run, G.range, first);
        if (second) targets.push(second);
      }
      for (const t of targets) {
        const d = Math.hypot(t.x - car.x, t.z - car.z);
        const lead = d / G.bulletSpeed;
        const a = Math.atan2(t.z + t.vz * lead - car.z, t.x + t.vx * lead - car.x);
        run.bullets.push({ x: car.x, z: car.z, vx: Math.cos(a) * G.bulletSpeed, vz: Math.sin(a) * G.bulletSpeed, life: 0.9, damage: G.damage + G.damagePerLevel * (gunLevel - 1) });
      }
      run.events.push({ type: 'shot', x: car.x, z: car.z });
    }
  }

  for (const b of run.bullets) {
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.life -= dt;
    for (const p of run.police) {
      if (p.wreck > 0) continue;
      if (Math.hypot(p.x - b.x, p.z - b.z) < 1.4) {
        damagePolice(run, p, b.damage);
        b.life = 0;
        break;
      }
    }
  }
  run.bullets = run.bullets.filter((b) => b.life > 0);

  const O = WEAPONS.oil;
  if (ready(run, 'oil', O.cooldown, O.perLevel, dt))
    run.slicks.push({ x: back.x, z: back.z, r: O.radius + O.radiusPerLevel * (lvl(run, 'oil') - 1), life: O.life });
  for (const s of run.slicks) {
    s.life -= dt;
    for (const p of run.police) {
      if (p.wreck > 0 || p.parked || p.spin > 0) continue;
      if (Math.hypot(p.x - s.x, p.z - s.z) < s.r + 0.6) {
        p.spin = CRASH.spinout * 1.3;
        p.spinRate = (run.rng() < 0.5 ? -1 : 1) * (5 + run.rng() * 3);
        damagePolice(run, p, O.damage);
      }
    }
  }
  run.slicks = run.slicks.filter((s) => s.life > 0);

  const M = WEAPONS.mines;
  const mineLevel = lvl(run, 'mines');
  if (mineLevel && run.mines.length < M.maxOut + mineLevel - 1 && ready(run, 'mines', M.cooldown, M.perLevel, dt))
    run.mines.push({ x: back.x, z: back.z, arm: M.arm });
  for (const m of run.mines) {
    m.arm -= dt;
    if (m.arm > 0) continue;
    if (!run.police.some((p) => p.wreck <= 0 && Math.hypot(p.x - m.x, p.z - m.z) < M.trigger)) continue;
    const r = M.blast + M.blastPerLevel * (mineLevel - 1);
    for (const p of run.police) {
      const d = Math.hypot(p.x - m.x, p.z - m.z);
      if (d > r || p.wreck > 0) continue;
      const k = (r - d) / r;
      if (!p.parked) {
        p.vx += ((p.x - m.x) / (d || 1)) * 12 * k;
        p.vz += ((p.z - m.z) / (d || 1)) * 12 * k;
        p.spin = CRASH.spinout;
        p.spinRate = 6;
      }
      damagePolice(run, p, M.damage + M.damagePerLevel * (mineLevel - 1));
    }
    run.events.push({ type: 'blast', x: m.x, z: m.z, r });
    m.arm = -999;
  }
  run.mines = run.mines.filter((m) => m.arm > -999);

  const E = WEAPONS.emp;
  const empLevel = lvl(run, 'emp');
  if (empLevel) {
    const r = E.radius + E.radiusPerLevel * (empLevel - 1);
    if (!nearestPolice(run, r)) run.cooldowns.emp = Math.max(0, (run.cooldowns.emp ?? 0) - dt);
    else if (ready(run, 'emp', E.cooldown, E.perLevel, dt)) {
      for (const p of run.police) {
        if (p.wreck > 0 || Math.hypot(p.x - car.x, p.z - car.z) > r) continue;
        p.stun = E.stun + E.stunPerLevel * (empLevel - 1);
        damagePolice(run, p, E.damage);
      }
      run.events.push({ type: 'emp', x: car.x, z: car.z, r });
    }
  }
}

// ---------- hazards: spike strips (2 stars), roadblocks (3 stars) ----------

function hazards(run: Run, dt: number): void {
  const car = run.car;
  const fx = fwdX(car.heading);
  const fz = fwdZ(car.heading);
  if (run.stars >= 2 && (run.spikeTimer -= dt) <= 0) {
    run.spikeTimer = HAZARDS.spikeEvery * (0.8 + run.rng() * 0.4);
    const side = (run.rng() * 2 - 1) * 6;
    const x = car.x + fx * HAZARDS.spikeAhead - fz * side;
    const z = car.z + fz * HAZARDS.spikeAhead + fx * side;
    if (!blocked(run, x, z, 2)) run.spikes.push({ x, z, angle: car.heading + Math.PI / 2, half: HAZARDS.spikeLength / 2, used: false });
  }
  if (run.stars >= 3 && (run.roadblockTimer -= dt) <= 0) {
    run.roadblockTimer = HAZARDS.roadblockEvery * (0.8 + run.rng() * 0.4);
    const n = HAZARDS.roadblockCars;
    const gapAt = 1 + Math.floor(run.rng() * (n - 1));
    const across = car.heading + Math.PI / 2;
    const cx = car.x + fx * HAZARDS.roadblockAhead;
    const cz = car.z + fz * HAZARDS.roadblockAhead;
    const spacing = 2.5;
    const width = (n - 1) * spacing + HAZARDS.roadblockGap;
    let off = -width / 2;
    for (let i = 0; i < n; i++) {
      if (i === gapAt) off += HAZARDS.roadblockGap - spacing;
      const x = cx + Math.cos(across) * off;
      const z = cz + Math.sin(across) * off;
      off += spacing;
      if (blocked(run, x, z, 1.4)) continue;
      run.police.push({ id: run.nextId++, kind: 'patrol', x, z, heading: across, vx: 0, vz: 0, hp: POLICE.patrol.hp, spin: 0, spinRate: 0, stun: 0, wreck: 0, parked: true });
    }
  }
  for (const s of run.spikes) {
    if (s.used) continue;
    // Distance from the car to the strip (a segment).
    const ax = Math.cos(s.angle);
    const az = Math.sin(s.angle);
    const rx = car.x - s.x;
    const rz = car.z - s.z;
    const along = Math.max(-s.half, Math.min(s.half, rx * ax + rz * az));
    if (Math.hypot(rx - ax * along, rz - az * along) < CAR.radius) {
      s.used = true;
      car.invuln = 0;
      hurt(run, DAMAGE.spike, 'spikes');
      car.slowed = DAMAGE.spikeSlow;
      run.events.push({ type: 'spikes', x: car.x, z: car.z });
    }
  }
  run.spikes = run.spikes.filter((s) => Math.hypot(s.x - car.x, s.z - car.z) < 80);
}

// ---------- coin bags ----------

function pickups(run: Run): void {
  const car = run.car;
  run.bags = run.bags.filter((b) => Math.hypot(b.x - car.x, b.z - car.z) < 90);
  let tries = 0;
  while (run.bags.length < PICKUPS.bags && tries++ < 10) {
    const a = car.heading + (run.rng() * 2 - 1) * 1.5;
    const d = PICKUPS.near + run.rng() * (PICKUPS.far - PICKUPS.near);
    const x = car.x + Math.cos(a) * d;
    const z = car.z + Math.sin(a) * d;
    if (!blocked(run, x, z, 1.5)) run.bags.push({ id: run.nextId++, x, z });
  }
  const reach = PICKUPS.pickupRadius * (1 + BOOSTS.magnet * lvl(run, 'magnet'));
  run.bags = run.bags.filter((b) => {
    if (Math.hypot(b.x - car.x, b.z - car.z) > reach) return true;
    run.coins += PICKUPS.bagCoins;
    addXp(run, PICKUPS.bagXp);
    run.events.push({ type: 'pickup', x: b.x, z: b.z });
    return false;
  });
}
