import { inWater } from '../sim/lakes';
import * as THREE from 'three';
import type { Obstacle, Run } from '../sim/state';
import { WORLD } from '../sim/Tuning';
import { cellSeed, mulberry32 } from '../util/rng';
import { kenneyReady, kenneyScaled, type NatureModel } from './kenney';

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

export const TREES: NatureModel[] = ['tree_default', 'tree_oak', 'tree_fat', 'tree_detailed', 'tree_pineRoundA'];
export const STONES: NatureModel[] = ['stone_largeB', 'stone_largeC', 'stone_largeD', 'stone_largeF'];
export const PLANTS: NatureModel[] = [
  'grass', 'grass_large', 'grass_leafs', 'plant_bush', 'plant_bushSmall', 'flower_redA', 'flower_yellowA',
  'flower_purpleA', 'mushroom_redGroup', 'stone_smallA',
];
/** How often each plant is picked (same order as PLANTS): mostly grass, some bushes, a few flowers. */
const PLANT_WEIGHTS = [6, 4, 5, 2, 3, 2, 2, 2, 1, 1];
/** Plants per chunk (60 x 60 m). */
export const PLANTS_PER_CHUNK = 34;

export function natureGeometry(name: NatureModel): THREE.BufferGeometry | null {
  if (!kenneyReady()) return null;
  if (STONES.includes(name)) return kenneyScaled(name, STONE_SCALE, STONE_SCALE * STONE_HEIGHT);
  return kenneyScaled(name, TREES.includes(name) ? TREE_SCALE : PLANT_SCALE);
}

/** Which tree or stone model an obstacle gets: fixed by where it stands, so it never changes. */
export function obstacleModel(o: Obstacle): number {
  const h = Math.abs(Math.floor(o.x * 7.31 + o.z * 3.17));
  return o.kind === 'tree' ? h % TREES.length : h % STONES.length;
}

/** The plants of every chunk the sim has made: [plant index, x, z, turn, size]. */
export function plants(run: Run, out: (i: number, x: number, z: number, rot: number, s: number) => void): void {
  const total = PLANT_WEIGHTS.reduce((a, b) => a + b, 0);
  for (const key of run.obstacles.keys()) {
    const [cx, cz] = key.split(',').map(Number);
    // A seed of their own, so the plants never touch the sim's random numbers.
    const rng = mulberry32(cellSeed(run.seed ^ 0x9e3779b9, cx, cz));
    for (let n = 0; n < PLANTS_PER_CHUNK; n++) {
      let pick = rng() * total;
      let i = 0;
      while ((pick -= PLANT_WEIGHTS[i]) > 0) i++;
      const x = (cx + rng()) * WORLD.chunk, z = (cz + rng()) * WORLD.chunk, rot = rng() * Math.PI * 2, size = 0.75 + rng() * 0.6;
      if (!inWater(run, x, z)) out(i, x, z, rot, size);
    }
  }
}

/** Ground patches per chunk (flat shapes under everything): darker grass and bare dirt break up the plain green. */
export const PATCHES_PER_CHUNK = 4;
export const PATCH_COLOURS = [0x5aa83f, 0x5aa83f, 0x9c8256];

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

/** The ground patches of every chunk: [colour index, x, z, turn, size in m]. */
export function patches(run: Run, out: (c: number, x: number, z: number, rot: number, s: number) => void): void {
  for (const key of run.obstacles.keys()) {
    const [cx, cz] = key.split(',').map(Number);
    const rng = mulberry32(cellSeed(run.seed ^ 0x51ed27, cx, cz));
    for (let n = 0; n < PATCHES_PER_CHUNK; n++) {
      const c = Math.floor(rng() * PATCH_COLOURS.length), x = (cx + rng()) * WORLD.chunk, z = (cz + rng()) * WORLD.chunk, rot = rng() * Math.PI * 2, size = 8 + rng() * 14;
      if (!inWater(run, x, z)) out(c, x, z, rot, size);
    }
  }
}
