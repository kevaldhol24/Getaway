/** Small rules many parts of the sim ask: the mode, the wanted level, hit shapes and weights, free spots. */
import { CARS, CHASE, CRASH_PHYSICS as CP, KIND_CHASE, WANTED } from './Tuning';
import type { Police, Run } from './state';
import { blocked } from './world';
import { dry } from './lakes';

export const wanted = (run: Run) => WANTED[run.stars];

export const chasing = (p: Police) => p.role === 'chase' && p.wreck <= 0;

export const chaseMode = (run: Run) => run.options.mode === 'chase';

/** Chase mode: damage grows with how hard you hit, between a floor and a cap. */
export const impact = (speed: number) => Math.min(CHASE.damageMax, Math.max(CHASE.damageMin, (speed - CHASE.damageFrom) * CHASE.damagePerSpeed));

/** Your car's hit shape, from its model's size (CARS look). */
export const carShape = (run: Run) => {
  const look = CARS[run.loadout.carId].look;
  const L = look.length ?? 3.6, W = look.width ?? 1.95;
  return { half: L / 2 - W / 2, r: W / 2 };
};

export const policeMass = (run: Run, p: Police) => (CP.policeMass + CP.massPerStar * run.stars) * (chaseMode(run) ? KIND_CHASE[p.kind].mass : 1);

/** A free spot `d` metres from the car at angle `a`, or null. */
export function spot(run: Run, a: number, d: number, r: number): { x: number; z: number } | null {
  const x = run.car.x + Math.cos(a) * d;
  const z = run.car.z + Math.sin(a) * d;
  return blocked(run, x, z, r) || !dry(run, x, z, r) ? null : { x, z };
}

/** A police skill value (POLICE_SKILL) for this run: from its level-1 number to its full-skill number. */
export const skilled = (run: Run, [lo, hi]: readonly [number, number]) => lo + (hi - lo) * run.skill;
