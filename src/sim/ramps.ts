/**
 * Jump ramps (worlds with `ramps`, e.g. the Junkyard): wedges on the ground. Drive up one fast and you fly; police
 * that follow you up fly too. Coming at it from the side or the back does nothing (you just roll over it).
 *
 * Placed per chunk from a random stream of their own (rocks, trees and pebbles stay where they were), clear of
 * rocks and trees, water, the start and the current checkpoint.
 */
import { cellSeed, mulberry32 } from '../util/rng';
import { CARS, CHASE, CRASH, CRASH_PHYSICS as CP, RAMPS, WORLD, WORLDS } from './Tuning';
import { SHAPE, contactCircle, resolve } from './collide';
import { carShape, chaseMode, impact, policeMass } from './common';
import { hurt, takedown } from './damage';
import { dry } from './lakes';
import { still } from './motion';
import type { Police, Ramp, Run } from './state';

/** Mixed into the run's seed so ramps have their own random numbers. */
const SALT = 0x2f6b1c3d;
/** The circle round a ramp that must be clear of rocks and trees (m). */
const CLEAR = RAMPS.length / 2 + 3;

function makeRamps(run: Run, key: string, n: [number, number]): Ramp[] {
  if (run.tutorial) return []; // the first-run tutorial drives on an empty field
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

interface Body { x: number; z: number; vx: number; vz: number; y: number; vy: number; spinRate: number; heading: number }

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
      // ...and facing up it (a car bounced backwards off the lip mustn't take off).
      if (up < RAMPS.from || Math.cos(b.heading - r.dir) < 0.5) return false;
      const started = b.y <= 0 && b.vy <= 0;
      b.y = Math.max(0.001, surface);
      b.vy = Math.min(RAMPS.max, up * RAMPS.perSpeed);
      b.spinRate = 0; // flies straight
      return started;
    }
  return false;
}

/**
 * The ramp's raised part is solid for a car on the ground that isn't driving up it (hit from the back, the sides, or
 * too slow): two circles along its upper part (the low end stays open so a slow car just bumps the slope). Calls
 * `fn` with how hard each contact hit; the car is pushed out.
 */
const WALLS = [0, RAMPS.length * 0.27];
type Shape = (typeof SHAPE)['player'];
type Mover = Parameters<typeof contactCircle>[0];
function walls(run: Run, b: Mover, shape: Shape, mass: number, fn: (closing: number, x: number, z: number, up: boolean) => void): void {
  if (b.y > 0) return; // riding up it, or flying
  for (const list of run.ramps.values())
    for (const r of list) {
      if (Math.abs(b.x - r.x) > RAMPS.length + 3 || Math.abs(b.z - r.z) > RAMPS.length + 3) continue;
      for (const at of WALLS) {
        const ox = r.x + Math.cos(r.dir) * at, oz = r.z + Math.sin(r.dir) * at;
        const c = contactCircle(b, shape, ox, oz, RAMPS.width / 2);
        if (!c) continue;
        // Going up the slope (too slow to ride it): a bump, never damage.
        const up = b.vx * Math.cos(r.dir) + b.vz * Math.sin(r.dir) > 0;
        const hit = resolve(still(ox, oz), { half: 0, r: RAMPS.width / 2 }, Infinity, b, shape, mass, c, CP.wallBounce);
        fn(hit.closing, c.px, c.pz, up);
      }
    }
}

export function ramps(run: Run): void {
  const n = WORLDS[run.options.world ?? 'grass'].ramps;
  if (!n || !run.options.obstacles) return;
  keepRamps(run, n);
  const car = run.car;
  if (run.sink === 0 && launch(run, car)) run.events.push({ type: 'jump', x: car.x, z: car.z });
  // Hitting one the wrong way hurts like a rock.
  walls(run, car, carShape(run), CP.playerMass * CARS[run.loadout.carId].mass, (closing, x, z, up) => {
    if (closing <= 4 || up) return;
    hurt(run, impact(closing) * (chaseMode(run) ? CHASE.rockDamage : 1), 'obstacle');
    run.events.push({ type: 'crash', x, z });
    run.airVoid = true;
  });
  for (const p of run.police) {
    if (p.wreck > 0) continue;
    launch(run, p);
    walls(run, p, SHAPE[p.kind], policeMass(run, p), (closing, _x, _z, up) => !up && wreck(run, p, closing));
  }
}

/** A police car that hits a ramp hard is wrecked (like hitting a rock). */
function wreck(run: Run, p: Police, closing: number): void {
  if (closing <= CRASH.wreckSpeed || p.wreck > 0) return;
  takedown(run, p);
  p.vx *= 0.2;
  p.vz *= 0.2;
}
