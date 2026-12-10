/** How each police car drives: patrols, guards, heist chasers, chase-mode drifting chasers, and their crashes into rocks. */
import { CAR, CHASE, CRASH, CRASH_PHYSICS as CP, DRIFT, KIND_CHASE, PATROL, PHYSICS, POLICE, POLICE_AI as AI, POLICE_SKILL, WORLDS } from '../Tuning';
import { SHAPE, contactCircle, fall, resolve, skid } from '../collide';
import { chaseMode, policeMass, skilled, wanted } from '../common';
import { takedown } from '../damage';
import { angleTo, drive, fwdX, fwdZ, slide, slowDown, still } from '../motion';
import type { Police, Run } from '../state';
import { nearObstacles } from '../world';
import { avoidPolice, clearWay } from './steer';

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

/** Moves one police car for a step: wrecked, spun out, stunned, guarding, patrolling or chasing. */
export function movePolice(run: Run, p: Police, dt: number): void {
  if (p.role === 'block') return;
  if (p.wreck > 0) {
    slowDown(p, 14, dt);
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    if ((p.wreck -= dt) <= 0) p.wreck = -1;
    return;
  }
  const t = POLICE[p.kind];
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
  } else heistDrive(run, p, dist, dt);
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

/** Heist-mode chasers. Far: aim where you're going (smarter at more stars). Close: drive straight into you, faster, to ram. */
function heistDrive(run: Run, p: Police, dist: number, dt: number): void {
  const t = POLICE[p.kind];
  const w = wanted(run);
  const car = run.car;
  const ramming = dist < PHYSICS.ramRange;
  const lead = ramming ? 0.12 : t.lead * (1 + w.smart);
  const tx = car.x + car.vx * lead;
  const tz = car.z + car.vz * lead;
  const want = Math.atan2(tz - p.z, tx - p.x) + feeler(run, p) * (t.avoid + w.smart * 0.3) * (ramming ? 0.4 : 1) + avoidPolice(run, p);
  p.heading += Math.max(-t.turn * dt, Math.min(t.turn * dt, angleTo(p.heading, want)));
  const boostBy = dist > 45 ? 1.2 : ramming ? PHYSICS.ramBoost : 1;
  drive(p, t.speed * w.speed * boostBy, t.accel * (ramming ? 1.4 : 1), t.grip, dt);
}

/**
 * Chase-mode police: they drive like you (drift physics) and each has a job by its id: ram straight in, cut to where
 * you'll be, or come up one side of you and then turn in. They steer round each other and slow down to turn.
 */
function chaseDrive(run: Run, p: Police, dist: number, dt: number): void {
  const t = POLICE[p.kind];
  const w = wanted(run);
  const car = run.car;
  const job = p.id % 4;
  const speed = CAR.speed * CHASE.policeSpeed * w.speed * KIND_CHASE[p.kind].speed * skilled(run, POLICE_SKILL.speed);
  // How far ahead to aim: where you'll be when they get there (rammers less), smarter with more stars.
  const ahead = Math.min(AI.interceptMax, dist / speed) * (job === 0 ? AI.ramLead : 0.75 + 0.3 * w.smart) * skilled(run, POLICE_SKILL.aim);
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
  const turn = CAR.turn * (run.options.drift ? DRIFT.turn : 1) * CHASE.policeTurn * (1 + 0.04 * run.stars) * skilled(run, POLICE_SKILL.turn);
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
  // Snow and sand: police slide like you do (the world's grip).
  slide(p, top, t.accel, (way.dodging ? AI.dodgeGrip : CHASE.policeGrip) * WORLDS[run.options.world ?? 'grass'].grip * (WORLDS[run.options.world ?? 'grass'].slide ?? 1) ** 0.5, dt);
  // Brakes on hard when a rock is that close (slide alone only eases off).
  if (way.room < speed * AI.brakeTime) slowDown(p, AI.brake, dt);
}
