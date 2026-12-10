/** The player's car: steering (grippy or drift), turbo, engine, and bumping into rocks and trees. */
import { CAR, CARS, CHASE, CRASH_PHYSICS as CP, DAMAGE, DRIFT, DRIFT_REWARD, GARAGE, HANDBRAKE, TURBO, WORLDS } from './Tuning';
import { contactCircle, fall, resolve } from './collide';
import { carShape, chaseMode, impact } from './common';
import { hurt } from './damage';
import { drive, slide, still } from './motion';
import type { Run } from './state';
import { nearObstacles } from './world';

export function moveCar(run: Run, dt: number): void {
  const car = run.car;
  const L = run.loadout.car;
  car.invuln = Math.max(0, car.invuln - dt);
  car.slowed = Math.max(0, car.slowed - dt);
  // Tyre grip: garage upgrade, times the world's (snow slides).
  const tyres = (1 + L.grip * GARAGE.car.grip.per) * WORLDS[run.options.world ?? 'grass'].grip;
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
  // Ice: the world's slide factor cuts only the sideways grip, so the nose still turns but the car keeps going.
  const slideBy = WORLDS[run.options.world ?? 'grass'].slide ?? 1;
  const grip = (drift ? (run.steer !== 0 ? DRIFT.grip * tyres : DRIFT.recover * tyres) : CAR.grip) * slideBy;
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
  const braking = !!run.options.handbrake && run.brake;
  if (braking) top *= HANDBRAKE.speed; // no turbo while braking
  else if (run.freeTurbo > 0) {
    // Boost power-up: turbo on its own, and the meter stays full.
    top *= TURBO.boost;
    accel *= TURBO.accel;
  } else if (run.boost && run.turbo > 0) {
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

function carObstacles(run: Run): void {
  const car = run.car;
  if (car.y > 1.2) return; // flying over
  nearObstacles(run, car.x, car.z, CAR.radius + 4, (o) => {
    const c = contactCircle(car, carShape(run), o.x, o.z, o.r);
    if (!c) return;
    // Normal from the rock to the car: the rock is body a, immovable.
    const hit = resolve(still(o.x, o.z), { half: 0, r: o.r }, Infinity, car, carShape(run), CP.playerMass * CARS[run.loadout.carId].mass, c, CP.wallBounce);
    if (hit.closing > 4) {
      hurt(run, chaseMode(run) ? impact(hit.closing) * CHASE.rockDamage : DAMAGE.obstacle, 'obstacle');
      run.events.push({ type: 'crash', x: c.px, z: c.pz });
      run.airVoid = true;
    }
  });
}
