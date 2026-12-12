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
/** Drift: `turn` x CAR.turn = 1.8 rad/s, a full loop in ~3.5 s (~20 m circle at ~19 m/s). */
/**
 * Handbrake (experiment, Keval 10 Dec 2026): hold both sides of the screen (or S / down) and the car slows towards
 * `speed` x its top speed, never to a stop (the chase must keep moving). It slows at the engine's braking rate.
 */
export const HANDBRAKE = { speed: 0.5 };
export const DRIFT = { turn: 0.72, turnIn: 6, turnOut: 9, grip: 2.8, recover: 9, slideDrag: 0.2 };
/**
 * Drifting costs speed: at a full slide (`fullAt` rad, ~17°) top speed drops by `DRIFT.slideDrag` (20%), less in a
 * light slide. It refills turbo `turbo` a second faster while you slide (`speed` = extra top speed, off).
 */
export const DRIFT_REWARD = { speed: 0, turbo: 0.25, fullAt: 0.3 };

/**
 * Chase mode (Settings → Experiments → Game mode; modelled on how Super Retro Chase plays, not its look):
 * - checkpoints: a circle of `radius` m appears `near`-`far` m away; stay inside to fill its bar (`fillTime` s), the bar
 *   drains at `drain`/s when you leave; a full bar pays `cash` (+`cashGrow` for each one before) and adds heat;
 * - nobody is after you until you first drive into a checkpoint or ram a police car (`startHeat` then); from there
 *   the heat rises by itself (`heatPerSecond`), so the chase only ever gets harder;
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
  checkpointHeat: 10,
  /** Checkpoint kinds after the first (always `park`): weights, never the same kind twice running. */
  kinds: { park: 3, drift: 2, smash: 2, grab: 2 },
  /** Drift zone: bigger, fills in `driftFill` s of sliding at least `driftSlip` rad inside it. */
  driftRadius: 22, driftFill: 2.2, driftSlip: 0.25,
  /**
   * Smash (Keval, 8 Dec 2026): one big pile of `pileBox` m crates (`pileRadius` m round) in the middle of a `smashRadius` circle.
   * Ram it: a hit closing at `pileFull` m/s or more collapses it in one go; slower hits knock part of it
   * off (closing / `pileFull`, at least `pileMin`, so 2-3 weak hits do it). Hits under `pileFrom` m/s don't count,
   * and one hit can't count twice within `pileCool` s. Until it collapses it's solid: you bounce off (no damage).
   */
  smashRadius: 14, pileBox: 2.1, pileRadius: 3.6, pileFull: 17, pileMin: 0.34, pileFrom: 3, pileCool: 0.4,
  /** Grab: a cash bag to touch (`grabHit` m) within the time a straight drive takes x `grabTime` + `grabSpare` s. */
  grabHit: 3.2, grabTime: 1.5, grabSpare: 4, grabBonus: 1.5,
  /** No rocks or trees within this many metres outside a checkpoint's circle (Keval, 8 Dec 2026: areas must be clear). */
  clearMargin: 4,
  /** Heat for each star in chase mode. With a checkpoint every ~30 s (and 0.3 heat/s): 2 stars at ~50 s, 3 at ~2 min,
   *  4 at ~3.3 min, 5 at ~4.8 min (Keval, 7 Dec: 3 stars after 2 checkpoints was too fast; slower again 8 Dec). */
  stars: [10, 40, 80, 130, 190],
  /** Police chasing at once and seconds between new ones, by stars (0-5): few at first, a crowd at 5. */
  maxPolice: [0, 2, 3, 4, 6, 8],
  spawnEvery: [99, 5, 4, 3, 2.5, 2],
  startHeat: 10,
  heatPerSecond: 0.3,
  /** Police top speed and turning, as shares of yours (with drift steering on): faster, but wider turns. */
  policeSpeed: 1.12,
  policeTurn: 0.8,
  policeGrip: 2.2,
  policeLead: 0.3,
  damageFrom: 5,
  damagePerSpeed: 0.65,
  damageMin: 3,
  damageMax: 18,
  /**
   * Longer runs (8 Dec 2026): the share of that damage you take from rocks and trees, and from police rams by stars
   * (0-5): rams sting at 1-2 stars and hurt fully at 5, so a run builds from calm to chaos instead of ending early.
   */
  rockDamage: 0.5,
  ramDamage: [0, 0.3, 0.4, 0.55, 0.75, 1],
};

/**
 * In-run power-ups (chase; Keval, 8 Dec 2026). Once you're wanted, one appears every ~`every` s (up to `maxOut` at
 * once) `near`-`far` m ahead (within `spread` rad of where you're heading), on open ground; drive within `pickup` m
 * to take it. Gone when more than `despawn` m away. Kinds by `weights`: repair x`hurtRepair` when health is under
 * `hurtBelow` (never at full health); star drop only from `starFrom` stars.
 * - repair: `repair` of max health back;
 * - boost: a full turbo meter and `boostTime` s of turbo without holding the button or draining it;
 * - shield: no damage for `shieldTime` s;
 * - star: one star less (heat back to that star's start); chasers over the new limit further than `giveUpBeyond` m go.
 */
export const POWERUPS = {
  maxOut: 2, every: 10, near: 60, far: 110, spread: 1.1, clear: 3, pickup: 3.2, reach: 1.5, despawn: 160,
  weights: { repair: 3, boost: 3, shield: 2, star: 1 },
  hurtBelow: 0.5, hurtRepair: 3, starFrom: 2,
  repair: 0.35, boostTime: 3, shieldTime: 5, giveUpBeyond: 40,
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
  /** Seconds the car is slowed after running over spikes, and the speed share it keeps. */
  spikeSlow: 1.6,
  spikeSpeed: 0.55,
  /** Your own mine going off under you. */
  ownMine: 22,
  /** Seconds spinning out on your own oil. */
  ownOilSpin: 0.9,
};

export type PoliceKind = 'patrol' | 'interceptor' | 'van';

export const POLICE: Record<PoliceKind, { speed: number; accel: number; turn: number; grip: number; hp: number; lead: number; avoid: number; radius: number }> = {
  /** Chases where you are; a little slower than you, so you can pull away on a straight. */
  patrol: { speed: 22, accel: 16, turn: 2.1, grip: 4, hp: 30, lead: 0.25, avoid: 0.55, radius: 1.1 },
  /** Faster; aims where you're going, to cut in front. */
  interceptor: { speed: 27, accel: 20, turn: 2.4, grip: 4.5, hp: 40, lead: 0.8, avoid: 0.7, radius: 1.1 },
  /** Armoured van (chase, 4 stars): slower, very heavy, shoves you around and hurts more. */
  van: { speed: 20, accel: 12, turn: 1.8, grip: 4, hp: 120, lead: 0.3, avoid: 0.5, radius: 1.3 },
};

/** Chase mode, per kind: speed (x the police chase speed), weight (x the police mass) and damage (x a hit's damage). */
export const KIND_CHASE: Record<PoliceKind, { speed: number; mass: number; damage: number }> = {
  patrol: { speed: 1, mass: 1, damage: 1 },
  interceptor: { speed: 1.07, mass: 1, damage: 1 },
  van: { speed: 0.9, mass: 2.4, damage: 1.4 },
};

/**
 * Chase mode: what each wanted level adds, so a run goes calm → busy → chaos (Keval, 7 Dec 2026). 1-2 stars: patrol
 * cars. 3: interceptors and spike strips. 4: armoured vans and roadblocks. 5: a helicopter.
 */
export const ESCALATION = { interceptorsFrom: 3, spikesFrom: 3, vansFrom: 4, roadblocksFrom: 4, heliFrom: 5, vanShare: 0.25, maxVans: 2 };

/**
 * The helicopter (5 stars): hovers near you and every `every` s marks a ring where you'll be in `warn` s, then drops a
 * bomb there (`radius` m, `damage`). Never an unmarked hit.
 */
export const HELI = { height: 9, ahead: 12, side: 11, speed: 34, every: 4.2, firstAfter: 3, warn: 1.7, lead: 0.9, radius: 6, damage: 14, push: 10 };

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

/**
 * Level rewards (11 Dec 2026, Keval: whole game in 7-8 hours at a smooth pace): every level above 1 adds `bonusPerLevel`
 * of a run's cash on top when it's banked (better players earn more, so rising prices stay in reach), and each level-up
 * pays `cash` + `cashPerLevel` x the new level, so levels keep paying after the last world.
 */
export const LEVEL_REWARD = { bonusPerLevel: 0.05, cash: 100, cashPerLevel: 25 };

/**
 * Player XP, kept across runs (Keval, 8 Dec 2026: every run fills the level bar). Per checkpoint (+ per star you have
 * at the time), per heist robbery, per takedown, per 10 s survived, and per new star reached in the run. XP for level
 * 2, and how much more each next level needs.
 */
export const XP = { checkpoint: 10, checkpointPerStar: 2, rob: 10, takedown: 4, per10s: 2, perStar: 5, first: 60, more: 75 };

/**
 * Police skill by player level (chase; Keval, 8 Dec 2026): learners face clumsy police, high levels a real fight.
 * Skill goes 0 → 1 from level 1 to `fullAt`; each value goes from its first number (level 1) to its second (full
 * skill, the police as tuned before 8 Dec). Stars still bring more police at any level; this is only how good they are.
 * - speed: x their top speed; turn: x their turn rate; aim: x how far ahead they aim to cut you off;
 * - damage: x the damage their rams do to you.
 */
export const POLICE_SKILL = {
  fullAt: 12,
  speed: [0.9, 1],
  turn: [0.82, 1],
  aim: [0.35, 1],
  damage: [0.6, 1],
  /** Names shown in the garage, by skill: under 0.25, 0.5, 0.75, then the last. */
  names: ['Rookie', 'Trained', 'Veteran', 'Elite'],
} as const;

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
 * Heist mode: chasers within `ramRange` stop leading and drive straight at you, `ramBoost` faster.
 */
export const PHYSICS = { ramRange: 15, ramBoost: 1.22 };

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
    health: { per: 15, prices: [120, 260, 460, 760, 1150] },
    armour: { per: 0.07, prices: [150, 300, 540, 880, 1300] },
    engine: { per: 0.04, prices: [140, 290, 520, 840, 1280] },
    grip: { per: 0.08, prices: [100, 220, 400, 660, 1000] },
    turbo: { per: 0.03, prices: [120, 260, 460, 760, 1150] },
  },
};

/**
 * Crash physics (src/sim/collide.ts). `bounce` = how springy car hits are (0 dead, 1 rubber); `wallBounce` for rocks
 * and trees. A hit off a car's middle spins it (`spinGain` x the real torque, up to `maxSpin` rad/s); a speed change
 * over `loseControlAt` m/s takes control away for `spinBase` + `spinPerSpeed` s per m/s (up to `spinMax`). Over
 * `liftFrom` m/s the car is thrown up (`liftPerSpeed`, up to `liftMax` m/s up). Out of control, the tyres scrub
 * `sideFriction` m/s² sideways and `rollFriction` along the car.
 */
export const CRASH_PHYSICS = {
  bounce: 0.45, wallBounce: 0.3, playerMass: 1, policeMass: 1.3, massPerStar: 0.08,
  maxSpin: 7, spinGain: 1, spinFrom: 1.5, spinDamp: 1.4, loseControlAt: 9, spinBase: 0.3, spinPerSpeed: 0.03, spinMax: 1.3,
  liftFrom: 12, liftPerSpeed: 0.4, liftMax: 9, gravity: 24, landKeep: 0.85,
  rollFriction: 7, sideFriction: 22,
  /** A hit harder than this (closing m/s) shakes the camera and shows sparks. */
  bigHit: 10,
};

/**
 * Chase-mode police brains. Each car has a job by its id: `ram` (straight at you), `cut` (to where you'll be) or a
 * flank (`flankSide` m to one side of your path until within `cutIn` m, then in). They look `avoidTime` s ahead and
 * steer round each other when they'd pass closer than `avoidGap` m. Facing away from you by more than `brakeAngle`
 * rad, they slow to `brakeShare` to turn. After hitting you they back off for `backoff` s.
 */
export const POLICE_AI = {
  interceptMax: 1.4, ramLead: 0.3, flankSide: 8, cutIn: 13,
  avoidRange: 16, avoidTime: 1.1, avoidGap: 3.6, avoidTurn: 1.5,
  brakeAngle: 1.6, brakeShare: 0.55, backoff: 0.7,
  /** Obstacles: they look `lookBase` m + `lookTime` s of speed ahead and pick the nearest clear way, keeping `margin` m
   *  off rocks and trees; a rock closer than `brakeTime` s of speed whichever way: they brake (`brake` m/s², not below `crawl`). */
  lookBase: 5, lookTime: 0.8, margin: 0.8, brakeTime: 0.7, crawl: 5, brake: 22,
  /** While dodging a rock: they grip (`dodgeGrip`; police drift at CHASE.policeGrip), steer `dodgeTurn` x harder and
   *  ease to `dodgeShare` of their speed. */
  dodgeTurn: 1.5,
  dodgeGrip: 7, dodgeShare: 0.8,
  /** A police wreck counts as yours (cash, combo, heat) only within `blameTime` s of you or your weapons touching it,
   *  or of it touching a car you'd just hit; police that crash on their own give you nothing. */
  blameTime: 3,
};

/**
 * Cars to buy in the garage (Keval, 7 Dec 2026: a reason to keep playing). Multipliers on the base car (`CAR`): top
 * speed, acceleration, turning, health, weight (heavier = shoved less, shoves police more). Upgrades apply on top.
 * Listed in price order (the garage shows them in this order). Cabbie, Mule, Hauler and Comet added 10 Dec 2026.
 * `tune`: each car has its own upgrades (10 Dec 2026); their price is GARAGE.car's times this.
 */
export type CarId = 'getaway' | 'cabbie' | 'zippy' | 'mule' | 'brute' | 'hauler' | 'bolt' | 'rhino' | 'comet';
export const CARS: Record<CarId, { name: string; about: string; /** Player level that unlocks it; then it's bought (11 Dec 2026). */ level: number; price: number; tune: number; speed: number; accel: number; turn: number; hp: number; mass: number; look: { body: number; cabin: number; stripe?: number; length?: number; width?: number } }> = {
  getaway: { name: 'Getaway', about: 'All-rounder', level: 1, price: 0, tune: 0.35, speed: 1, accel: 1, turn: 1, hp: 1, mass: 1, look: { body: 0xff8a1f, cabin: 0xffa54d, stripe: 0x2a2a2a } },
  cabbie: { name: 'Cabbie', about: 'Taxi: a touch quicker than the Getaway, same feel', level: 2, price: 650, tune: 0.4, speed: 1.02, accel: 1.06, turn: 1.0, hp: 0.95, mass: 1.0, look: { body: 0xf5c518, cabin: 0xffe27a, length: 3.9, width: 1.95 } },
  zippy: { name: 'Zippy', about: 'Quick off the line, turns tight, fragile', level: 4, price: 1450, tune: 0.45, speed: 0.98, accel: 1.3, turn: 1.15, hp: 0.8, mass: 0.85, look: { body: 0x8ee03a, cabin: 0xb6f07a, length: 3.2, width: 1.8 } },
  mule: { name: 'Mule', about: 'Pickup: tough and heavy, slower to turn', level: 7, price: 2550, tune: 0.5, speed: 0.98, accel: 0.92, turn: 0.92, hp: 1.4, mass: 1.6, look: { body: 0x2f8fd8, cabin: 0x5aa8e6, length: 4.2, width: 2.05 } },
  brute: { name: 'Brute', about: 'Muscle car: fast and heavy, wide turns', level: 11, price: 4000, tune: 0.55, speed: 1.08, accel: 0.95, turn: 0.9, hp: 1.2, mass: 1.35, look: { body: 0xd8262b, cabin: 0xe85050, stripe: 0xf4f4f4, length: 4.0, width: 2.05 } },
  hauler: { name: 'Hauler', about: 'Delivery truck: slow, very tough, shoves police aside', level: 15, price: 5600, tune: 0.6, speed: 0.9, accel: 0.78, turn: 0.8, hp: 1.6, mass: 2.0, look: { body: 0xe0e0dc, cabin: 0xf4f4f0, length: 4.6, width: 2.2 } },
  bolt: { name: 'Bolt', about: 'Supercar: the fastest, light', level: 19, price: 8000, tune: 0.65, speed: 1.16, accel: 1.15, turn: 1.05, hp: 0.85, mass: 0.95, look: { body: 0x8a4dff, cabin: 0x1d1f2a, stripe: 0x3fe0ff, length: 3.9, width: 2.0 } },
  rhino: { name: 'Rhino', about: 'Armoured truck: slow, huge health, rams police aside', level: 25, price: 11200, tune: 0.7, speed: 0.92, accel: 0.8, turn: 0.82, hp: 1.9, mass: 2.3, look: { body: 0x5b6b3a, cabin: 0x46542c, stripe: 0x2a2a2a, length: 4.4, width: 2.25 } },
  comet: { name: 'Comet', about: 'Racer: the fastest and sharpest, but fragile', level: 30, price: 15200, tune: 0.8, speed: 1.22, accel: 1.25, turn: 1.12, hp: 0.75, mass: 0.85, look: { body: 0xe8322e, cabin: 0x1d1f2a, stripe: 0xf4f4f4, length: 3.7, width: 1.95 } },
};
export const CAR_IDS = Object.keys(CARS) as CarId[];

/**
 * Missions (garage): three at a time; done ones pay cash and are replaced by a new kind. `goals` by tier (every three
 * missions done the next ones get harder); `perRun`: must happen in one run, else it adds up across runs.
 */
export const MISSIONS = {
  takedowns: { goals: [5, 15, 30, 60], reward: 90, perRun: false },
  checkpoints: { goals: [5, 12, 25, 50], reward: 90, perRun: false },
  drift: { goals: [2, 5, 10, 20], reward: 105, perRun: false },
  smash: { goals: [2, 5, 10, 20], reward: 105, perRun: false },
  grab: { goals: [2, 4, 8, 15], reward: 120, perRun: false },
  stars: { goals: [3, 4, 5, 5], reward: 135, perRun: true },
  survive: { goals: [60, 90, 120, 180], reward: 120, perRun: true },
  combo: { goals: [2, 3, 4, 5], reward: 120, perRun: true },
  cash: { goals: [100, 200, 350, 500], reward: 120, perRun: true },
};

/**
 * Lakes (Experiment, Keval 8 Dec 2026): flat land with lakes where a large-scale noise is high. Driving in drowns
 * you; police that go in drown too. Nothing (checkpoints, power-ups, police, rocks) is ever placed in water.
 */
export const LAKES = {
  /** How common (noise above this is lake), how big the noise blobs are (m), how deep the bed looks at the middle. */
  above: 0.74, size: 80, depth: 3,
  /** The noise level at the shoreline (lake from `above` to `above + rise`, deepest beyond). */
  rise: 0.16,
  /** Water surface below the land (m): a lake is where the bed is below it. */
  water: -0.4,
  /** No lakes round the start: none within `flatStart`, fading in by `flatStart` + `flatFade` (m). */
  flatStart: 60, flatFade: 40,
  /** Seconds from driving in to drowned (the car slows and sinks meanwhile), and how fast speed bleeds off (per s). */
  drownTime: 0.9, drag: 3,
  /** Places (checkpoints, power-ups, spawns) keep this far (m) from the water, beyond their own radius. */
  shoreMargin: 3,
  /** Checkpoints: tries to find a dry spot. */
  dryTries: 20,
};

/**
 * Worlds (Keval 8 Dec 2026): picked in the garage, unlocked by player level. Each has its own look (src/world/worlds.ts)
 * and a little feel of its own: `grip` multiplies your tyres (snow slides), and how many rocks and trees a chunk gets
 * (`null` keeps WORLD's).
 */
/**
 * Pebbles (Experiment, Keval 9 Dec 2026; retuned 10 Dec; src/sim/pebbles.ts): small stones that nudge the car but
 * never hurt. `perChunk` per 60 m chunk; `size` is the model scale (the drawn stone is about 1.6 m x size wide, so 0.5-0.8 m; hit
 * radius `radius` x size matches it); felt within `reach` m of the car's middle (about half its width); only above
 * `from` m/s. At full speed a bump loses `slow` of your speed and turns the car (nose and travel together) up to
 * `kick` rad, a slight change of direction; then nothing for `cool` s. Keval 10 Dec: they were too big, too many, and
 * did almost nothing.
 */
export const PEBBLES = { perChunk: [4, 7] as [number, number], size: [0.3, 0.5] as [number, number], radius: 0.8, reach: 0.95, from: 5, slow: 0.03, kick: 0.07, cool: 0.25 };

/**
 * Jump ramps (worlds with `ramps`): a wedge `length` x `width` m, its lip `height` m up. Driving up it (along its
 * direction, faster than `from` m/s) throws the car up at `perSpeed` x speed m/s (at most `max`), so a fast hit
 * flies ~15 m and turbo ~25 m. Police take them too. Placed per chunk on their own seed, clear of rocks and water.
 */
export const RAMPS = { length: 6, width: 4.4, height: 1.1, from: 8, perSpeed: 0.32, max: 10 };
/**
 * Air bonus (Keval 10 Dec 2026): every flight of your car (a ramp jump or thrown by a crash) of at least `min` s pays
 * `perSec` cash per second in the air, at most `max` per flight, when it lands.
 */
export const AIR = { min: 0.6, perSec: 6, max: 12 };

export type WorldId = 'grass' | 'autumn' | 'desert' | 'snow' | 'moon' | 'ice' | 'volcano' | 'beach' | 'junkyard';
/** The worlds in the garage, in order. Experiment worlds join only when switched on (`openExperimentWorlds`). */
export const WORLD_ORDER: WorldId[] = ['grass', 'autumn', 'beach', 'desert', 'junkyard', 'snow', 'ice', 'moon', 'volcano'];
/**
 * Worlds still on trial (Settings → Experiments → Trial worlds, `?exp`). None now: the Moon passed its trial on 10 Dec
 * 2026, Frozen Lake, Volcano, Beach and Junkyard the same day (Keval: "all worlds are final").
 */
export const EXPERIMENT_WORLDS: WorldId[] = [];
/**
 * Each world's feel. `gravity` and `lift` scale CRASH_PHYSICS for everything (you and police): lower gravity floats
 * cars thrown up by a crash for longer, more lift throws them up from smaller hits. `water: false` = no lakes there;
 * `lava`: its lakes are lava (same rule as water: drive in and you're out; only the look and the words change).
 * `lakes`: how common water is there (LAKES.above; lower = more water). `ramps`: jump ramps per chunk (RAMPS).
 */
export const WORLDS: Record<WorldId, { name: string; level: number; /** Cash to buy it once its level is reached (Keval 10 Dec 2026: reach it, then buy it). */ price: number; grip: number; rocks: [number, number] | null; trees: [number, number] | null; gravity: number; lift: number; water: boolean; lava?: boolean; /** Sideways tyre grip only (1 = normal): below 1 the car keeps sliding but still turns. */ slide?: number; lakes?: number; ramps?: [number, number]; about: string }> = {
  grass: { name: 'Green Hills', level: 1, price: 0, grip: 1, rocks: null, trees: null, gravity: 1, lift: 1, water: true, about: 'Grass, trees and lakes.' },
  autumn: { name: 'Autumn Woods', level: 3, price: 400, grip: 1, rocks: [1, 3], trees: [6, 10], gravity: 1, lift: 1, water: true, about: 'Orange woods, more trees to weave through.' },
  desert: { name: 'Red Desert', level: 6, price: 1300, grip: 0.92, rocks: [5, 8], trees: [2, 4], gravity: 1, lift: 1, water: true, about: 'Sand, cacti and big red rocks.' },
  snow: { name: 'Snow Peaks', level: 10, price: 2400, grip: 0.75, rocks: [2, 5], trees: [4, 8], gravity: 1, lift: 1, water: true, about: 'Snow and pines. Slippery: drifts go wide.' },
  // Keval kept it after the trial (10 Dec 2026).
  moon: { name: 'The Moon', level: 14, price: 3850, grip: 0.85, rocks: [5, 8], trees: [0, 0], gravity: 0.3, lift: 1.5, water: false, about: 'Low gravity: a hard hit sends cars floating. Dusty, a bit slidey.' },
  // Kept after their trial (10 Dec 2026), slotted between the first worlds: a new world every two levels.
  ice: { name: 'Frozen Lake', level: 12, price: 3050, grip: 0.9, slide: 0.45, rocks: [2, 4], trees: [2, 4], gravity: 1, lift: 1, water: false, about: 'A lake frozen solid: all ice. The car slides on long after you turn.' },
  beach: { name: 'Sunny Beach', level: 4, price: 800, grip: 0.9, rocks: [2, 4], trees: [4, 7], gravity: 1, lift: 1, water: true, lakes: 0.6, about: 'Sand, palms and the sea all round. Watch the water.' },
  junkyard: { name: 'Junkyard', level: 8, price: 1750, grip: 1, rocks: [4, 7], trees: [2, 4], gravity: 1, lift: 1, water: false, ramps: [1, 2], about: 'Scrap piles and jump ramps. Hit a ramp fast and fly.' },
  volcano: { name: 'Volcano', level: 16, price: 4800, grip: 0.95, rocks: [5, 8], trees: [3, 6], gravity: 1, lift: 1, water: true, lava: true, about: 'Black rock and lava pools. Drive into lava and you burn.' },
};

/** Adds (or removes) the experiment worlds to the garage list. */
export function openExperimentWorlds(on: boolean): void {
  for (const id of EXPERIMENT_WORLDS) {
    const at = WORLD_ORDER.indexOf(id);
    if (on && at < 0) WORLD_ORDER.push(id);
    if (!on && at >= 0) WORLD_ORDER.splice(at, 1);
  }
}

/**
 * First-run controls tutorial (Keval, 12 Dec 2026; src/sim/tutorial.ts). The very first run starts on an empty field;
 * the game slows down and shows a thumb for each control in turn (right, left, turbo); pressing it plays on at full
 * speed. Then the checkpoints and the rocks and trees start as in any run.
 */
export const TUTORIAL = {
  /** Seconds of plain driving before the first hint. */
  lead: 1.4,
  /** Seconds at full speed after each control is pressed, before the next hint. */
  gap: 2,
  /** How slow the world runs while a hint waits for its press (1 = normal speed). */
  slowmo: 0.12,
  /** How fast the slow-down eases in, and back out after the press (speed change per second). */
  easeIn: 3,
  easeOut: 6,
  /** Seconds the last press is held before the run starts for real (lets the turbo kick in). */
  outro: 1.2,
  /** When it ends, chunks farther than this from the car (m, nearest edge) are made again with rocks and trees in. */
  refill: 75,
};
