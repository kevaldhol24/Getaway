import { mulberry32 } from '../util/rng';
import { CAR, CARS, GARAGE, POLICE_SKILL, type CarId, type PoliceKind, type WorldId } from './Tuning';

/**
 * A run's whole state as plain data. The sim (`step.ts`) changes it; views only read it. Plane coordinates: x to
 * the right of the screen, z towards the bottom (north-up: -z is "up"). Angles from +x towards +z, so a heading that
 * gets smaller turns the car anticlockwise on screen.
 */

export type WeaponId = 'gun' | 'oil' | 'mines' | 'emp';
export type CarUpgradeId = 'health' | 'armour' | 'engine' | 'grip' | 'turbo';

/** Experiment switches for a run (Settings → Experiments). */
/** How a run ended: wrecked by damage, boxed in by police, or drowned in a lake. */
export type BustCause = 'damage' | 'cornered' | 'drowned';

export interface RunOptions {
  /** 'chase': checkpoints and an endless pursuit (the Super Retro Chase style core). 'heist': guarded gold and heat. */
  mode: 'chase' | 'heist';
  obstacles: boolean;
  drift: boolean;
  /** Lakes (experiment): water on the map; driving in drowns you. */
  lakes: boolean;
  /** Which world the run is in (picked in the garage). */
  world: WorldId;
  /** Pebbles (experiment): small stones that bump the car (src/sim/pebbles.ts). */
  pebbles?: boolean;
  /** Handbrake (experiment): holding both sides slows the car (`Run.brake`). */
  handbrake?: boolean;
  /** First-run controls tutorial (src/sim/tutorial.ts): an empty field and a thumb hint per control first. */
  tutorial?: boolean;
}

/** Tutorial steps: drive a moment, then a hint for each control (each waits for its press), then play on. */
export type TutorialStage = 'lead' | 'right' | 'gapRight' | 'left' | 'gapLeft' | 'turbo' | 'outro';
export interface Tutorial {
  stage: TutorialStage;
  /** Seconds in this stage. */
  t: number;
  /** How fast the world runs now (1 normal, `TUTORIAL.slowmo` while a hint waits). */
  scale: number;
  /** The hint's control has been seen let go, so a press now is a fresh one (a thumb already resting on it doesn't count). */
  armed: boolean;
}

export const DEFAULT_OPTIONS: RunOptions = { mode: 'chase', obstacles: true, drift: true, lakes: false, world: 'grass' };

/**
 * A checkpoint (chase mode). `fill` 0..1; done at 1. Kinds: `park` (stay inside), `drift` (fills only while you drift
 * inside), `smash` (ram the crate pile in the middle until it collapses: `crates` are its boxes, for the view), `grab`
 * (touch the cash bag before `timeLeft` runs out).
 */
export type CheckpointKind = 'park' | 'drift' | 'smash' | 'grab';
export interface Checkpoint {
  kind: CheckpointKind;
  x: number;
  z: number;
  r: number;
  fill: number;
  /** Smash: the boxes of the pile (`y` = height of its bottom, `rot` = turn); `hit` = knocked off. */
  crates: { x: number; z: number; y: number; rot: number; hit: boolean }[];
  /** Smash: seconds before the pile can count another hit. */
  cool: number;
  timeLeft: number;
}

/** What the garage puts on the car for a run. */
export interface Loadout {
  /** Which car (CARS in Tuning.ts). */
  carId: CarId;
  /** Equipped weapons and their level (1..5). */
  weapons: Partial<Record<WeaponId, number>>;
  /** Car upgrade levels (0..5). */
  car: Record<CarUpgradeId, number>;
  /** Player level (sets the police skill: POLICE_SKILL). 1 when missing. */
  level?: number;
}

export const EMPTY_LOADOUT: Loadout = { carId: 'getaway', weapons: {}, car: { health: 0, armour: 0, engine: 0, grip: 0, turbo: 0 }, level: 1 };

export interface Car {
  x: number;
  z: number;
  /** Where the car points. */
  heading: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  invuln: number;
  /** Seconds left of the spike slow-down. */
  slowed: number;
  /** Seconds left spinning out (own oil), and the spin rate. */
  spin: number;
  spinRate: number;
  /** How fast the car is turning right now (rad/s): eases towards the steering, for smooth drifts. */
  yaw: number;
  /** Height and vertical speed: a hard hit throws the car up. */
  y: number;
  vy: number;
}

/** What a police car is doing: patrolling (not after you), guarding loot, chasing you, or parked in a roadblock. */
export type Role = 'patrol' | 'guard' | 'chase' | 'block';

/** A pebble: a small stone you can drive over (it jolts the car). `kind` picks the world's model. */
export interface Pebble { x: number; z: number; r: number; s: number; rot: number; kind: number }
/** A jump ramp: middle, and the way it faces (you drive up it heading `dir`). */
export interface Ramp { x: number; z: number; dir: number }

export interface Police {
  id: number;
  kind: PoliceKind;
  role: Role;
  x: number;
  z: number;
  heading: number;
  vx: number;
  vz: number;
  hp: number;
  /** Seconds left spinning out of control, and how fast it's turning while it does. */
  spin: number;
  spinRate: number;
  /** Seconds left stunned (EMP): coasts to a stop. */
  stun: number;
  /** > 0: a wreck, counting down until it's cleared. */
  wreck: number;
  /** Loot site it guards (role 'guard'), and its patrol turn (role 'patrol'). */
  site: number;
  wander: number;
  /** Seconds left in which a wreck of this car counts as your takedown. */
  blame: number;
  /** Height and vertical speed (thrown by a hit), and seconds left backing off after hitting you. */
  y: number;
  vy: number;
  backoff: number;
}

export interface Obstacle {
  x: number;
  z: number;
  r: number;
  kind: 'rock' | 'tree';
  /** Size multiplier for the view. */
  s: number;
  /** Turn for the view. */
  rot: number;
}

export interface LootSite { id: number; x: number; z: number; heading: number }
export interface Bullet { x: number; z: number; vx: number; vz: number; life: number; damage: number }
export interface Slick { x: number; z: number; r: number; life: number; age: number }
export interface Mine { x: number; z: number; arm: number }
export interface Spike { x: number; z: number; angle: number; half: number; used: boolean }

/** In-run power-ups (chase): repair, boost, shield, star drop. */
export type PowerKind = 'repair' | 'boost' | 'shield' | 'star';
export interface PowerUp { id: number; kind: PowerKind; x: number; z: number; taken: boolean }

export type HitSource = 'obstacle' | 'ram' | 'roadblock' | 'spikes' | 'mine' | 'heli';


export type SimEvent =
  | { type: 'hit'; x: number; z: number; amount: number; source: HitSource }
  | { type: 'crash'; x: number; z: number }
  | { type: 'takedown'; x: number; z: number; combo: number; cash: number }
  /** A police car wrecked on its own (no cash, combo or heat). */
  | { type: 'wreck'; x: number; z: number }
  | { type: 'splash'; x: number; z: number }
  | { type: 'rob'; x: number; z: number; cash: number }
  | { type: 'shot'; x: number; z: number }
  | { type: 'blast'; x: number; z: number; r: number }
  /** Chase, 5 stars: the helicopter has arrived. */
  | { type: 'heli' }
  | { type: 'emp'; x: number; z: number; r: number }
  | { type: 'spikes'; x: number; z: number }
  | { type: 'oil'; x: number; z: number }
  | { type: 'star'; stars: number; up: boolean }
  | { type: 'checkpoint'; x: number; z: number; cash: number }
  /** A new checkpoint is out (its kind, for the toast); a grab bag got away. */
  | { type: 'cpNew'; kind: CheckpointKind }
  | { type: 'cpMissed' }
  | { type: 'crate'; x: number; z: number }
  | { type: 'busted'; by: BustCause }
  /** A power-up taken; a hit the shield stopped. */
  | { type: 'power'; kind: PowerKind; x: number; z: number }
  | { type: 'blocked'; x: number; z: number }
  /** Your car went over a pebble (`k` how hard, 0..1). */
  | { type: 'bump'; x: number; z: number; k: number }
  /** Your car went off a jump ramp. */
  | { type: 'jump'; x: number; z: number }
  /** Your car landed after a flight that paid the air bonus. */
  | { type: 'air'; secs: number; cash: number };

export interface Run {
  seed: number;
  rng: () => number;
  time: number;
  mode: 'playing' | 'busted';
  /** How the run ended. */
  bustedBy: BustCause | null;
  /** Lakes: how far your car has sunk (0 dry, 1 drowned). */
  sink: number;
  /** Bust meter: seconds spent cornered (busted at `BUST.time`). */
  bust: number;
  loadout: Loadout;
  options: RunOptions;
  /** The first-run tutorial while it runs; null once done (or when the run has none). */
  tutorial: Tutorial | null;
  /** Police skill 0..1 from the player's level (POLICE_SKILL). */
  skill: number;
  car: Car;
  /** Steering this step: -1 left (anticlockwise), 0 straight, 1 right. */
  steer: number;
  /** Turbo held this step, and the turbo meter (0..1). */
  boost: boolean;
  /** Handbrake held (both sides / S): only used when `options.handbrake`. */
  brake: boolean;
  turbo: number;
  /** Chase mode: the current checkpoint and how many have been collected. */
  checkpoint: Checkpoint | null;
  checkpoints: number;
  /** Chase mode: power-ups lying out, seconds to the next, and seconds left of a shield and of free turbo. */
  powerups: PowerUp[];
  powerTimer: number;
  shield: number;
  freeTurbo: number;
  police: Police[];
  nextId: number;
  spawnTimer: number;
  heat: number;
  stars: number;
  /** Seconds since a chaser was near (for cooling down). */
  calm: number;
  ramTimer: number;
  /** Chase mode: becomes true the first time you drive into a checkpoint or ram the police; until then no heat. */
  alerted: boolean;
  /** Kind of the last checkpoint done (so the next one is different). */
  lastKind: CheckpointKind | null;
  /** Checkpoints done this run, by kind (for missions). */
  kindsDone: Record<CheckpointKind, number>;
  obstacles: Map<string, Obstacle[]>;
  /** Pebbles by chunk (same keys as `obstacles`), the checkpoint they were last cleared for, and the bump cooldown. */
  pebbles: Map<string, Pebble[]>;
  pebbleCheck: Checkpoint | null;
  ramps: Map<string, Ramp[]>;
  rampCheck: Checkpoint | null;
  /** Seconds your car has been in the air this flight (air bonus). */
  airTime: number;
  /** This flight came from hitting a rock or tree: no air bonus (crashing into scenery mustn't pay). */
  airVoid: boolean;
  bumpCool: number;
  /** Goes up whenever chunks are added or dropped (the view rebuilds its obstacles then). */
  chunkVersion: number;
  loot: LootSite[];
  lootTimer: number;
  bullets: Bullet[];
  /** Chase, 5 stars: the helicopter (null when there's none), and its marked drops (`t` s to impact of `max`). */
  heli: { x: number; z: number; heading: number; timer: number } | null;
  drops: { x: number; z: number; r: number; t: number; max: number }[];
  slicks: Slick[];
  mines: Mine[];
  spikes: Spike[];
  spikeTimer: number;
  roadblockTimer: number;
  cooldowns: Partial<Record<WeaponId, number>>;
  cash: number;
  xp: number;
  takedowns: number;
  robberies: number;
  combo: number;
  comboTimer: number;
  bestCombo: number;
  maxStars: number;
  events: SimEvent[];
}

export function newRun(seed: number, loadout: Loadout = EMPTY_LOADOUT, options: RunOptions = DEFAULT_OPTIONS): Run {
  const maxHp = Math.round(CAR.maxHp * CARS[loadout.carId].hp) + loadout.car.health * GARAGE.car.health.per;
  const car: Car = {
    x: 0, z: 0, heading: -Math.PI / 2, vx: 0, vz: 0, hp: maxHp, maxHp, invuln: 0, slowed: 0, spin: 0,
    spinRate: 0,
    yaw: 0,
    y: 0,
    vy: 0,
  };
  return {
    seed,
    rng: mulberry32(seed ^ 0x9e3779b9),
    time: 0,
    mode: 'playing',
    bustedBy: null,
    sink: 0,
    bust: 0,
    loadout,
    options,
    tutorial: options.tutorial ? { stage: 'lead', t: 0, scale: 1, armed: false } : null,
    skill: policeSkill(loadout.level ?? 1),
    car,
    steer: 0,
    boost: false,
    brake: false,
    turbo: 1,
    checkpoint: null,
    checkpoints: 0,
    powerups: [],
    powerTimer: 6,
    shield: 0,
    freeTurbo: 0,
    police: [],
    nextId: 1,
    spawnTimer: 2,
    heat: 0,
    stars: 0,
    calm: 0,
    ramTimer: 0,
    alerted: options.mode !== 'chase',
    lastKind: null,
    kindsDone: { park: 0, drift: 0, smash: 0, grab: 0 },
    obstacles: new Map(),
    pebbles: new Map(),
    pebbleCheck: null,
    ramps: new Map(),
    rampCheck: null,
    airTime: 0,
    airVoid: false,
    bumpCool: 0,
    chunkVersion: 0,
    loot: [],
    lootTimer: 0,
    bullets: [],
    heli: null,
    drops: [],
    slicks: [],
    mines: [],
    spikes: [],
    spikeTimer: 4,
    roadblockTimer: 6,
    cooldowns: {},
    cash: 0,
    xp: 0,
    takedowns: 0,
    robberies: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    maxStars: 0,
    events: [],
  };
}

/** Police skill 0..1 for a player level: 0 at level 1, 1 from `POLICE_SKILL.fullAt`. */
export const policeSkill = (level: number) => Math.min(1, Math.max(0, (level - 1) / (POLICE_SKILL.fullAt - 1)));

/** Score shown on the results screen. */
export function scoreOf(run: Run, perSecond: number, perTakedown: number, perCash: number): number {
  return Math.floor(run.time * perSecond + run.takedowns * perTakedown + run.cash * perCash);
}
