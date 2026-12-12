import { cellSeed, mulberry32 } from '../util/rng';
import type { Obstacle, Run } from './state';
import { CHASE, WORLD, WORLDS, type WorldId } from './Tuning';
import { dry } from './lakes';

/** Chunk key for chunk coordinates. */
export const chunkKey = (cx: number, cz: number) => `${cx},${cz}`;

/** The obstacles of one chunk: the same for a given seed whenever and however often it's made. */
function makeChunk(seed: number, cx: number, cz: number, world: WorldId): Obstacle[] {
  const rng = mulberry32(cellSeed(seed, cx, cz));
  const out: Obstacle[] = [];
  const size = WORLD.chunk;
  const place = (kind: Obstacle['kind'], n: number) => {
    for (let i = 0; i < n; i++) {
      const x = (cx + rng()) * size;
      const z = (cz + rng()) * size;
      const s = kind === 'rock' ? 0.8 + rng() * 1.1 : 0.85 + rng() * 0.5;
      const r = kind === 'rock' ? 1.4 * s : 1.1 * s;
      if (Math.hypot(x, z) < WORLD.clearStart + r) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + 2.5)) continue;
      out.push({ x, z, r, kind, s, rot: rng() * Math.PI * 2 });
    }
  };
  const [r0, r1] = WORLDS[world].rocks ?? WORLD.rocksPerChunk;
  const [t0, t1] = WORLDS[world].trees ?? WORLD.treesPerChunk;
  place('rock', r0 + Math.floor(rng() * (r1 - r0 + 1)));
  place('tree', t0 + Math.floor(rng() * (t1 - t0 + 1)));
  return out;
}

/** Keeps the chunks round the car made and drops far ones. Returns true when the set changed (the view rebuilds). */
export function updateChunks(run: Run): boolean {
  const ccx = Math.floor(run.car.x / WORLD.chunk);
  const ccz = Math.floor(run.car.z / WORLD.chunk);
  let changed = false;
  const want = new Set<string>();
  for (let dx = -WORLD.keep; dx <= WORLD.keep; dx++)
    for (let dz = -WORLD.keep; dz <= WORLD.keep; dz++) {
      const k = chunkKey(ccx + dx, ccz + dz);
      want.add(k);
      if (!run.obstacles.has(k)) {
        // The first-run tutorial drives on an empty field (src/sim/tutorial.ts refills the chunks off screen after).
        run.obstacles.set(k, run.options.obstacles && !run.tutorial ? makeChunk(run.seed, ccx + dx, ccz + dz, run.options.world ?? 'grass').filter((o) => !inCheckpoint(run, o) && dry(run, o.x, o.z, o.r)) : []);
        changed = true;
      }
    }
  for (const k of [...run.obstacles.keys()])
    if (!want.has(k)) {
      run.obstacles.delete(k);
      changed = true;
    }
  return changed;
}

/** True if a rock or tree is inside the current checkpoint's area (its circle plus `CHASE.clearMargin`). */
function inCheckpoint(run: Run, o: Obstacle): boolean {
  const c = run.checkpoint;
  return !!c && Math.hypot(o.x - c.x, o.z - c.z) < c.r + CHASE.clearMargin + o.r;
}

/**
 * Removes the rocks and trees inside the current checkpoint's area from the chunks already made (chunks made later
 * leave them out in `updateChunks`). The checkpoint is far off screen when it's placed, so nothing vanishes in view.
 * Returns true if any were removed (the view rebuilds its obstacles then).
 */
export function clearCheckpoint(run: Run): boolean {
  let removed = false;
  for (const [k, list] of run.obstacles) {
    const kept = list.filter((o) => !inCheckpoint(run, o));
    if (kept.length !== list.length) {
      run.obstacles.set(k, kept);
      removed = true;
    }
  }
  return removed;
}

/** Calls `fn` for every obstacle within `range` of (x, z) (checks only the nearby chunks). */
export function nearObstacles(run: Run, x: number, z: number, range: number, fn: (o: Obstacle) => void): void {
  const c0x = Math.floor((x - range) / WORLD.chunk);
  const c1x = Math.floor((x + range) / WORLD.chunk);
  const c0z = Math.floor((z - range) / WORLD.chunk);
  const c1z = Math.floor((z + range) / WORLD.chunk);
  for (let cx = c0x; cx <= c1x; cx++)
    for (let cz = c0z; cz <= c1z; cz++) {
      const list = run.obstacles.get(chunkKey(cx, cz));
      if (list) for (const o of list) if (Math.abs(o.x - x) < range + o.r && Math.abs(o.z - z) < range + o.r) fn(o);
    }
}

/** True if a circle at (x, z) of radius r overlaps any obstacle. */
export function blocked(run: Run, x: number, z: number, r: number): boolean {
  let hit = false;
  nearObstacles(run, x, z, r + 3, (o) => {
    if (Math.hypot(o.x - x, o.z - z) < o.r + r) hit = true;
  });
  return hit;
}
