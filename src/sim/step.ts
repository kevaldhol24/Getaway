import type { Checkpoint, CheckpointKind, HitSource, Police, Role, Run } from './state';
import {
  BUST, CAR, CHASE, COMBO, CRASH, DAMAGE, DRIFT, DRIFT_REWARD, TURBO, GARAGE, HAZARDS, HEAT, LOOT, PATROL, PHYSICS, POLICE, SPAWN, STEP, WANTED, WEAPONS, XP,
  type PoliceKind,
} from './Tuning';
import { blocked, nearObstacles, updateChunks } from './world';
import { CARS, CRASH_PHYSICS as CP, ESCALATION, HELI, KIND_CHASE, POLICE_AI as AI } from './Tuning';
import { SHAPE, contact, contactCircle, fall, resolve, skid, type Body } from './collide';

/** Advances a run by one fixed step. Does nothing after the bust. */
export function step(run: Run, dt = STEP): void {
  if (run.mode !== 'playing') return;
  const before = Math.floor(run.time / 10);
  run.time += dt;
  if (Math.floor(run.time / 10) > before) run.xp += XP.per10s;
  if (updateChunks(run)) run.chunkVersion++;

  const heist = run.options.mode === 'heist';
  moveCar(run, dt);
  updateHeat(run, dt);
  spawnPolice(run, dt);
  if (heist) {
    keepPatrols(run);
    keepLoot(run, dt);
  }
  for (const p of run.police) movePolice(run, p, dt);
  policeCollisions(run);
  carPoliceCollisions(run);
  run.police = run.police.filter((p) => !(p.wreck < 0) && !gone(run, p));

  weapons(run, dt);
  if (heist) {
    hazards(run, dt);
    robbery(run);
    cornered(run, dt);
  } else {
    checkpoints(run, dt);
    hazards(run, dt);
    helicopter(run, dt);
  }

  if ((run.comboTimer -= dt) <= 0) run.combo = 0;
  const by = run.car.hp <= 0 ? 'damage' : run.bust >= BUST.time ? 'cornered' : null;
  if (by) {
    run.car.hp = Math.max(0, run.car.hp);
    run.mode = 'busted';
    run.bustedBy = by;
    run.events.push({ type: 'busted', by });
  }
}

// ---------- helpers ----------

const fwdX = (h: number) => Math.cos(h);
const fwdZ = (h: number) => Math.sin(h);
/** Shortest signed angle from a to b. */
const angleTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const wanted = (run: Run) => WANTED[run.stars];
const chasing = (p: Police) => p.role === 'chase' && p.wreck <= 0;
const chaseMode = (run: Run) => run.options.mode === 'chase';
/** Chase mode: damage grows with how hard you hit, between a floor and a cap. */
const impact = (speed: number) => Math.min(CHASE.damageMax, Math.max(CHASE.damageMin, (speed - CHASE.damageFrom) * CHASE.damagePerSpeed));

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

/**
 * Drift handling: swings the direction of travel round towards the nose (by `grip` per second, as an angle, so the
 * speed is kept through the slide), then speeds up or slows down towards `top`.
 */
function slide(o: { heading: number; vx: number; vz: number }, top: number, accel: number, grip: number, dt: number): void {
  let speed = Math.hypot(o.vx, o.vz);
  const dir = speed > 0.5 ? Math.atan2(o.vz, o.vx) : o.heading;
  const next = dir + angleTo(dir, o.heading) * Math.min(1, grip * dt);
  speed = speed < top ? Math.min(top, speed + accel * dt) : Math.max(top, speed - accel * 1.5 * dt);
  o.vx = Math.cos(next) * speed;
  o.vz = Math.sin(next) * speed;
}

function hurt(run: Run, amount: number, source: HitSource): void {
  const car = run.car;
  if (car.invuln > 0) return;
  car.invuln = CAR.invuln;
  const armour = run.loadout.car.armour * GARAGE.car.armour.per;
  const dmg = amount * Math.max(0.3, 1 - armour);
  car.hp -= dmg;
  run.events.push({ type: 'hit', x: car.x, z: car.z, amount: dmg, source });
}

function addHeat(run: Run, n: number): void {
  run.heat += n;
  run.calm = 0;
  updateStars(run);
}

function updateStars(run: Run): void {
  let stars = 0;
  for (const t of chaseMode(run) ? CHASE.stars : HEAT.stars) if (run.heat >= t) stars++;
  if (stars === run.stars) return;
  const up = stars > run.stars;
  run.stars = stars;
  run.maxStars = Math.max(run.maxStars, stars);
  run.events.push({ type: 'star', stars, up });
  // Lost them: every chaser gives up and goes back on patrol.
  if (stars === 0) for (const p of run.police) if (p.role === 'chase') p.role = 'patrol';
}

/** Chase mode: the first checkpoint you drive into, or the first police car you ram, makes you wanted. */
function alert(run: Run): void {
  if (run.alerted) return;
  run.alerted = true;
  run.heat = Math.max(run.heat, CHASE.startHeat);
  updateStars(run);
}

function takedown(run: Run, p: Police): void {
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

function gone(run: Run, p: Police): boolean {
  if (p.wreck > 0) return false;
  if (p.role === 'guard') return !run.loot.some((l) => l.id === p.site);
  const d = Math.hypot(p.x - run.car.x, p.z - run.car.z);
  return d > (p.role === 'block' ? 85 : p.role === 'patrol' ? 115 : SPAWN.despawn);
}

function addPolice(run: Run, kind: PoliceKind, role: Role, x: number, z: number, heading: number, speed: number, site = 0): Police {
  const p: Police = {
    id: run.nextId++, kind, role, x, z, heading, vx: Math.cos(heading) * speed, vz: Math.sin(heading) * speed,
    hp: POLICE[kind].hp * wanted(run).hp, spin: 0, spinRate: 0, stun: 0, wreck: 0, site, wander: 0, blame: 0, y: 0, vy: 0, backoff: 0,
  };
  run.police.push(p);
  return p;
}

/** A free spot `d` metres from the car at angle `a`, or null. */
function spot(run: Run, a: number, d: number, r: number): { x: number; z: number } | null {
  const x = run.car.x + Math.cos(a) * d;
  const z = run.car.z + Math.sin(a) * d;
  return blocked(run, x, z, r) ? null : { x, z };
}

// ---------- the player's car ----------

function moveCar(run: Run, dt: number): void {
  const car = run.car;
  const L = run.loadout.car;
  car.invuln = Math.max(0, car.invuln - dt);
  car.slowed = Math.max(0, car.slowed - dt);
  const tyres = 1 + L.grip * GARAGE.car.grip.per;
  const drift = run.options.drift;
  const model = CARS[run.loadout.carId];
  const turn = CAR.turn * model.turn * tyres * (drift ? DRIFT.turn : 1);
  fall(car, dt);
  // Thrown into the air by a hit: it flies on (spinning) until it lands.
  if (car.y > 0) {
    car.heading += car.spinRate * dt;
    car.yaw = 0;
    car.x += car.vx * dt;
    car.z += car.vz * dt;
    carObstacles(run);
    return;
  }
  // Spun by a hit (or your own oil): the nose swings round for a moment and steering waits, but the engine keeps
  // driving (Keval: the car must never stop on a hit).
  const spinning = car.spin > 0;
  if (spinning) {
    car.heading += car.spinRate * dt;
    car.spinRate *= Math.max(0, 1 - CP.spinDamp * dt);
    car.spin = Math.max(0, car.spin - dt);
    car.yaw = 0;
  }
  // Drift steering: holding a side breaks traction (the car slides); straight ahead the grip returns.
  const grip = drift ? (run.steer !== 0 ? DRIFT.grip * tyres : DRIFT.recover * tyres) : CAR.grip;
  if (spinning) {
    // (heading already turned above)
  } else if (drift) {
    // The turn rate eases towards the steering (in quickly, out quicker), so drifts flow instead of snapping.
    const want = run.steer * turn;
    const rate = (run.steer !== 0 ? DRIFT.turnIn : DRIFT.turnOut) * dt;
    car.yaw += Math.max(-turn * rate, Math.min(turn * rate, want - car.yaw));
    car.heading += car.yaw * dt;
  } else car.heading += run.steer * turn * dt;
  let top = CAR.speed * model.speed * (1 + L.engine * GARAGE.car.engine.per) * (car.slowed > 0 ? DAMAGE.spikeSpeed : 1);
  let accel = CAR.accel * model.accel;
  if (run.boost && run.turbo > 0) {
    top *= TURBO.boost;
    accel *= TURBO.accel;
    run.turbo = Math.max(0, run.turbo - TURBO.drain * dt);
  } else if (!run.boost) run.turbo = Math.min(1, run.turbo + (TURBO.recharge + TURBO.rechargePerLevel * L.turbo) * dt);
  if (drift) {
    const speed = Math.hypot(car.vx, car.vz);
    if (speed > 1) {
      const slip = Math.abs(Math.atan2(Math.sin(Math.atan2(car.vz, car.vx) - car.heading), Math.cos(Math.atan2(car.vz, car.vx) - car.heading)));
      // Drifting pays: a little extra speed and turbo while you slide.
      const k = Math.min(1, slip / DRIFT_REWARD.fullAt);
      top *= (1 - DRIFT.slideDrag * k) * (1 + DRIFT_REWARD.speed * k);
      if (!run.boost) run.turbo = Math.min(1, run.turbo + DRIFT_REWARD.turbo * k * dt);
    }
  }
  if (drift) slide(car, top, accel, grip, dt);
  else drive(car, top, accel, grip, dt);
  car.x += car.vx * dt;
  car.z += car.vz * dt;

  carObstacles(run);
}

/** A still thing to bump into (rocks, trees, a parked roadblock car). */
const still = (x: number, z: number, heading = 0): Body => ({ x, z, heading, vx: 0, vz: 0, y: 0, vy: 0, spin: 0, spinRate: 0 });

function carObstacles(run: Run): void {
  const car = run.car;
  if (car.y > 1.2) return; // flying over
  nearObstacles(run, car.x, car.z, CAR.radius + 4, (o) => {
    const c = contactCircle(car, carShape(run), o.x, o.z, o.r);
    if (!c) return;
    // Normal from the rock to the car: the rock is body a, immovable.
    const hit = resolve(still(o.x, o.z), { half: 0, r: o.r }, Infinity, car, carShape(run), CP.playerMass * CARS[run.loadout.carId].mass, c, CP.wallBounce);
    if (hit.closing > 4) {
      hurt(run, chaseMode(run) ? impact(hit.closing) : DAMAGE.obstacle, 'obstacle');
      run.events.push({ type: 'crash', x: c.px, z: c.pz });
    }
  });
}

// ---------- heat ----------

function updateHeat(run: Run, dt: number): void {
  run.ramTimer = Math.max(0, run.ramTimer - dt);
  if (chaseMode(run)) {
    // Chase mode: quiet until you go for a checkpoint or ram the police, then the pursuit only ever grows.
    if (!run.alerted) return;
    run.heat += CHASE.heatPerSecond * dt;
    run.calm = 0;
    updateStars(run);
    return;
  }
  const seen = run.police.some((p) => chasing(p) && Math.hypot(p.x - run.car.x, p.z - run.car.z) < HEAT.calmRange);
  run.calm = seen ? 0 : run.calm + dt;
  if (run.calm > HEAT.calmAfter && run.heat > 0) {
    run.heat = Math.max(0, run.heat - HEAT.coolRate * dt);
    updateStars(run);
  }
}

// ---------- police ----------

/** While you're wanted and they still know where you are, more chasers come in from off screen. */
function spawnPolice(run: Run, dt: number): void {
  const w = wanted(run);
  if (run.stars === 0 || (!chaseMode(run) && run.calm > HEAT.calmAfter)) return;
  if ((run.spawnTimer -= dt) > 0) return;
  const chase = chaseMode(run);
  run.spawnTimer = chase ? CHASE.spawnEvery[run.stars] : w.spawnEvery;
  if (run.police.filter(chasing).length >= (chase ? CHASE.maxPolice[run.stars] : w.maxPolice)) return;
  const car = run.car;
  for (let tries = 0; tries < 8; tries++) {
    // Mostly from behind and the sides, so they chase; now and then from ahead.
    const side = run.rng() < 0.8 ? Math.PI + (run.rng() * 2 - 1) * 1.9 : (run.rng() * 2 - 1) * 0.9;
    const at = spot(run, car.heading + side, SPAWN.near + run.rng() * (SPAWN.far - SPAWN.near), 2);
    if (!at) continue;
    const kind = pickKind(run, w.interceptors);
    addPolice(run, kind, 'chase', at.x, at.z, Math.atan2(car.z - at.z, car.x - at.x), POLICE[kind].speed * 0.7);
    return;
  }
}

/** Which police car comes next. Chase mode unlocks kinds by stars (`ESCALATION`). */
function pickKind(run: Run, interceptors: number): PoliceKind {
  if (!chaseMode(run)) return run.rng() < interceptors ? 'interceptor' : 'patrol';
  const E = ESCALATION;
  const vans = run.police.filter((p) => p.kind === 'van' && p.wreck <= 0).length;
  if (run.stars >= E.vansFrom && vans < E.maxVans && run.rng() < E.vanShare) return 'van';
  if (run.stars >= E.interceptorsFrom && run.rng() < interceptors) return 'interceptor';
  return 'patrol';
}

/** A few police cars always cruise the area, wanted or not. */
function keepPatrols(run: Run): void {
  const n = run.police.filter((p) => p.role === 'patrol' && p.wreck <= 0).length;
  if (n >= PATROL.count) return;
  const at = spot(run, run.rng() * Math.PI * 2, 60 + run.rng() * 30, 2);
  if (at) addPolice(run, 'patrol', 'patrol', at.x, at.z, run.rng() * Math.PI * 2, POLICE.patrol.speed * PATROL.speedShare);
}

/** Keeps loot sites (with their guards) around the car; far ones go. */
function keepLoot(run: Run, dt: number): void {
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

function slowDown(p: { vx: number; vz: number }, rate: number, dt: number): void {
  const s = Math.hypot(p.vx, p.vz);
  if (s < 1e-3) return;
  const k = Math.max(0, s - rate * dt) / s;
  p.vx *= k;
  p.vz *= k;
}

/** Steers round an obstacle straight ahead (not always well; that's how chasers crash). Returns -1, 0 or 1. */
function feeler(run: Run, p: Police): number {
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
  return dodge;
}

function movePolice(run: Run, p: Police, dt: number): void {
  if (p.role === 'block') return;
  if (p.wreck > 0) {
    slowDown(p, 14, dt);
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    if ((p.wreck -= dt) <= 0) p.wreck = -1;
    return;
  }
  const t = POLICE[p.kind];
  const w = wanted(run);
  const car = run.car;
  const dist = Math.hypot(car.x - p.x, car.z - p.z);
  // Not wanted: nobody chases you. Wanted: patrols and guards notice you when you're close.
  if (run.stars === 0 && p.role === 'chase') p.role = 'patrol';
  // Guards never leave their treasure until it's taken.
  if (run.stars > 0 && p.role === 'patrol' && dist < PATROL.spotRange) p.role = 'chase';

  let wild = false;
  fall(p, dt);
  p.backoff = Math.max(0, p.backoff - dt);
  p.blame = Math.max(0, p.blame - dt);
  if (p.y > 0 || p.spin > 0) {
    // Thrown or spun out by a hit: no control, the tyres scrub.
    skid(p, dt);
    if (p.y <= 0) p.spin -= dt;
    wild = true;
  } else if (p.stun > 0) {
    p.stun -= dt;
    slowDown(p, 10, dt);
    wild = true;
  } else if (p.role === 'guard') {
    slowDown(p, 8, dt);
    p.heading += angleTo(p.heading, Math.atan2(car.z - p.z, car.x - p.x)) * Math.min(1, dt * 2);
  } else if (p.role === 'patrol') {
    if (run.rng() < dt * 0.4) p.wander = (run.rng() * 2 - 1) * 0.8;
    p.heading += (p.wander + feeler(run, p) * 1.2) * dt;
    drive(p, t.speed * PATROL.speedShare, t.accel, t.grip, dt);
  } else if (chaseMode(run)) {
    chaseDrive(run, p, dist, dt);
  } else {
    // Far: aim where you're going (smarter at more stars). Close: drive straight into you, faster, to ram.
    const ramming = dist < PHYSICS.ramRange;
    const lead = ramming ? 0.12 : t.lead * (1 + w.smart);
    const tx = car.x + car.vx * lead;
    const tz = car.z + car.vz * lead;
    const want = Math.atan2(tz - p.z, tx - p.x) + feeler(run, p) * (t.avoid + w.smart * 0.3) * (ramming ? 0.4 : 1) + avoidPolice(run, p);
    p.heading += Math.max(-t.turn * dt, Math.min(t.turn * dt, angleTo(p.heading, want)));
    const boostBy = dist > 45 ? 1.2 : ramming ? PHYSICS.ramBoost : 1;
    drive(p, t.speed * w.speed * boostBy, t.accel * (ramming ? 1.4 : 1), t.grip, dt);
  }
  p.x += p.vx * dt;
  p.z += p.vz * dt;

  if (p.y > 1.2) return;
  nearObstacles(run, p.x, p.z, t.radius + 4, (o) => {
    if (p.wreck > 0) return;
    const c = contactCircle(p, SHAPE[p.kind], o.x, o.z, o.r);
    if (!c) return;
    const hit = resolve(still(o.x, o.z), { half: 0, r: o.r }, Infinity, p, SHAPE[p.kind], policeMass(run, p), c, CP.wallBounce);
    if (hit.closing > CRASH.wreckSpeed || (wild && hit.closing > 4)) {
      takedown(run, p);
      p.vx *= 0.2;
      p.vz *= 0.2;
    }
  });
}

/** Your car's hit shape, from its model's size (CARS look). */
const carShape = (run: Run) => {
  const look = CARS[run.loadout.carId].look;
  const L = look.length ?? 3.6, W = look.width ?? 1.95;
  return { half: L / 2 - W / 2, r: W / 2 };
};

const policeMass = (run: Run, p: Police) => (CP.policeMass + CP.massPerStar * run.stars) * (chaseMode(run) ? KIND_CHASE[p.kind].mass : 1);

/**
 * Chase-mode police: they drive like you (drift physics) and each has a job by its id: ram straight in, cut to where
 * you'll be, or come up one side of you and then turn in. They steer round each other and slow down to turn.
 */
function chaseDrive(run: Run, p: Police, dist: number, dt: number): void {
  const t = POLICE[p.kind];
  const w = wanted(run);
  const car = run.car;
  const job = p.id % 4;
  const speed = CAR.speed * CHASE.policeSpeed * w.speed * KIND_CHASE[p.kind].speed;
  // How far ahead to aim: where you'll be when they get there (rammers less), smarter with more stars.
  const ahead = Math.min(AI.interceptMax, dist / speed) * (job === 0 ? AI.ramLead : 0.75 + 0.3 * w.smart);
  let tx = car.x + car.vx * ahead;
  let tz = car.z + car.vz * ahead;
  if (job >= 2 && dist > AI.cutIn) {
    const sp = Math.hypot(car.vx, car.vz) || 1;
    const side = job === 2 ? 1 : -1;
    tx += (-car.vz / sp) * AI.flankSide * side;
    tz += (car.vx / sp) * AI.flankSide * side;
  }
  const aim = Math.atan2(tz - p.z, tx - p.x) + avoidPolice(run, p);
  const way = clearWay(run, p, aim, Math.hypot(p.vx, p.vz));
  const want = way.heading;
  const turn = CAR.turn * (run.options.drift ? DRIFT.turn : 1) * CHASE.policeTurn * (1 + 0.04 * run.stars);
  const off = angleTo(p.heading, want);
  const steer = turn * (way.dodging ? AI.dodgeTurn : 1);
  p.heading += Math.max(-steer * dt, Math.min(steer * dt, off));
  let top = speed * (dist > 45 ? 1.2 : 1);
  if (Math.abs(off) > AI.brakeAngle) top *= AI.brakeShare; // you're behind it: slow down and come round
  if (p.backoff > 0) top *= 0.6; // just hit you: ease off instead of pushing into you
  // A rock close ahead whichever way: brake so a hit is a bump, not a wreck.
  if (way.room < speed * AI.brakeTime) top = Math.min(top, Math.max(AI.crawl, way.room / AI.brakeTime));
  // Dodging a rock: they stop drifting and grip, like a driver who's seen it coming.
  if (way.dodging) top *= AI.dodgeShare;
  slide(p, top, t.accel, way.dodging ? AI.dodgeGrip : CHASE.policeGrip, dt);
  // Brakes on hard when a rock is that close (slide alone only eases off).
  if (way.room < speed * AI.brakeTime) slowDown(p, AI.brake, dt);
}

/**
 * The heading nearest `aim` that's clear of rocks and trees for the next moment's drive (a strip the car's width plus
 * a margin). With no clear way, the one with the most room, and `room` (m) says how far that is so they can brake.
 */
function clearWay(run: Run, p: Police, aim: number, speed: number): { heading: number; room: number; dodging: boolean } {
  const look = AI.lookBase + speed * AI.lookTime;
  const rocks: { x: number; z: number; r: number }[] = [];
  nearObstacles(run, p.x, p.z, look + 3, (o) => rocks.push(o));
  if (!rocks.length) return { heading: aim, room: Infinity, dodging: false };
  const half = SHAPE[p.kind].r + AI.margin;
  /** How far the car can go along heading h before a rock (Infinity: clear past `look`). */
  const free = (h: number) => {
    const fx = Math.cos(h), fz = Math.sin(h);
    let first = Infinity;
    for (const o of rocks) {
      const ox = o.x - p.x, oz = o.z - p.z;
      const ahead = ox * fx + oz * fz;
      if (ahead < -o.r || ahead > look + o.r) continue;
      const side = Math.abs(ox * -fz + oz * fx);
      if (side < o.r + half) first = Math.min(first, Math.max(0, ahead - Math.sqrt((o.r + half) ** 2 - side * side)));
    }
    return first;
  };
  let best = aim, bestCost = Infinity, roomiest = aim, most = -1;
  for (let i = 0; i <= 16; i++) {
    const off = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.2;
    const h = aim + off;
    const room = free(h);
    if (room > most) { most = room; roomiest = h; }
    if (room !== Infinity) continue;
    // Prefer small changes from the aim, and the side the car is already turning to (no dithering).
    const cost = Math.abs(off) + 0.35 * Math.abs(angleTo(p.heading, h));
    if (cost < bestCost) { best = h; bestCost = cost; }
  }
  const heading = bestCost === Infinity ? roomiest : best;
  // Where it's actually going (it slides): heading for a rock there means brake and grip too.
  const travel = speed > 1 ? Math.atan2(p.vz, p.vx) : p.heading;
  const room = Math.min(free(heading), free(travel));
  return { heading, room, dodging: heading !== aim || room !== Infinity };
}

/** Steering (rad) away from other police this car would pass too close to in the next moment. */
function avoidPolice(run: Run, p: Police): number {
  const fx = fwdX(p.heading), fz = fwdZ(p.heading);
  let steer = 0;
  for (const q of run.police) {
    if (q === p || q.wreck > 0) continue;
    const rx = q.x - p.x, rz = q.z - p.z;
    if (rx * rx + rz * rz > AI.avoidRange * AI.avoidRange) continue;
    const vx = q.vx - p.vx, vz = q.vz - p.vz;
    const vv = vx * vx + vz * vz;
    const tc = vv > 0.01 ? Math.max(0, -(rx * vx + rz * vz) / vv) : 0;
    if (tc > AI.avoidTime) continue;
    const gap = Math.hypot(rx + vx * tc, rz + vz * tc);
    if (gap > AI.avoidGap) continue;
    const urgency = (1 - tc / AI.avoidTime) * (1 - gap / AI.avoidGap);
    const side = fx * rz - fz * rx; // > 0: the other car is on the turning-positive side
    steer -= (side >= 0 ? 1 : -1) * urgency;
  }
  return Math.max(-1, Math.min(1, steer)) * AI.avoidTurn;
}

function policeCollisions(run: Run): void {
  const list = run.police;
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      const aStill = a.role === 'block';
      const bStill = b.role === 'block';
      if (a.wreck > 0 || b.wreck > 0 || (aStill && bStill) || Math.abs(a.y - b.y) > 1.2) continue;
      const c = contact(a, SHAPE[a.kind], b, SHAPE[b.kind]);
      if (!c) continue;
      const outOfControl = a.spin > 0 || a.stun > 0 || b.spin > 0 || b.stun > 0;
      // A car you sent flying into another: that one's on you too.
      const blame = Math.max(a.blame, b.blame);
      a.blame = b.blame = blame;
      const hit = resolve(a, SHAPE[a.kind], aStill ? Infinity : policeMass(run, a), b, SHAPE[b.kind], bStill ? Infinity : policeMass(run, b), c, CP.bounce);
      if (hit.closing <= 0) continue;
      // Into a parked roadblock car fast: the moving one is wrecked.
      if (aStill || bStill) {
        if (hit.closing > CRASH.wreckSpeed) takedown(run, aStill ? b : a);
        continue;
      }
      // A car out of control slams another: both go.
      if (hit.closing > CRASH.wreckSpeed && outOfControl) {
        takedown(run, a);
        takedown(run, b);
      }
      if (hit.closing > CP.bigHit) run.events.push({ type: 'crash', x: c.px, z: c.pz });
    }
}

function carPoliceCollisions(run: Run): void {
  const car = run.car;
  for (const p of run.police) {
    if (p.wreck > 0 || Math.abs(p.y - car.y) > 1.2) continue;
    const c = contact(car, carShape(run), p, SHAPE[p.kind]);
    if (!c) continue;
    const parked = p.role === 'block';
    // Real hits: pushed apart, momentum swapped by mass (police get heavier with stars), spin from where it hit, and
    // a hard one throws the lighter car (you) into the air.
    const hit = resolve(car, carShape(run), CP.playerMass * CARS[run.loadout.carId].mass, p, SHAPE[p.kind], parked ? Infinity : policeMass(run, p), c, parked ? CP.wallBounce : CP.bounce);
    const closing = hit.closing;
    if (closing <= 0) continue;
    if (closing > CP.bigHit) run.events.push({ type: 'crash', x: c.px, z: c.pz });
    if (parked) {
      if (closing > 3) hurt(run, DAMAGE.roadblock, 'roadblock');
      continue;
    }
    p.backoff = AI.backoff;
    if (closing > 2) p.blame = AI.blameTime;
    if (closing > 4) alert(run);
    // Ramming a police car is a crime (heat); only cars already after you hurt you.
    if (run.ramTimer <= 0 && closing > 4 && p.role !== 'guard') {
      run.ramTimer = HEAT.ramCooldown;
      addHeat(run, HEAT.ram);
    }
    if (chaseMode(run)) {
      if (closing > CHASE.damageFrom) hurt(run, impact(closing) * KIND_CHASE[p.kind].damage, 'ram');
    } else if (p.role === 'chase' && closing > 2 && p.stun <= 0) {
      const base = p.kind === 'interceptor' ? DAMAGE.interceptorRam : DAMAGE.patrolRam;
      hurt(run, base * (1 + DAMAGE.ramPerStar * Math.max(0, run.stars - 1)), 'ram');
    }
  }
}

/** Fills the bust meter while police (or police and an obstacle) box you in; drive clear and it empties. */
function cornered(run: Run, dt: number): void {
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

// ---------- weapons (yours: from the garage) ----------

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

function weapons(run: Run, dt: number): void {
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

// ---------- hazards: spike strips and roadblocks, at higher stars ----------

function hazards(run: Run, dt: number): void {
  const car = run.car;
  const fx = fwdX(car.heading);
  const fz = fwdZ(car.heading);
  const hunted = run.calm < HEAT.calmAfter;
  const chase = chaseMode(run);
  const spikeFrom = chase ? ESCALATION.spikesFrom : HAZARDS.spikeFrom;
  const roadblockFrom = chase ? ESCALATION.roadblocksFrom : HAZARDS.roadblockFrom;
  if (hunted && run.stars >= spikeFrom && (run.spikeTimer -= dt) <= 0) {
    run.spikeTimer = HAZARDS.spikeEvery * (0.8 + run.rng() * 0.4);
    const side = (run.rng() * 2 - 1) * 6;
    const x = car.x + fx * HAZARDS.spikeAhead - fz * side;
    const z = car.z + fz * HAZARDS.spikeAhead + fx * side;
    if (!blocked(run, x, z, 2)) run.spikes.push({ x, z, angle: car.heading + Math.PI / 2, half: HAZARDS.spikeLength / 2, used: false });
  }
  if (hunted && run.stars >= roadblockFrom && (run.roadblockTimer -= dt) <= 0) {
    run.roadblockTimer = HAZARDS.roadblockEvery * (0.8 + run.rng() * 0.4);
    const n = HAZARDS.roadblockCars;
    const gapAt = 1 + Math.floor(run.rng() * (n - 1));
    const across = car.heading + Math.PI / 2;
    const cx = car.x + fx * HAZARDS.roadblockAhead;
    const cz = car.z + fz * HAZARDS.roadblockAhead;
    const spacing = 2.5;
    let off = -((n - 1) * spacing + HAZARDS.roadblockGap) / 2;
    for (let i = 0; i < n; i++) {
      if (i === gapAt) off += HAZARDS.roadblockGap - spacing;
      const x = cx + Math.cos(across) * off;
      const z = cz + Math.sin(across) * off;
      off += spacing;
      if (!blocked(run, x, z, 1.4)) addPolice(run, 'patrol', 'block', x, z, across, 0);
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

// ---------- helicopter (chase, 5 stars) ----------

/**
 * Hovers behind you and drops bombs where you're heading. Every drop is a ring on the ground first (`HELI.warn` s), so
 * you can always swerve out: no unmarked hits.
 */
function helicopter(run: Run, dt: number): void {
  const car = run.car;
  if (run.stars >= ESCALATION.heliFrom && !run.heli) {
    // Comes in from off screen behind you.
    const back = car.heading + Math.PI;
    run.heli = { x: car.x + Math.cos(back) * SPAWN.far, z: car.z + Math.sin(back) * SPAWN.far, heading: car.heading, timer: HELI.firstAfter };
    run.events.push({ type: 'heli' });
  }
  const h = run.heli;
  if (h) {
    // Station: ahead of you and off to one side, so it's on screen without hiding the car or the police behind you.
    const tx = car.x + fwdX(car.heading) * HELI.ahead - fwdZ(car.heading) * HELI.side;
    const tz = car.z + fwdZ(car.heading) * HELI.ahead + fwdX(car.heading) * HELI.side;
    const dx = tx - h.x, dz = tz - h.z;
    const d = Math.hypot(dx, dz);
    const step = Math.min(d, HELI.speed * dt);
    if (d > 0.01) { h.x += (dx / d) * step; h.z += (dz / d) * step; }
    h.heading += angleTo(h.heading, Math.atan2(car.z - h.z, car.x - h.x)) * Math.min(1, dt * 2);
    if ((h.timer -= dt) <= 0) {
      h.timer = HELI.every;
      run.drops.push({ x: car.x + car.vx * HELI.lead * HELI.warn, z: car.z + car.vz * HELI.lead * HELI.warn, r: HELI.radius, t: HELI.warn, max: HELI.warn });
    }
  }
  for (const b of run.drops) {
    if ((b.t -= dt) > 0) continue;
    run.events.push({ type: 'blast', x: b.x, z: b.z, r: b.r });
    const d = Math.hypot(car.x - b.x, car.z - b.z);
    if (d < b.r + CAR.radius) {
      hurt(run, HELI.damage, 'heli');
      const k = (b.r + CAR.radius - d) / (b.r + CAR.radius);
      car.vx += ((car.x - b.x) / (d || 1)) * HELI.push * k;
      car.vz += ((car.z - b.z) / (d || 1)) * HELI.push * k;
      car.vy = Math.max(car.vy, 4 * k);
    }
    // Police caught in it spin out (their own bomb: no takedown for you).
    for (const p of run.police)
      if (p.wreck <= 0 && p.role !== 'block' && Math.hypot(p.x - b.x, p.z - b.z) < b.r) { p.spin = CRASH.spinout; p.spinRate = 5; }
  }
  run.drops = run.drops.filter((b) => b.t > 0);
}

// ---------- robbing loot ----------

function robbery(run: Run): void {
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

// ---------- checkpoints (chase mode) ----------

function checkpoints(run: Run, dt: number): void {
  const car = run.car;
  if (!run.checkpoint) newCheckpoint(run);
  const c = run.checkpoint;
  if (!c) return;
  const d = Math.hypot(car.x - c.x, car.z - c.z);
  const inside = d < c.r;
  if (inside) alert(run);
  if (c.kind === 'park') c.fill = inside ? c.fill + dt / CHASE.fillTime : Math.max(0, c.fill - CHASE.drain * dt);
  else if (c.kind === 'drift') {
    const speed = Math.hypot(car.vx, car.vz);
    const slip = speed > 5 ? Math.abs(angleTo(car.heading, Math.atan2(car.vz, car.vx))) : 0;
    if (inside && slip > CHASE.driftSlip) c.fill += dt / CHASE.driftFill;
    else if (!inside) c.fill = Math.max(0, c.fill - CHASE.drain * dt);
  } else if (c.kind === 'smash') {
    for (const k of c.crates)
      if (!k.hit && Math.hypot(car.x - k.x, car.z - k.z) < CHASE.crateHit) {
        k.hit = true;
        alert(run);
        run.events.push({ type: 'crate', x: k.x, z: k.z });
      }
    c.fill = c.crates.filter((k) => k.hit).length / c.crates.length;
  } else {
    if (d < CHASE.grabHit) c.fill = 1;
    else if ((c.timeLeft -= dt) <= 0) {
      // Got away: no cash, a new checkpoint somewhere else.
      run.events.push({ type: 'cpMissed' });
      run.checkpoint = null;
      return;
    }
  }
  if (c.fill < 1) return;
  const cash = Math.round((CHASE.cash + CHASE.cashGrow * run.checkpoints) * (c.kind === 'grab' ? CHASE.grabBonus : 1));
  run.cash += cash;
  run.xp += XP.rob;
  run.checkpoints++;
  run.heat += CHASE.checkpointHeat;
  updateStars(run);
  run.events.push({ type: 'checkpoint', x: c.x, z: c.z, cash });
  run.lastKind = c.kind;
  run.kindsDone[c.kind]++;
  run.checkpoint = null;
}

/** Puts out the next checkpoint: the first is always a plain park; then a random kind, never the same twice running. */
function newCheckpoint(run: Run): void {
  const car = run.car;
  let kind: CheckpointKind = 'park';
  if (run.checkpoints > 0) {
    const options = (Object.entries(CHASE.kinds) as [CheckpointKind, number][]).filter(([k]) => k !== run.lastKind);
    let roll = run.rng() * options.reduce((a, [, w]) => a + w, 0);
    kind = options[options.length - 1][0];
    for (const [k, w] of options) if ((roll -= w) < 0) { kind = k; break; }
  }
  const r = kind === 'drift' ? CHASE.driftRadius : kind === 'smash' ? CHASE.smashRadius : kind === 'grab' ? CHASE.grabHit : CHASE.radius;
  for (let tries = 0; tries < 10; tries++) {
    const dist = CHASE.near + run.rng() * (CHASE.far - CHASE.near);
    const at = spot(run, car.heading + (run.rng() * 2 - 1) * 2, dist, Math.max(r, 3) + 1);
    if (!at) continue;
    const crates: Checkpoint['crates'] = [];
    if (kind === 'smash')
      for (let i = 0; i < CHASE.crates; i++) {
        const a = (i / CHASE.crates) * Math.PI * 2 + run.rng() * 0.8;
        const rr = r * (0.25 + run.rng() * 0.5);
        crates.push({ x: at.x + Math.cos(a) * rr, z: at.z + Math.sin(a) * rr, hit: false });
      }
    const timeLeft = (dist / CAR.speed) * CHASE.grabTime + CHASE.grabSpare;
    run.checkpoint = { kind, x: at.x, z: at.z, r, fill: 0, crates, timeLeft };
    run.events.push({ type: 'cpNew', kind });
    return;
  }
}
