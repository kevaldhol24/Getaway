/** Spike strips and roadblocks put down ahead of you at higher stars. */
import { dry } from './lakes';
import { CAR, DAMAGE, ESCALATION, HAZARDS, HEAT } from './Tuning';
import { chaseMode } from './common';
import { hurt } from './damage';
import { fwdX, fwdZ } from './motion';
import type { Run } from './state';
import { blocked } from './world';
import { addPolice } from './police/spawn';

export function hazards(run: Run, dt: number): void {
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
      if (!blocked(run, x, z, 1.4) && dry(run, x, z, 1.4)) addPolice(run, 'patrol', 'block', x, z, across, 0);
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
