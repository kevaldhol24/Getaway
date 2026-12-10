/**
 * Jump ramps (worlds with `ramps`, e.g. the Junkyard): wedges on the ground. Drive up one fast and you fly; police
 * that follow you up fly too. Coming at it from the side or the back does nothing (you just roll over it).
 *
 * Placed per chunk from a random stream of their own (rocks, trees and pebbles stay where they were), clear of
 * rocks and trees, water, the start and the current checkpoint.
 */
import { cellSeed, mulberry32 } from '../util/rng';
import { CHASE, RAMPS, WORLD, WORLDS } from './Tuning';
import { dry } from './lakes';
import type { Ramp, Run } from './state';

/** Mixed into the run's seed so ramps have their own random numbers. */
const SALT = 0x2f6b1c3d;
/** The circle round a ramp that must be clear of rocks and trees (m). */
const CLEAR = RAMPS.length / 2 + 3;

function makeRamps(run: Run, key: string, n: [number, number]): Ramp[] {
  const [cx, cz] = key.split(',').map(Number);
  const rng = mulberry32(cellSeed(run.seed ^ SALT, cx, cz));
  const rocks = run.obstacles.get(key) ?? [];
  const out: Ramp[] = [];
  const count = n[0] + Math.floor(rng() * (n[1] - n[0] + 1));
  for (let i = 0; i < count; i++) {
    const x = (cx + rng()) * WORLD.chunk;
    const z = (cz + rng()) * WORLD.chunk;
    const dir = rng() * Math.PI * 2;
    if (Math.hypot(x, z) < WORLD.clearStart + CLEAR) continue;
    if (rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + CLEAR)) continue;
    if (!dry(run, x, z, CLEAR)) continue;
    out.push({ x, z, dir });
  }
  return out;
}

/** Keeps the ramps in step with the chunks, and out of the current checkpoint's area. */
function keepRamps(run: Run, n: [number, number]): void {
  const c = run.checkpoint;
  const clear = (list: Ramp[]): Ramp[] => (c ? list.filter((r) => Math.hypot(r.x - c.x, r.z - c.z) > c.r + CHASE.clearMargin + CLEAR) : list);
  for (const key of run.obstacles.keys()) if (!run.ramps.has(key)) run.ramps.set(key, clear(makeRamps(run, key, n)));
  for (const key of [...run.ramps.keys()]) if (!run.obstacles.has(key)) run.ramps.delete(key);
  if (c && c !== run.rampCheck) {
    run.rampCheck = c;
    for (const [key, list] of run.ramps) run.ramps.set(key, clear(list));
    run.chunkVersion++; // the view redraws the ground things
  }
}

interface Body { x: number; z: number; vx: number; vz: number; y: number; vy: number; spinRate: number }

/**
 * A car driving up a ramp fast enough rides its surface with the upward speed it leaves the lip with (so it climbs,
 * then flies). Returns true the moment a car starts a jump.
 */
function launch(run: Run, b: Body): boolean {
  if (b.y > RAMPS.height + 0.1) return false;
  for (const list of run.ramps.values())
    for (const r of list) {
      const dx = b.x - r.x, dz = b.z - r.z;
      if (Math.abs(dx) > RAMPS.length || Math.abs(dz) > RAMPS.length) continue;
      const c = Math.cos(r.dir), s = Math.sin(r.dir);
      const along = dx * c + dz * s;
      const side = -dx * s + dz * c;
      if (Math.abs(along) > RAMPS.length / 2 || Math.abs(side) > RAMPS.width / 2) continue;
      const surface = ((along + RAMPS.length / 2) / RAMPS.length) * RAMPS.height;
      if (b.y > surface + 0.05) return false; // flying over it
      // Too slow, or across or down it: the car just rolls over (a stopped car must never be stuck on a ramp).
      const up = b.vx * c + b.vz * s;
      if (up < RAMPS.from) return false;
      const started = b.y <= 0 && b.vy <= 0;
      b.y = Math.max(0.001, surface);
      b.vy = Math.min(RAMPS.max, up * RAMPS.perSpeed);
      b.spinRate = 0; // flies straight
      return started;
    }
  return false;
}

export function ramps(run: Run): void {
  const n = WORLDS[run.options.world ?? 'grass'].ramps;
  if (!n || !run.options.obstacles) return;
  keepRamps(run, n);
  if (run.sink === 0 && launch(run, run.car)) run.events.push({ type: 'jump', x: run.car.x, z: run.car.z });
  for (const p of run.police) if (p.wreck <= 0) launch(run, p);
}
