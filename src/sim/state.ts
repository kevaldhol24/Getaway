import { mulberry32 } from '../util/rng';
import { CAR, type PoliceKind } from './Tuning';

/**
 * A run's whole state as plain data. The sim (`step.ts`) changes it; views only read it. Plane coordinates: x to
 * the right of the screen, z towards the bottom (north-up: -z is "up"). Angles from +x towards +z, so a heading that
 * gets smaller turns the car anticlockwise on screen.
 */

export type WeaponId = 'gun' | 'oil' | 'mines' | 'emp';
export type BoostId = 'armour' | 'magnet' | 'turbo';
export type UpgradeId = WeaponId | BoostId;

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
}

export interface Police {
  id: number;
  kind: PoliceKind;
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
  /** Parked in a roadblock (never moves). */
  parked: boolean;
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

export interface Bag { id: number; x: number; z: number }
export interface Bullet { x: number; z: number; vx: number; vz: number; life: number; damage: number }
export interface Slick { x: number; z: number; r: number; life: number }
export interface Mine { x: number; z: number; arm: number }
export interface Spike { x: number; z: number; angle: number; half: number; used: boolean }

export type SimEvent =
  | { type: 'hit'; x: number; z: number; amount: number; source: HitSource }
  | { type: 'crash'; x: number; z: number }
  | { type: 'takedown'; x: number; z: number; combo: number }
  | { type: 'pickup'; x: number; z: number }
  | { type: 'shot'; x: number; z: number }
  | { type: 'blast'; x: number; z: number; r: number }
  | { type: 'emp'; x: number; z: number; r: number }
  | { type: 'spikes'; x: number; z: number }
  | { type: 'star'; stars: number }
  | { type: 'levelup' }
  | { type: 'busted' };

export type HitSource = 'obstacle' | 'ram' | 'roadblock' | 'spikes';

export interface Card { id: UpgradeId; level: number }

export interface Run {
  seed: number;
  rng: () => number;
  time: number;
  mode: 'playing' | 'levelup' | 'busted';
  car: Car;
  /** Steering this step: -1 left (anticlockwise), 0 straight, 1 right. */
  steer: number;
  police: Police[];
  nextId: number;
  spawnTimer: number;
  /** Run time plus the heat takedowns add: decides the stars. */
  heat: number;
  stars: number;
  obstacles: Map<string, Obstacle[]>;
  /** Goes up whenever chunks are added or dropped (the view rebuilds its obstacles then). */
  chunkVersion: number;
  bags: Bag[];
  bullets: Bullet[];
  slicks: Slick[];
  mines: Mine[];
  spikes: Spike[];
  spikeTimer: number;
  roadblockTimer: number;
  /** Owned upgrades and their level (1..5). */
  owned: Partial<Record<UpgradeId, number>>;
  cooldowns: Partial<Record<WeaponId, number>>;
  level: number;
  xp: number;
  xpNext: number;
  cards: Card[];
  /** Level-ups still waiting (several can come at once). */
  pendingLevels: number;
  coins: number;
  takedowns: number;
  combo: number;
  comboTimer: number;
  bestCombo: number;
  events: SimEvent[];
}

export function newRun(seed: number): Run {
  const car: Car = { x: 0, z: 0, heading: -Math.PI / 2, vx: 0, vz: -CAR.speed * 0.6, hp: CAR.maxHp, maxHp: CAR.maxHp, invuln: 0, slowed: 0 };
  return {
    seed,
    rng: mulberry32(seed ^ 0x9e3779b9),
    time: 0,
    mode: 'playing',
    car,
    steer: 0,
    police: [],
    nextId: 1,
    spawnTimer: 2,
    heat: 0,
    stars: 1,
    obstacles: new Map(),
    chunkVersion: 0,
    bags: [],
    bullets: [],
    slicks: [],
    mines: [],
    spikes: [],
    spikeTimer: 4,
    roadblockTimer: 6,
    owned: { gun: 1 },
    cooldowns: {},
    level: 1,
    xp: 0,
    xpNext: 10,
    cards: [],
    pendingLevels: 0,
    coins: 0,
    takedowns: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    events: [],
  };
}

/** Score shown on the results screen. */
export function scoreOf(run: Run, perSecond: number, perTakedown: number, perCoin: number): number {
  return Math.floor(run.time * perSecond + run.takedowns * perTakedown + run.coins * perCoin);
}
