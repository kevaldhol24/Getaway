import { cellSeed, mulberry32 } from '../util/rng';
import type { Obstacle, Run } from './state';
import { WORLD } from './Tuning';

/** Chunk key for chunk coordinates. */
export const chunkKey = (cx: number, cz: number) => `${cx},${cz}`;

/** The obstacles of one chunk: the same for a given seed whenever and however often it's made. */
function makeChunk(seed: number, cx: number, cz: number): Obstacle[] {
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
  const [r0, r1] = WORLD.rocksPerChunk;
  const [t0, t1] = WORLD.treesPerChunk;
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
        run.obstacles.set(k, run.options.obstacles ? makeChunk(run.seed, ccx + dx, ccz + dz) : []);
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
