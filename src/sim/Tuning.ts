/**
 * Every gameplay number in one place (CLAUDE.md → Code rules). Distances in metres, times in seconds, speeds in m/s,
 * turn rates in radians per second. Change values here, then run `npm run sim` to see what it does to run length.
 */

export const STEP = 1 / 60;

export const CAR = {
  radius: 1.1,
  speed: 17,
  accel: 14,
  /** How fast the car turns while a side is held. */
  turn: 2.5,
  /** How quickly the velocity swings round to where the car points (lower = more drift). */
  grip: 5.5,
  maxHp: 100,
  /** Seconds of no damage after a hit, so one bump isn't counted many times. */
  invuln: 0.55,
};

export const DAMAGE = {
  obstacle: 9,
  patrolRam: 7,
  interceptorRam: 10,
  roadblock: 16,
  spike: 12,
  /** Speed left after hitting an obstacle (share of the speed before). */
  bounceKeep: 0.35,
  /** Seconds the car is slowed after running over spikes, and the speed share it keeps. */
  spikeSlow: 1.6,
  spikeSpeed: 0.55,
};

export type PoliceKind = 'patrol' | 'interceptor';

export const POLICE: Record<PoliceKind, { speed: number; accel: number; turn: number; grip: number; hp: number; lead: number; avoid: number; radius: number }> = {
  /** Chases where you are; a little slower than you, so you can pull away on a straight. */
  patrol: { speed: 15.5, accel: 12, turn: 2.1, grip: 4, hp: 30, lead: 0.25, avoid: 0.55, radius: 1.1 },
  /** Faster; aims where you're going, to cut in front. */
  interceptor: { speed: 19.5, accel: 15, turn: 2.4, grip: 4.5, hp: 40, lead: 0.8, avoid: 0.7, radius: 1.1 },
};

export const CRASH = {
  /** A police car hitting an obstacle faster than this is wrecked (a takedown). */
  wreckSpeed: 7,
  /** Two police cars meeting faster than this (closing speed) both spin out. */
  pileupSpeed: 12,
  spinout: 1.4,
  /** Seconds a wreck stays on the ground before it's cleared. */
  wreckLife: 1.2,
};

/** Wanted levels: when each star arrives (s of run time), police on the map at most, seconds between spawns. */
export const WANTED = [
  { at: 0, maxPolice: 4, spawnEvery: 3.5, interceptors: 0 },
  { at: 60, maxPolice: 7, spawnEvery: 2.4, interceptors: 0.35 },
  { at: 120, maxPolice: 10, spawnEvery: 1.8, interceptors: 0.5 },
];
/** Each takedown brings the next star this many seconds sooner. */
export const TAKEDOWN_HEAT = 1.2;

export const HAZARDS = {
  /** From 2 stars: a spike strip across your path every this many seconds, this far ahead. */
  spikeEvery: 9,
  spikeAhead: 42,
  spikeLength: 9,
  /** From 3 stars: a roadblock (parked police cars with a gap) every this many seconds. */
  roadblockEvery: 16,
  roadblockAhead: 48,
  roadblockCars: 6,
  roadblockGap: 7,
  /** Hazards are cleared once this far behind the car. */
  clearBehind: 60,
};

export const SPAWN = {
  /** Police come in from this distance (off screen), and are removed past `despawn`. */
  near: 42,
  far: 52,
  despawn: 95,
};

export const WORLD = {
  chunk: 60,
  /** Chunks kept around the car in each direction. */
  keep: 2,
  rocksPerChunk: [2, 5],
  treesPerChunk: [3, 7],
  /** No obstacles this close to the start. */
  clearStart: 14,
};

export const PICKUPS = {
  /** Coin bags kept around the car, spawned this far away. */
  bags: 7,
  near: 22,
  far: 46,
  bagCoins: 5,
  bagXp: 3,
  pickupRadius: 2.4,
  /** Wrecks drop a bag this often. */
  wreckDrop: 0.5,
};

export const XP = {
  /** XP for the first level-up, and how much more each next one needs. */
  first: 10,
  more: 10,
  takedownXp: 2,
  takedownCoins: 3,
  /** Takedowns within this many seconds of each other build the combo. */
  comboWindow: 3,
  comboStep: 0.5,
  comboMax: 5,
  /** Health given back on every level-up. */
  levelHeal: 4,
};

export const SCORE = { perSecond: 10, perTakedown: 50, perCoin: 2 };

export const WEAPONS = {
  gun: { cooldown: 0.6, perLevel: -0.07, range: 28, bulletSpeed: 48, damage: 10, damagePerLevel: 5, twinAt: 3 },
  oil: { cooldown: 3.0, perLevel: -0.35, radius: 2.3, radiusPerLevel: 0.45, life: 7, damage: 5 },
  mines: { cooldown: 2.6, perLevel: -0.25, maxOut: 3, arm: 0.5, trigger: 1.8, blast: 3.8, blastPerLevel: 0.5, damage: 45, damagePerLevel: 15 },
  emp: { cooldown: 6.5, perLevel: -0.7, radius: 7, radiusPerLevel: 1.1, stun: 1.6, stunPerLevel: 0.3, damage: 8 },
};

export const BOOSTS = {
  armour: 0.1,
  magnet: 0.3,
  turbo: 0.06,
};

export const UPGRADE_MAX_LEVEL = 5;
