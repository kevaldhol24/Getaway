/**
 * Every gameplay number in one place (CLAUDE.md → Code rules). Distances in metres, times in seconds, speeds in m/s,
 * turn rates in radians per second. Change values here, then run `npm run sim` to see what it does to run length.
 */

export const STEP = 1 / 60;

export const CAR = {
  radius: 1.1,
  speed: 24,
  accel: 18,
  /** How fast the car turns while a side is held. */
  turn: 2.5,
  /** How quickly the velocity swings round to where the car points (lower = more drift). */
  grip: 5.5,
  maxHp: 100,
  /** Seconds of no damage after a hit, so one bump isn't counted many times. */
  invuln: 0.55,
};

/**
 * Arcade drift steering (experiment, on by default; Settings → Experiments), "easy drift" style:
 * - the car's turn eases in and out (`turnIn` / `turnOut` per second towards the target turn rate), never snaps;
 * - while a side is held the tyres slide at `grip` (the velocity lags the nose, so the tail swings out);
 * - straight ahead the grip comes back fast at `recover`, so you come out of a drift clean;
 * - speed is kept through the slide (`slideDrag` small), so drifting is never a punishment.
 */
/** `radius`: the drift circle (m) the turn rate aims for at any speed, so a slowed drift stays wide; `minTurn` rad/s floor. */
export const DRIFT = { turn: 0.64, radius: 14, minTurn: 0.7, turnIn: 6, turnOut: 9, grip: 2.8, recover: 9, slideDrag: 0.6 };
/**
 * Drifting costs speed: at a full slide (`fullAt` rad, ~17°) top speed drops by `DRIFT.slideDrag` (60%), less in a
 * light slide. It refills turbo `turbo` a second faster while you slide (`speed` = extra top speed, off).
 */
export const DRIFT_REWARD = { speed: 0, turbo: 0.25, fullAt: 0.3 };

/**
 * Chase mode (Settings → Experiments → Game mode; modelled on how Super Retro Chase plays, not its look):
 * - checkpoints: a circle of `radius` m appears `near`-`far` m away; stay inside to fill its bar (`fillTime` s), the bar
 *   drains at `drain`/s when you leave; a full bar pays `cash` (+`cashGrow` for each one before) and adds heat;
 * - the heat rises by itself (`heatPerSecond`), so the chase only ever gets harder; police from the start;
 * - police drive with the same drifting physics as you: a bit faster on a straight, worse at turning, so a drift
 *   shakes them and they overshoot and crash;
 * - damage scales with how hard you hit (`damagePerSpeed` per m/s of impact above `damageFrom`), between `damageMin`
 *   and `damageMax`; a wreck ends the run.
 */
export const CHASE = {
  radius: 16,
  fillTime: 1.8,
  drain: 0.35,
  near: 100,
  far: 170,
  cash: 25,
  cashGrow: 5,
  checkpointHeat: 6,
  startHeat: 10,
  heatPerSecond: 0.6,
  /** Police top speed and turning, as shares of yours (with drift steering on): faster, but wider turns. */
  policeSpeed: 1.12,
  policeTurn: 0.8,
  policeGrip: 2.2,
  policeLead: 0.3,
  bounce: 0.5,
  /** Seconds a police car wobbles out of control after bumping you (so it can't stick to you). */
  bumpWobble: 0.7,
  damageFrom: 5,
  damagePerSpeed: 0.65,
  damageMin: 3,
  damageMax: 18,
};

/** Turbo (X / Space, or the on-screen button): faster while held, from a meter that refills when you let go. */
export const TURBO = { boost: 1.45, accel: 2.2, drain: 0.55, recharge: 0.1, rechargePerLevel: 0.03 };

export const DAMAGE = {
  obstacle: 10,
  /** Ram damage at 1 star; each star adds `ramPerStar` of it. */
  patrolRam: 6,
  interceptorRam: 9,
  ramPerStar: 0.15,
  roadblock: 16,
  spike: 12,
  /** Speed left after hitting an obstacle (share of the speed before). */
  bounceKeep: 0.35,
  /** Seconds the car is slowed after running over spikes, and the speed share it keeps. */
  spikeSlow: 1.6,
  spikeSpeed: 0.55,
  /** Your own mine going off under you. */
  ownMine: 22,
  /** Seconds spinning out on your own oil. */
  ownOilSpin: 0.9,
};

export type PoliceKind = 'patrol' | 'interceptor';

export const POLICE: Record<PoliceKind, { speed: number; accel: number; turn: number; grip: number; hp: number; lead: number; avoid: number; radius: number }> = {
  /** Chases where you are; a little slower than you, so you can pull away on a straight. */
  patrol: { speed: 22, accel: 16, turn: 2.1, grip: 4, hp: 30, lead: 0.25, avoid: 0.55, radius: 1.1 },
  /** Faster; aims where you're going, to cut in front. */
  interceptor: { speed: 27, accel: 20, turn: 2.4, grip: 4.5, hp: 40, lead: 0.8, avoid: 0.7, radius: 1.1 },
};

/** Police on patrol (not chasing): their speed share, how far away they notice you once you're wanted, and how many. */
export const PATROL = { speedShare: 0.45, spotRange: 34, count: 3 };

export const CRASH = {
  /** A police car hitting an obstacle faster than this is wrecked (a takedown). */
  wreckSpeed: 7,
  /** Two police cars meeting faster than this (closing speed) both spin out. */
  pileupSpeed: 12,
  spinout: 1.4,
  /** Seconds a wreck stays on the ground before it's cleared. */
  wreckLife: 1.2,
};

/**
 * Heat and stars (GTA-style). Crimes add heat; heat sets the stars (`stars[i]` = heat needed for i+1 stars).
 * With no chaser within `calmRange` for `calmAfter` s, heat cools by `coolRate` a second.
 */
export const HEAT = {
  stars: [10, 35, 75, 130, 200],
  rob: 15,
  robPerStar: 3,
  takedown: 2,
  ram: 1.5,
  ramCooldown: 1,
  calmAfter: 4,
  calmRange: 45,
  coolRate: 3,
};

/** Police pressure for 0..5 stars. `smart` = how much better they dodge obstacles and lead their aim. */
export const WANTED = [
  { maxPolice: 0, spawnEvery: 99, interceptors: 0, hp: 1, speed: 1, smart: 0 },
  { maxPolice: 3, spawnEvery: 4.0, interceptors: 0, hp: 1, speed: 1, smart: 0 },
  { maxPolice: 5, spawnEvery: 3.0, interceptors: 0.25, hp: 1.3, speed: 1.04, smart: 0.2 },
  { maxPolice: 7, spawnEvery: 2.4, interceptors: 0.4, hp: 1.7, speed: 1.08, smart: 0.4 },
  { maxPolice: 9, spawnEvery: 2.0, interceptors: 0.55, hp: 2.2, speed: 1.12, smart: 0.6 },
  { maxPolice: 12, spawnEvery: 1.6, interceptors: 0.7, hp: 3, speed: 1.16, smart: 0.8 },
];

export const HAZARDS = {
  /** From 2 stars: a spike strip across your path every this many seconds, this far ahead. */
  spikeFrom: 2,
  spikeEvery: 9,
  spikeAhead: 42,
  spikeLength: 9,
  /** From 3 stars: a roadblock (parked police cars with a gap) every this many seconds. */
  roadblockFrom: 3,
  roadblockEvery: 16,
  roadblockAhead: 48,
  roadblockCars: 6,
  roadblockGap: 7,
};

export const SPAWN = {
  /** Police come in from this distance (off screen), and are removed past `despawn`. */
  near: 50,
  far: 62,
  despawn: 120,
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

/** Guarded loot (cash vans). */
export const LOOT = {
  /** Loot sites kept in the world around the car, placed this far away. */
  sites: 2,
  near: 90,
  far: 140,
  /** Driving within this distance robs it. */
  grab: 3.5,
  cash: 40,
  cashPerStar: 15,
  /** Guards round a site: base + one per this many stars. */
  guards: 2,
  guardsPerStars: 2,
  guardRing: 7,
  /** Seconds before a new site appears after one is robbed. */
  respawn: 12,
  /** Wrecked police drop this much cash, plus this share more per star. */
  wreckCash: 3,
  wreckCashPerStar: 0.25,
};

/** Player XP (kept across runs): per robbery, per wreck, per 10 s survived; XP for level 2, and how much more each next. */
export const XP = { rob: 10, takedown: 2, per10s: 1, first: 40, more: 30 };

/** Takedowns within this many seconds of each other build a combo (more cash each). */
export const COMBO = { window: 3, step: 0.5, max: 5 };

export const SCORE = { perSecond: 2, perTakedown: 20, perCash: 1 };

/** Weapon stats; `perLevel` changes apply for each level above 1. */
export const WEAPONS = {
  gun: { cooldown: 0.95, perLevel: -0.09, range: 22, bulletSpeed: 46, damage: 8, damagePerLevel: 4, twinAt: 4 },
  oil: { cooldown: 3.2, perLevel: -0.35, radius: 2.3, radiusPerLevel: 0.4, life: 7, damage: 5, selfSafe: 0.8 },
  mines: { cooldown: 2.8, perLevel: -0.25, maxOut: 2, arm: 1.0, trigger: 1.8, blast: 3.8, blastPerLevel: 0.45, damage: 40, damagePerLevel: 14 },
  emp: { cooldown: 7, perLevel: -0.7, radius: 7, radiusPerLevel: 1, stun: 1.6, stunPerLevel: 0.3, damage: 6 },
};

/**
 * Bumping cars: masses for the push each takes (police get heavier with stars), and how bouncy a hit is.
 * Chasers within `ramRange` stop leading and drive straight at you, `ramBoost` faster.
 */
export const PHYSICS = { playerMass: 1, policeMass: 1.25, massPerStar: 0.1, bounce: 0.35, ramRange: 15, ramBoost: 1.22 };

/**
 * Busted when boxed in: with at least `need` police chasers (or a chaser and an obstacle) within `close` m of you, the
 * bust meter fills (each extra one faster); `slowBy` times faster when you're slower than `speed`. It empties at
 * `decay` a second once you're clear. Full after `time` s.
 */
export const BUST = { close: 3.6, need: 2, speed: 8, slowBy: 2, time: 2, decay: 1 };

/** The garage: unlock levels and prices (cash). Weapon `upgrades[i]` is the price of level i + 2. */
export const GARAGE = {
  slots: 2,
  weapons: {
    oil: { unlock: 2, price: 150, upgrades: [120, 220, 360, 520] },
    gun: { unlock: 3, price: 300, upgrades: [200, 340, 500, 720] },
    mines: { unlock: 4, price: 420, upgrades: [260, 420, 600, 850] },
    emp: { unlock: 6, price: 650, upgrades: [380, 560, 800, 1100] },
  },
  car: {
    health: { per: 15, prices: [80, 150, 240, 360, 520] },
    armour: { per: 0.07, prices: [100, 180, 280, 420, 600] },
    engine: { per: 0.04, prices: [90, 170, 270, 400, 580] },
    grip: { per: 0.08, prices: [70, 130, 210, 320, 460] },
    turbo: { per: 0.03, prices: [90, 160, 250, 370, 520] },
  },
};
