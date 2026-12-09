/** Police eyes: finding a way clear of rocks, and not driving into each other. */
import { POLICE_AI as AI } from '../Tuning';
import { SHAPE } from '../collide';
import { angleTo, fwdX, fwdZ } from '../motion';
import type { Police, Run } from '../state';
import { nearObstacles } from '../world';
import { inWater } from '../lakes';

/** Lakes: how often (m) police check for water along a way they might take. */
const WATER_STEP = 3;

/**
 * The heading nearest `aim` that's clear of rocks and trees for the next moment's drive (a strip the car's width plus
 * a margin). With no clear way, the one with the most room, and `room` (m) says how far that is so they can brake.
 */
export function clearWay(run: Run, p: Police, aim: number, speed: number): { heading: number; room: number; dodging: boolean } {
  const look = AI.lookBase + speed * AI.lookTime;
  const rocks: { x: number; z: number; r: number }[] = [];
  nearObstacles(run, p.x, p.z, look + 3, (o) => rocks.push(o));
  const lakes = !!run.options.lakes;
  if (!rocks.length && !lakes) return { heading: aim, room: Infinity, dodging: false };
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
    // Lakes: water ahead counts like a rock (they'd drown).
    if (lakes)
      for (let d = WATER_STEP; d < Math.min(first, look); d += WATER_STEP)
        if (inWater(run, p.x + fx * d, p.z + fz * d)) return d;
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
export function avoidPolice(run: Run, p: Police): number {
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
