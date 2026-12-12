import type { CarUpgradeId, Loadout, Run, WeaponId } from './state';
import { CARS, CAR_IDS, GARAGE, LEVEL_REWARD, WORLDS, WORLD_ORDER, XP, type CarId, type WorldId } from './Tuning';
import { countRun, newMission, type Mission } from './missions';

/** What the player keeps between runs (saved in the browser by `core/Profile.ts`). */
export interface Profile {
  version: 2;
  cash: number;
  xp: number;
  level: number;
  /** Owned weapons and their level (1..5). */
  weapons: Partial<Record<WeaponId, number>>;
  /** Weapons on the car next run (at most `GARAGE.slots`). */
  equipped: WeaponId[];
  /** Car upgrades, per car (Keval, 10 Dec 2026): each car keeps its own levels. A car missing here has none. */
  upgrades: Partial<Record<CarId, Record<CarUpgradeId, number>>>;
  best: number;
  runs: number;
  /** Cars owned and the one you drive. */
  cars: CarId[];
  carId: CarId;
  /** Three missions at a time, and how many have been done (sets how hard new ones are). */
  missions: Mission[];
  missionsDone: number;
  /** The world picked for the next run (must be open: `worldOpen`). */
  world: WorldId;
  /** Worlds bought (Keval, 10 Dec 2026: reach a world's level, then buy it). Green Hills is always yours. */
  worlds: WorldId[];
  /** The first-run controls tutorial has been finished (src/sim/tutorial.ts). Missing in older saves: shown once. */
  tutorial?: boolean;
}

export const WEAPON_ORDER: WeaponId[] = ['oil', 'gun', 'mines', 'emp'];
export const CAR_ORDER: CarUpgradeId[] = ['engine', 'grip', 'turbo', 'health', 'armour'];
export const MAX_LEVEL = 5;

export const WEAPON_INFO: Record<WeaponId, { name: string; about: string; colour: string; icon: string }> = {
  oil: { name: 'Oil slick', about: 'Drops oil behind you; police spin out. So do you, if you drive into it.', colour: '#3a3f55', icon: 'O' },
  gun: { name: 'Roof gun', about: 'Shoots the nearest police car. Twin barrels at level 4.', colour: '#ffb020', icon: 'G' },
  mines: { name: 'Mines', about: 'Drops mines that blow chasers into scrap. And you, if you go over one.', colour: '#e8463c', icon: 'M' },
  emp: { name: 'EMP pulse', about: 'Stuns every police car near you for a moment.', colour: '#3fb8ff', icon: 'E' },
};

export const CAR_INFO: Record<CarUpgradeId, { name: string; about: string }> = {
  health: { name: 'Max health', about: `+${GARAGE.car.health.per} health per level` },
  armour: { name: 'Armour', about: `${Math.round(GARAGE.car.armour.per * 100)}% less damage per level` },
  engine: { name: 'Engine', about: `+${Math.round(GARAGE.car.engine.per * 100)}% top speed per level` },
  grip: { name: 'Tyres', about: `${Math.round(GARAGE.car.grip.per * 100)}% more grip and tighter turns per level` },
  turbo: { name: 'Turbo', about: `Turbo refills faster (+${Math.round(GARAGE.car.turbo.per * 100)}% a second per level)` },
};

export function newProfile(): Profile {
  return { version: 2, cash: 0, xp: 0, level: 1, weapons: {}, equipped: [], upgrades: {}, best: 0, runs: 0, cars: ['getaway'], carId: 'getaway', missions: fillMissions([], 0), missionsDone: 0, world: 'grass', worlds: ['grass'] };
}

/** Tops the list up to three missions. */
function fillMissions(list: Mission[], done: number): Mission[] {
  while (list.length < 3) list.push(newMission(list.map((m) => m.kind), done + list.length));
  return list;
}

/** True if mission `m` is done and waiting to be claimed. */
export const missionReady = (m: Mission) => m.progress >= m.goal;

/**
 * Claims a done mission (Keval, 10 Dec 2026: a Claim button in the missions panel, not paid on the results screen):
 * pays its reward and deals a new mission in its place. Returns the cash paid (0 if it wasn't done).
 */
export function claimMission(p: Profile, at: number): number {
  const m = p.missions[at];
  if (!m || !missionReady(m)) return 0;
  p.cash += m.reward;
  p.missionsDone++;
  p.missions.splice(at, 1);
  // Never the same kind again straight away, nor one already on the list.
  const next = newMission([...p.missions.map((o) => o.kind), m.kind], p.missionsDone);
  p.missions.splice(at, 0, next);
  return m.reward;
}

/** No upgrades: a car's levels before any are bought. */
export const noUpgrades = (): Record<CarUpgradeId, number> => ({ health: 0, armour: 0, engine: 0, grip: 0, turbo: 0 });

/** A car's upgrade levels (the car you drive unless `id` is given). Read-only view: buy with `buyCar`. */
export function partsOf(p: Profile, id: CarId = p.carId): Record<CarUpgradeId, number> {
  return { ...noUpgrades(), ...p.upgrades[id] };
}

/**
 * Price of a car's next upgrade level: the base price times the car's `tune` factor (cheap cars are cheap to tune,
 * the top cars cost more), rounded to $10.
 */
function upgradeCost(car: CarId, id: CarUpgradeId, lvl: number): number {
  return Math.round((GARAGE.car[id].prices[lvl] * CARS[car].tune) / 10) * 10;
}

/** XP needed to go from `level` to the next. */
export const xpToNext = (level: number) => XP.first + XP.more * (level - 1);

export function loadoutOf(p: Profile): Loadout {
  const weapons: Loadout['weapons'] = {};
  for (const id of p.equipped) if (p.weapons[id]) weapons[id] = p.weapons[id];
  return { carId: p.carId, weapons, car: partsOf(p), level: p.level };
}

/** Extra cash a run pays at player `level` (5% of the run's cash per level above 1; LEVEL_REWARD). */
export const levelBonus = (level: number, cash: number) => Math.round(cash * LEVEL_REWARD.bonusPerLevel * (level - 1));
/** Cash paid for reaching `level`. */
export const levelUpCash = (level: number) => LEVEL_REWARD.cash + LEVEL_REWARD.cashPerLevel * level;

/**
 * Banks a finished run: cash (plus the level bonus, at the level you drove it at), XP, level-ups (each pays
 * `levelUpCash`), best score, mission progress. Returns what unlocked, the extra cash, and the missions this run
 * finished (they wait in the garage to be claimed: `claimMission`).
 */
export function bankRun(p: Profile, run: Run, score: number): { levels: number; unlocked: WeaponId[]; worlds: WorldId[]; cars: CarId[]; bonus: number; levelCash: number; missions: Mission[] } {
  const bonus = levelBonus(p.level, run.cash);
  p.cash += run.cash + bonus;
  const missions = countRun(p.missions, run);
  p.xp += run.xp;
  p.runs++;
  p.best = Math.max(p.best, score);
  const before = p.level;
  let levelCash = 0;
  while (p.xp >= xpToNext(p.level)) {
    p.xp -= xpToNext(p.level);
    p.level++;
    levelCash += levelUpCash(p.level);
  }
  p.cash += levelCash;
  const unlocked = WEAPON_ORDER.filter((id) => GARAGE.weapons[id].unlock > before && GARAGE.weapons[id].unlock <= p.level);
  const worlds = WORLD_ORDER.filter((id) => WORLDS[id].level > before && WORLDS[id].level <= p.level);
  const cars = CAR_IDS.filter((id) => CARS[id].level > before && CARS[id].level <= p.level && !p.cars.includes(id));
  return { levels: p.level - before, unlocked, worlds, cars, bonus, levelCash, missions };
}

/** True if the player's level has reached car `id` (it can be bought). Cars you own stay yours whatever the level. */
export const carReached = (p: Profile, id: CarId) => p.cars.includes(id) || p.level >= CARS[id].level;

/** True if the player's level has reached world `id` (it can be bought). */
export const worldReached = (p: Profile, id: WorldId) => p.level >= WORLDS[id].level;
/** True if world `id` can be driven in: reached and bought (Green Hills is free). */
export const worldOpen = (p: Profile, id: WorldId) => worldReached(p, id) && (WORLDS[id].price === 0 || p.worlds.includes(id));

/** Buys a reached world and picks it for the next run. False if it can't be bought (level, cash, or owned). */
export function buyWorld(p: Profile, id: WorldId): boolean {
  if (!worldReached(p, id) || worldOpen(p, id) || p.cash < WORLDS[id].price) return false;
  p.cash -= WORLDS[id].price;
  p.worlds.push(id);
  p.world = id;
  return true;
}

/** Picks the next unlocked world after the current one (round the list). */
export function nextWorld(p: Profile): WorldId {
  const open = WORLD_ORDER.filter((id) => worldOpen(p, id));
  return open[(open.indexOf(p.world) + 1) % open.length] ?? 'grass';
}

export type WeaponState = 'locked' | 'buy' | 'owned';
export function weaponState(p: Profile, id: WeaponId): WeaponState {
  if (p.weapons[id]) return 'owned';
  return p.level >= GARAGE.weapons[id].unlock ? 'buy' : 'locked';
}

/** Price of the next step for a weapon (buy, or the next level), or null if locked / maxed. */
export function weaponPrice(p: Profile, id: WeaponId): number | null {
  const g = GARAGE.weapons[id];
  const lvl = p.weapons[id] ?? 0;
  if (lvl === 0) return p.level >= g.unlock ? g.price : null;
  return lvl < MAX_LEVEL ? g.upgrades[lvl - 1] : null;
}

/** Buys or upgrades a weapon. A newly bought weapon is equipped if a slot is free. */
export function buyWeapon(p: Profile, id: WeaponId): boolean {
  const price = weaponPrice(p, id);
  if (price === null || p.cash < price) return false;
  p.cash -= price;
  p.weapons[id] = (p.weapons[id] ?? 0) + 1;
  if (p.weapons[id] === 1 && p.equipped.length < GARAGE.slots) p.equipped.push(id);
  return true;
}

/** Price of the next level of upgrade `id` on the car you drive, or null when it's maxed. */
export function carPrice(p: Profile, id: CarUpgradeId): number | null {
  const lvl = partsOf(p)[id];
  return lvl < MAX_LEVEL ? upgradeCost(p.carId, id, lvl) : null;
}

/** Buys the next level of upgrade `id` for the car you drive. */
export function buyCar(p: Profile, id: CarUpgradeId): boolean {
  const price = carPrice(p, id);
  if (price === null || p.cash < price) return false;
  p.cash -= price;
  const parts = partsOf(p);
  parts[id]++;
  p.upgrades[p.carId] = parts;
  return true;
}

/** Puts an owned weapon on the car or takes it off. When the slots are full, the oldest one comes off. */
export function toggleEquip(p: Profile, id: WeaponId): void {
  if (!p.weapons[id]) return;
  const at = p.equipped.indexOf(id);
  if (at >= 0) p.equipped.splice(at, 1);
  else {
    if (p.equipped.length >= GARAGE.slots) p.equipped.shift();
    p.equipped.push(id);
  }
}

/** Cash spent so far on weapons, cars, car upgrades and worlds. */
export function spent(p: Profile): number {
  let total = 0;
  for (const id of WEAPON_ORDER) {
    const lvl = p.weapons[id] ?? 0;
    if (lvl > 0) total += GARAGE.weapons[id].price + GARAGE.weapons[id].upgrades.slice(0, lvl - 1).reduce((a, b) => a + b, 0);
  }
  for (const car of Object.keys(p.upgrades) as CarId[])
    for (const id of CAR_ORDER) for (let l = 0; l < partsOf(p, car)[id]; l++) total += upgradeCost(car, id, l);
  for (const id of p.cars) total += CARS[id].price;
  for (const id of p.worlds) total += WORLDS[id].price;
  return total;
}

/** Sells everything back at full price: no weapons, no upgrades, the cash returned. Level and XP stay. */
export function refundAll(p: Profile): number {
  const back = spent(p);
  p.cash += back;
  p.weapons = {};
  p.equipped = [];
  p.upgrades = {};
  p.cars = ['getaway'];
  p.carId = 'getaway';
  p.worlds = ['grass'];
  p.world = 'grass';
  return back;
}

/** Buys a car once its level is reached (it becomes the one you drive) or, if owned, drives it. */
export function pickCar(p: Profile, id: CarId): boolean {
  if (!p.cars.includes(id)) {
    if (!carReached(p, id) || p.cash < CARS[id].price) return false;
    p.cash -= CARS[id].price;
    p.cars.push(id);
  }
  p.carId = id;
  return true;
}
