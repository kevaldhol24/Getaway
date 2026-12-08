/**
 * Hills and lakes (Settings → Experiments → Hills and lakes). The ground height is a pure function of the run's seed
 * and the position, so the sim and the view agree and a run replays the same. Off: flat ground at 0, no water.
 * Car heights (`car.y`, `police.y`) stay "above the ground"; `terrainStep` handles following the slopes and the jumps.
 */
import { CAR, TERRAIN as T, CRASH_PHYSICS as K } from './Tuning';
import type { Run } from './state';

/** Hash of a grid corner to 0..1. */
function hash(seed: number, ix: number, iz: number): number {
  let h = seed ^ Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iz, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise, 0..1, with blobs about `size` m across. */
function noise(seed: number, x: number, z: number, size: number): number {
  const fx = x / size, fz = z / size;
  const ix = Math.floor(fx), iz = Math.floor(fz);
  let tx = fx - ix, tz = fz - iz;
  tx = tx * tx * (3 - 2 * tx);
  tz = tz * tz * (3 - 2 * tz);
  const a = hash(seed, ix, iz), b = hash(seed, ix + 1, iz), c = hash(seed, ix, iz + 1), d = hash(seed, ix + 1, iz + 1);
  return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Raw ground height at (x, z) (below `T.water` is lake bed). */
export function terrainHeight(seed: number, x: number, z: number): number {
  const fade = smooth(T.flatStart, T.flatStart + T.flatFade, Math.hypot(x, z));
  if (fade <= 0) return 0;
  const hills = (noise(seed, x, z, T.hillSize) - 0.5) * 2 * T.hill + (noise(seed ^ 0x5bd1, x, z, T.bumpSize) - 0.5) * 2 * T.bump;
  const lake = smooth(T.lakeAbove, T.lakeAbove + 0.16, noise(seed ^ 0x1a4e, x, z, T.lakeSize)) * T.lakeDepth;
  return (hills - lake) * fade;
}

/** What a car rests on at (x, z): the ground, or the water surface over a lake. 0 when the experiment is off. */
export function groundAt(run: Run, x: number, z: number): number {
  if (!run.options.terrain) return 0;
  return Math.max(T.water, terrainHeight(run.seed, x, z));
}

/** True if (x, z) is lake (always false when the experiment is off). */
export function inWater(run: Run, x: number, z: number): boolean {
  return !!run.options.terrain && terrainHeight(run.seed, x, z) < T.water;
}

/**
 * Before the car moves: remember the ground under it. After: if the ground fell away faster than gravity can pull the
 * car down (a crest at speed), the car takes off with the upward speed it had; flying, the ground passing underneath
 * changes its height above it. Water slows everything in it.
 */
export function terrainBefore(run: Run): number {
  return groundAt(run, run.car.x, run.car.z);
}

export function terrainStep(run: Run, before: number, dt: number): void {
  if (!run.options.terrain) return;
  const car = run.car;
  const after = groundAt(run, car.x, car.z);
  const climb = (after - before) / dt;
  if (car.y > 0) {
    // Flying: the ground moving under the car changes its height above it (it lands in the car's own step).
    car.y -= after - before;
    if (car.y <= 0) {
      car.y = 0;
      car.vy = 0;
    }
  } else if (climb < run.climb - K.gravity * dt) {
    // The ground drops away faster than the car can fall: take off with last step's climb.
    car.y = 0.001;
    car.vy = run.climb;
    car.spinRate = 0;
  }
  run.climb = car.y > 0 ? 0 : climb;
  for (const b of [car, ...run.police]) {
    if (!inWater(run, b.x, b.z) || b.y > 0) continue;
    const speed = Math.hypot(b.vx, b.vz);
    const cap = T.waterSpeed * CAR.speed;
    if (speed > cap) {
      const k = Math.max(cap / speed, 1 - T.waterDrag * dt);
      b.vx *= k;
      b.vz *= k;
    }
  }
}
