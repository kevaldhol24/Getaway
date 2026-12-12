/**
 * Pebbles (Experiment, Keval 9 Dec 2026): small stones on the ground that never hurt, but you feel them. Driving over
 * one at speed jolts the car: a little speed lost and the car knocked a few degrees aside, like a real tyre hitting a
 * stone. They replace the small stones that used to be scenery you drove through, so everything that looks like rock
 * now does something: big rocks and trees are solid, pebbles bump, grass and bushes are soft.
 *
 * Placed per chunk from a random stream of their own (the rocks and trees stay exactly where they were).
 */
import { cellSeed, mulberry32 } from '../util/rng';
import { CHASE, PEBBLES, WORLD } from './Tuning';
import { dry } from './lakes';
import type { Pebble, Run } from './state';

/** Mixed into the run's seed so pebbles have their own random numbers. */
const SALT = 0x5bd1e995;

function makePebbles(run: Run, key: string): Pebble[] {
  if (run.tutorial) return []; // the first-run tutorial drives on an empty field
  const [cx, cz] = key.split(',').map(Number);
  const rng = mulberry32(cellSeed(run.seed ^ SALT, cx, cz));
  const rocks = run.obstacles.get(key) ?? [];
  const out: Pebble[] = [];
  const n = PEBBLES.perChunk[0] + Math.floor(rng() * (PEBBLES.perChunk[1] - PEBBLES.perChunk[0] + 1));
  for (let i = 0; i < n; i++) {
    const x = (cx + rng()) * WORLD.chunk;
    const z = (cz + rng()) * WORLD.chunk;
    const s = PEBBLES.size[0] + rng() * (PEBBLES.size[1] - PEBBLES.size[0]);
    const r = PEBBLES.radius * s;
    const rot = rng() * Math.PI * 2;
    const kind = Math.floor(rng() * 4);
    if (Math.hypot(x, z) < WORLD.clearStart) continue;
    if (rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + 1)) continue;
    if (!dry(run, x, z, r)) continue;
    out.push({ x, z, r, s, rot, kind });
  }
  return out;
}

/** Keeps the pebbles in step with the chunks of rocks and trees, and away from the current checkpoint's area. */
function keepPebbles(run: Run): void {
  const c = run.checkpoint;
  const clear = (list: Pebble[]): Pebble[] => (c ? list.filter((p) => Math.hypot(p.x - c.x, p.z - c.z) > c.r + CHASE.clearMargin + p.r) : list);
  for (const key of run.obstacles.keys()) if (!run.pebbles.has(key)) run.pebbles.set(key, clear(makePebbles(run, key)));
  for (const key of [...run.pebbles.keys()]) if (!run.obstacles.has(key)) run.pebbles.delete(key);
  if (c && c !== run.pebbleCheck) {
    run.pebbleCheck = c;
    for (const [key, list] of run.pebbles) run.pebbles.set(key, clear(list));
    run.chunkVersion++; // the view redraws the ground things
  }
}

export function pebbles(run: Run, dt: number): void {
  if (!run.options.pebbles || !run.options.obstacles) return;
  keepPebbles(run);
  run.bumpCool = Math.max(0, run.bumpCool - dt);
  const car = run.car;
  if (run.bumpCool > 0 || car.y > 0 || run.sink > 0) return;
  const speed = Math.hypot(car.vx, car.vz);
  if (speed < PEBBLES.from) return;
  for (const list of run.pebbles.values())
    for (const p of list) {
      if (Math.abs(p.x - car.x) > 3 || Math.abs(p.z - car.z) > 3) continue;
      if (Math.hypot(p.x - car.x, p.z - car.z) > p.r + PEBBLES.reach) continue;
      // How hard (0..1): mostly speed, a bit more for a bigger stone, so every bump is felt.
      const k = Math.min(1, speed / 24) * (0.6 + 0.4 * (p.s / PEBBLES.size[1]));
      const keep = 1 - PEBBLES.slow * k;
      // The car turns a little the way of the side the stone was hit on, and its travel turns with it (turning only
      // the nose was lost in the drift, so it did nothing you could feel).
      const side = Math.sign(-(p.x - car.x) * Math.sin(car.heading) + (p.z - car.z) * Math.cos(car.heading)) || 1;
      const a = side * PEBBLES.kick * k;
      const c = Math.cos(a), sn = Math.sin(a);
      const vx = car.vx * keep, vz = car.vz * keep;
      car.vx = vx * c - vz * sn;
      car.vz = vx * sn + vz * c;
      car.heading += a;
      run.bumpCool = PEBBLES.cool;
      run.events.push({ type: 'bump', x: p.x, z: p.z, k });
      return;
    }
}
