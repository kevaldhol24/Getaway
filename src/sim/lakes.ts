/**
 * Lakes (Settings → Experiments → Lakes). Where the water is comes from a pure function of the run's seed and the
 * position, so the sim and the view agree and a run replays the same. Off: no water anywhere.
 * Driving into a lake drowns you (the car slows and sinks for `LAKES.drownTime`, then the run ends); police drown too.
 */
import { LAKES as L, WORLDS } from './Tuning';
import { takedown } from './damage';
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

/**
 * Height of the lake bed at (x, z): 0 on land, negative in a lake (water where it's below `LAKES.water`). `above`
 * is the noise level where water starts (the world's `lakes`; lower = more water).
 */
export function lakeBed(seed: number, x: number, z: number, above = L.above): number {
  const fade = smooth(L.flatStart, L.flatStart + L.flatFade, Math.hypot(x, z));
  if (fade <= 0) return 0;
  return -smooth(above, above + L.rise, noise(seed ^ 0x1a4e, x, z, L.size)) * L.depth * fade;
}

/** True if (x, z) is water (always false when lakes are off). */
export function inWater(run: Run, x: number, z: number): boolean {
  return !!run.options.lakes && lakeBed(run.seed, x, z, WORLDS[run.options.world ?? 'grass'].lakes) < L.water;
}

/** True if a circle of radius r at (x, z), plus the shore margin, is all dry land (checks the middle and 8 points round it). */
export function dry(run: Run, x: number, z: number, r: number): boolean {
  if (!run.options.lakes) return true;
  if (inWater(run, x, z)) return false;
  const rr = r + L.shoreMargin;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    if (inWater(run, x + Math.cos(a) * rr, z + Math.sin(a) * rr)) return false;
  }
  return true;
}

/** Your car in water slows and sinks, then drowns (`run.sink` 0..1 for the view); police in water wreck at once. */
export function lakes(run: Run, dt: number): void {
  if (!run.options.lakes) return;
  const car = run.car;
  if (run.sink > 0 || (car.y <= 0 && inWater(run, car.x, car.z))) {
    if (run.sink === 0) run.events.push({ type: 'splash', x: car.x, z: car.z });
    run.sink = Math.min(1, run.sink + dt / L.drownTime);
    const k = Math.max(0, 1 - L.drag * dt);
    car.vx *= k;
    car.vz *= k;
  }
  for (const p of run.police)
    if (p.wreck <= 0 && p.y <= 0 && inWater(run, p.x, p.z)) {
      run.events.push({ type: 'splash', x: p.x, z: p.z });
      takedown(run, p);
    }
}
