import { BUST, CARS, CHASE, DAMAGE, ESCALATION, GARAGE, LAKES, LEVEL_REWARD, MISSIONS, POLICE_SKILL, POWERUPS, SCORE, TURBO, WORLDS, XP } from '../sim/Tuning';

/**
 * Live tuning (the admin page's Tuning tab): a published config changes chosen numbers of `src/sim/Tuning.ts` for
 * every player, without a new build. Shared by the game and the ops Worker (`server/`), so it imports only Tuning.
 *
 * A config is `values`: knob path → number (or a list of numbers, same length as the built-in one). Knobs not in a
 * config keep their built-in values. The game applies a config only between runs (a run stays replayable from its
 * seed), and the bot tools never apply one, so `npm run fingerprint` always measures the built-in tuning.
 */

export type KnobValue = number | number[];
export interface GameConfig {
  /** Version and publish time (set by the server), and the admin's note. */
  v?: number;
  at?: string;
  note?: string;
  values: Record<string, KnobValue>;
}

/** One adjustable number (or list): where it lives, its group on the admin page, what it does, and its safe range. */
export interface Knob {
  path: string;
  group: string;
  label: string;
  min: number;
  max: number;
  /** Whole numbers only. */
  int?: boolean;
  /** A list that must not go down (e.g. heat for each star). */
  rising?: boolean;
}

/** The objects knobs may point into. */
const ROOTS: Record<string, object> = { CHASE, POWERUPS, TURBO, DAMAGE, ESCALATION, BUST, POLICE_SKILL, XP, SCORE, MISSIONS, GARAGE, CARS, WORLDS, LAKES, LEVEL_REWARD };

const k = (path: string, group: string, label: string, min: number, max: number, more: Partial<Knob> = {}): Knob => ({ path, group, label, min, max, ...more });

export const KNOBS: Knob[] = [
  // The chase
  k('CHASE.heatPerSecond', 'Chase', 'Heat added each second once wanted (how fast stars come)', 0, 2),
  k('CHASE.stars', 'Chase', 'Heat needed for stars 1-5', 1, 1000, { rising: true }),
  k('CHASE.checkpointHeat', 'Chase', 'Heat added per checkpoint', 0, 100),
  k('CHASE.maxPolice', 'Chase', 'Police chasing at once, by stars 0-5', 0, 20, { int: true }),
  k('CHASE.spawnEvery', 'Chase', 'Seconds between new police, by stars 0-5', 0.5, 99),
  k('CHASE.policeSpeed', 'Chase', 'Police top speed (x yours)', 0.6, 1.6),
  k('CHASE.policeTurn', 'Chase', 'Police turning (x yours)', 0.4, 1.5),
  k('CHASE.rockDamage', 'Chase', 'Share of crash damage from rocks and trees', 0, 2),
  k('CHASE.ramDamage', 'Chase', 'Share of ram damage by stars 0-5', 0, 3),
  k('CHASE.damageMax', 'Chase', 'Most damage from one hit', 1, 60),
  k('CHASE.cash', 'Chase', 'Cash for the first checkpoint', 0, 500, { int: true }),
  k('CHASE.cashGrow', 'Chase', 'Extra cash for each checkpoint after', 0, 200, { int: true }),
  k('CHASE.fillTime', 'Chase', 'Seconds parked to clear a park checkpoint', 0.3, 6),
  k('CHASE.near', 'Chase', 'Nearest a new checkpoint appears (m)', 30, 300),
  k('CHASE.far', 'Chase', 'Farthest a new checkpoint appears (m)', 40, 400),
  k('ESCALATION.heliFrom', 'Chase', 'Stars when the helicopter comes', 1, 6, { int: true }),
  k('ESCALATION.roadblocksFrom', 'Chase', 'Stars when roadblocks start', 1, 6, { int: true }),
  k('ESCALATION.spikesFrom', 'Chase', 'Stars when spikes start', 1, 6, { int: true }),
  k('BUST.time', 'Chase', 'Seconds boxed in before busted', 0.5, 8),
  k('BUST.close', 'Chase', 'How close police box you in (m)', 1, 8),
  k('POLICE_SKILL.fullAt', 'Chase', 'Player level where police reach full skill', 2, 50, { int: true }),
  k('DAMAGE.spike', 'Chase', 'Spike strip damage', 0, 50),
  k('DAMAGE.roadblock', 'Chase', 'Roadblock damage', 0, 50),
  // Power-ups and turbo
  k('POWERUPS.every', 'Power-ups', 'Seconds between power-ups', 2, 60),
  k('POWERUPS.maxOut', 'Power-ups', 'Power-ups out at once', 0, 6, { int: true }),
  k('POWERUPS.repair', 'Power-ups', 'Repair: share of health back', 0.05, 1),
  k('POWERUPS.boostTime', 'Power-ups', 'Boost: seconds of free turbo', 0.5, 10),
  k('POWERUPS.shieldTime', 'Power-ups', 'Shield: seconds', 0.5, 15),
  k('POWERUPS.weights.repair', 'Power-ups', 'How often: repair', 0, 10),
  k('POWERUPS.weights.boost', 'Power-ups', 'How often: boost', 0, 10),
  k('POWERUPS.weights.shield', 'Power-ups', 'How often: shield', 0, 10),
  k('POWERUPS.weights.star', 'Power-ups', 'How often: star drop', 0, 10),
  k('TURBO.boost', 'Power-ups', 'Turbo top speed (x)', 1, 2.5),
  k('TURBO.drain', 'Power-ups', 'Turbo meter used each second', 0.05, 2),
  k('TURBO.recharge', 'Power-ups', 'Turbo meter refilled each second', 0.01, 1),
  // Progress and cash
  k('XP.first', 'Progress', 'XP for level 2', 10, 1000, { int: true }),
  k('XP.more', 'Progress', 'More XP each next level needs', 0, 1000, { int: true }),
  k('XP.checkpoint', 'Progress', 'XP per checkpoint', 0, 200, { int: true }),
  k('XP.takedown', 'Progress', 'XP per takedown', 0, 100, { int: true }),
  k('XP.per10s', 'Progress', 'XP per 10 s survived', 0, 50, { int: true }),
  k('XP.perStar', 'Progress', 'XP per new star in a run', 0, 100, { int: true }),
  k('LEVEL_REWARD.bonusPerLevel', 'Progress', 'Extra run cash per player level above 1 (0.05 = +5%)', 0, 0.5),
  k('LEVEL_REWARD.cash', 'Progress', 'Level-up reward: base cash', 0, 5000, { int: true }),
  k('LEVEL_REWARD.cashPerLevel', 'Progress', 'Level-up reward: extra cash x the new level', 0, 1000, { int: true }),
  k('SCORE.perSecond', 'Progress', 'Score per second', 0, 50),
  k('SCORE.perTakedown', 'Progress', 'Score per takedown', 0, 500),
  ...Object.keys(MISSIONS).map((id) => k(`MISSIONS.${id}.reward`, 'Progress', `Mission reward: ${id}`, 0, 2000, { int: true })),
  // Garage prices
  ...Object.keys(CARS)
    .filter((id) => id !== 'getaway')
    .flatMap((id) => [
      k(`CARS.${id}.price`, 'Garage', `${CARS[id as keyof typeof CARS].name} price`, 0, 100_000, { int: true }),
      k(`CARS.${id}.level`, 'Garage', `${CARS[id as keyof typeof CARS].name}: level to unlock`, 1, 100, { int: true }),
    ]),
  ...Object.keys(GARAGE.car).map((id) => k(`GARAGE.car.${id}.prices`, 'Garage', `Upgrade prices: ${id} (levels 1-5)`, 0, 100_000, { int: true, rising: true })),
  // Worlds
  ...Object.keys(WORLDS).flatMap((id) => [
    k(`WORLDS.${id}.level`, 'Worlds', `${WORLDS[id as keyof typeof WORLDS].name}: level to unlock`, 1, 100, { int: true }),
    k(`WORLDS.${id}.price`, 'Worlds', `${WORLDS[id as keyof typeof WORLDS].name}: price`, 0, 100_000, { int: true }),
    k(`WORLDS.${id}.grip`, 'Worlds', `${WORLDS[id as keyof typeof WORLDS].name}: tyre grip (x)`, 0.4, 1.3),
  ]),
  k('LAKES.above', 'Worlds', 'Lakes: higher = fewer, smaller lakes', 0.5, 0.95),
  k('LAKES.drownTime', 'Worlds', 'Lakes: seconds from driving in to drowned', 0.2, 5),
];

const KNOB_BY_PATH = new Map(KNOBS.map((n) => [n.path, n]));

/** The object holding a knob's last part, and that part's name. */
function locate(path: string): [Record<string, unknown>, string] | null {
  const parts = path.split('.');
  let o: unknown = ROOTS[parts[0]];
  for (const p of parts.slice(1, -1)) o = o && typeof o === 'object' ? (o as Record<string, unknown>)[p] : undefined;
  return o && typeof o === 'object' ? [o as Record<string, unknown>, parts[parts.length - 1]] : null;
}

const read = (path: string): KnobValue => {
  const [o, last] = locate(path)!;
  const v = o[last] as KnobValue;
  return Array.isArray(v) ? [...v] : v;
};

/** The built-in values of every knob (read once, before any config is applied). */
export const DEFAULTS: Record<string, KnobValue> = Object.fromEntries(KNOBS.map((n) => [n.path, read(n.path)]));

/**
 * Cleans a config from the admin page (or anywhere): unknown knobs dropped, numbers clamped into their range, lists
 * kept at their built-in length. `problems` says what was changed or looks wrong; the server won't publish while there
 * are any, unless forced.
 */
export function checkConfig(raw: unknown): { config: GameConfig; problems: string[] } {
  const problems: string[] = [];
  const values: Record<string, KnobValue> = {};
  const src = raw && typeof raw === 'object' && (raw as GameConfig).values && typeof (raw as GameConfig).values === 'object' ? (raw as GameConfig).values : {};
  const fix = (n: Knob, v: unknown, where: string): number | null => {
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      problems.push(`${where}: not a number`);
      return null;
    }
    let x = n.int ? Math.round(v) : v;
    if (x < n.min || x > n.max) {
      problems.push(`${where}: ${v} is outside ${n.min}-${n.max}`);
      x = Math.max(n.min, Math.min(n.max, x));
    }
    return x;
  };
  for (const [path, v] of Object.entries(src)) {
    const n = KNOB_BY_PATH.get(path);
    if (!n) {
      problems.push(`${path}: no such setting`);
      continue;
    }
    const def = DEFAULTS[path];
    if (Array.isArray(def)) {
      if (!Array.isArray(v) || v.length !== def.length) {
        problems.push(`${path}: needs a list of ${def.length} numbers`);
        continue;
      }
      const list = v.map((x, i) => fix(n, x, `${path}[${i}]`));
      if (list.some((x) => x === null)) continue;
      if (n.rising && list.some((x, i) => i > 0 && x! < list[i - 1]!)) problems.push(`${path}: should not go down`);
      values[path] = list as number[];
    } else {
      const x = fix(n, v, path);
      if (x !== null) values[path] = x;
    }
  }
  const val = (p: string) => (values[p] ?? DEFAULTS[p]) as number;
  if (val('CHASE.near') >= val('CHASE.far')) problems.push('CHASE.near must be less than CHASE.far');
  if (val('WORLDS.grass.level') !== 1) problems.push('Green Hills must unlock at level 1 (the first world)');
  return { config: { values }, problems };
}

/**
 * Puts every knob back to its built-in value, then sets the config's (`null` = built-in tuning). Lists are written in
 * place, so code holding a reference to one sees the change.
 */
export function applyConfig(config: GameConfig | null): void {
  for (const n of KNOBS) write(n.path, DEFAULTS[n.path]);
  if (!config) return;
  const { config: clean } = checkConfig(config);
  for (const [path, v] of Object.entries(clean.values)) write(path, v);
}

function write(path: string, v: KnobValue): void {
  const at = locate(path);
  if (!at) return;
  const [o, last] = at;
  const cur = o[last];
  if (Array.isArray(cur) && Array.isArray(v)) v.forEach((x, i) => (cur[i] = x));
  else o[last] = v;
}
