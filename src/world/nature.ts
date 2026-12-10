import { inWater } from '../sim/lakes';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Obstacle, Run } from '../sim/state';
import { RAMPS, WORLD, type WorldId } from '../sim/Tuning';
import { cellSeed, mulberry32 } from '../util/rng';
import { junkModel, kenneyReady, natureModel } from './kenney';
import { WORLD_LOOKS } from './worlds';

/**
 * The world's look with the Kenney Nature Kit (Settings → Experiments → Car models: New): several kinds of tree and
 * stone for the obstacles (sized to their hit circles), and small plants scattered on the grass. View-only: the
 * plants have no hit shape and come from their own seed, so they never change the game.
 */

/** Kit units to metres: trees ~5-7 m tall, stones ~2.8 m across (the sim's rock circle is 1.4 m x size). */
const TREE_SCALE = 4.3;
const STONE_SCALE = 2.8;
/** Stones in the kit are flat; stretch them up so they read as rocks you can crash into. */
const STONE_HEIGHT = 1.9;
const PLANT_SCALE = 4.5;

/** View slots (pools) for each world's models: index i holds that world's i-th tree / stone / plant. */
export const TREE_SLOTS = ['tree0', 'tree1', 'tree2', 'tree3', 'tree4'];
export const STONE_SLOTS = ['stone0', 'stone1', 'stone2', 'stone3'];
export const PLANT_SLOTS = ['plant0', 'plant1', 'plant2', 'plant3', 'plant4', 'plant5', 'plant6', 'plant7', 'plant8', 'plant9'];

/** The geometry for a slot in a world (null if that world has nothing there or the models aren't loaded). */
export function natureGeometry(world: WorldId, slot: string): THREE.BufferGeometry | null {
  if (!kenneyReady()) return null;
  const look = WORLD_LOOKS[world];
  const i = Number(slot.replace(/\D/g, ''));
  const kind = slot.replace(/\d/g, '');
  const name = kind === 'tree' ? look.trees[i] : kind === 'stone' ? look.stones[i] : look.plants[i];
  if (!name) return null;
  if (name.startsWith('junk:')) return junkModel(name.slice(5));
  const k = kind === 'tree' ? TREE_SCALE : kind === 'stone' ? STONE_SCALE : PLANT_SCALE;
  return natureModel(name, world, look.paint, look.snowTop, k, kind === 'stone' ? k * STONE_HEIGHT : k);
}

/** Which tree or stone slot an obstacle gets: fixed by where it stands, so it never changes. */
export function obstacleModel(o: Obstacle, world: WorldId): number {
  const h = Math.abs(Math.floor(o.x * 7.31 + o.z * 3.17));
  const look = WORLD_LOOKS[world];
  return o.kind === 'tree' ? h % look.trees.length : h % look.stones.length;
}

/** The plants of every chunk the sim has made: [plant index, x, z, turn, size]. */
export function plants(run: Run, out: (i: number, x: number, z: number, rot: number, s: number) => void): void {
  const look = WORLD_LOOKS[run.options.world ?? 'grass'];
  const weights = look.plantWeights;
  const total = weights.reduce((a, b) => a + b, 0);
  for (const key of run.obstacles.keys()) {
    const [cx, cz] = key.split(',').map(Number);
    // A seed of their own, so the plants never touch the sim's random numbers.
    const rng = mulberry32(cellSeed(run.seed ^ 0x9e3779b9, cx, cz));
    for (let n = 0; n < look.plantsPerChunk; n++) {
      let pick = rng() * total;
      let i = 0;
      while ((pick -= weights[i]) > 0) i++;
      const x = (cx + rng()) * WORLD.chunk, z = (cz + rng()) * WORLD.chunk, rot = rng() * Math.PI * 2, size = 0.75 + rng() * 0.6;
      if (!inWater(run, x, z)) out(i, x, z, rot, size);
    }
  }
}

/** Ground patches per chunk (flat shapes under everything): darker grass and bare dirt break up the plain green. */
export const PATCHES_PER_CHUNK = 4;

/** A flat, lumpy disc 1 m across, lying on the ground; coloured per instance. */
export function patchGeometry(): THREE.BufferGeometry {
  const n = 9;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 0.5 * (0.75 + 0.25 * Math.sin(i * 2.7) + 0.1 * Math.cos(i * 5.1));
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  return new THREE.ShapeGeometry(new THREE.Shape(pts)).rotateX(-Math.PI / 2);
}

/**
 * A crater (the Moon's ground patches), 1 m across like `patchGeometry`: a dark floor inside a light rim, as vertex
 * colours that multiply the patch colour (so the material needs `vertexColors` while it's used).
 */
export function craterGeometry(): THREE.BufferGeometry {
  const floor = new THREE.CircleGeometry(0.4, 20);
  const rim = new THREE.RingGeometry(0.4, 0.5, 20);
  const shade = (g: THREE.BufferGeometry, k: number) => {
    const n = g.getAttribute('position').count;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(k), 3));
    return g;
  };
  return mergeGeometries([shade(floor, 0.62), shade(rim, 1)])!.rotateX(-Math.PI / 2);
}

/** The ground patches of every chunk: [colour index, x, z, turn, size in m]. */
export function patches(run: Run, out: (c: number, x: number, z: number, rot: number, s: number) => void): void {
  for (const key of run.obstacles.keys()) {
    const [cx, cz] = key.split(',').map(Number);
    const rng = mulberry32(cellSeed(run.seed ^ 0x51ed27, cx, cz));
    for (let n = 0; n < PATCHES_PER_CHUNK; n++) {
      const c = Math.floor(rng() * 3), x = (cx + rng()) * WORLD.chunk, z = (cz + rng()) * WORLD.chunk, rot = rng() * Math.PI * 2, size = 8 + rng() * 14;
      if (!inWater(run, x, z)) out(c, x, z, rot, size);
    }
  }
}

/**
 * A jump ramp (src/sim/ramps.ts): a steel wedge RAMPS.length x RAMPS.width, rising along +x to RAMPS.height, with
 * a yellow and black lip so you can see which way it faces. Vertex colours, one geometry for every ramp.
 */
export function rampGeometry(): THREE.BufferGeometry {
  const { length: L, width: W, height: H } = RAMPS;
  const parts: THREE.BufferGeometry[] = [];
  const steel = new THREE.Color(0x8a9096), side = new THREE.Color(0x5a6066), yellow = new THREE.Color(0xffc629), black = new THREE.Color(0x222222);
  const tri = (pts: number[][], c: THREE.Color) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(pts.flatMap(() => [c.r, c.g, c.b]), 3));
    g.computeVertexNormals();
    parts.push(g);
  };
  const quad = (a: number[], b: number[], c: number[], d: number[], col: THREE.Color) => { tri([a, b, c], col); tri([a, c, d], col); };
  const lip = 0.7; // the striped band at the top end (m)
  const y = (x: number) => ((x + L / 2) / L) * H;
  // Top: steel, then stripes across the lip.
  quad([-L / 2, 0, W / 2], [L / 2 - lip, y(L / 2 - lip), W / 2], [L / 2 - lip, y(L / 2 - lip), -W / 2], [-L / 2, 0, -W / 2], steel);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const z0 = W / 2 - (i * W) / n, z1 = W / 2 - ((i + 1) * W) / n;
    quad([L / 2 - lip, y(L / 2 - lip), z0], [L / 2, H, z0], [L / 2, H, z1], [L / 2 - lip, y(L / 2 - lip), z1], i % 2 ? black : yellow);
  }
  // Sides and the back face.
  tri([[-L / 2, 0, W / 2], [L / 2, 0, W / 2], [L / 2, H, W / 2]], side);
  tri([[-L / 2, 0, -W / 2], [L / 2, H, -W / 2], [L / 2, 0, -W / 2]], side);
  quad([L / 2, 0, W / 2], [L / 2, 0, -W / 2], [L / 2, H, -W / 2], [L / 2, H, W / 2], side);
  return mergeGeometries(parts)!;
}
