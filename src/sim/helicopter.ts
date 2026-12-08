/** The helicopter (chase, 5 stars) and its marked bomb drops. */
import { CAR, CRASH, ESCALATION, HELI, SPAWN } from './Tuning';
import { hurt } from './damage';
import { angleTo, fwdX, fwdZ } from './motion';
import type { Run } from './state';

/**
 * Hovers behind you and drops bombs where you're heading. Every drop is a ring on the ground first (`HELI.warn` s), so
 * you can always swerve out: no unmarked hits.
 */
export function helicopter(run: Run, dt: number): void {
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
