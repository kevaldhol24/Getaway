/** Which police cars exist: new chasers from off screen, the kind by stars, patrols, and who drives off. */
import { CHASE, ESCALATION, HEAT, PATROL, POLICE, type PoliceKind, SPAWN } from '../Tuning';
import { chaseMode, chasing, spot, wanted } from '../common';
import type { Police, Role, Run } from '../state';

export function addPolice(run: Run, kind: PoliceKind, role: Role, x: number, z: number, heading: number, speed: number, site = 0): Police {
  const p: Police = {
    id: run.nextId++, kind, role, x, z, heading, vx: Math.cos(heading) * speed, vz: Math.sin(heading) * speed,
    hp: POLICE[kind].hp * wanted(run).hp, spin: 0, spinRate: 0, stun: 0, wreck: 0, site, wander: 0, blame: 0, y: 0, vy: 0, backoff: 0,
  };
  run.police.push(p);
  return p;
}

export function gone(run: Run, p: Police): boolean {
  if (p.wreck > 0) return false;
  if (p.role === 'guard') return !run.loot.some((l) => l.id === p.site);
  const d = Math.hypot(p.x - run.car.x, p.z - run.car.z);
  return d > (p.role === 'block' ? 85 : p.role === 'patrol' ? 115 : SPAWN.despawn);
}

/** While you're wanted and they still know where you are, more chasers come in from off screen. */
export function spawnPolice(run: Run, dt: number): void {
  const w = wanted(run);
  if (run.stars === 0 || (!chaseMode(run) && run.calm > HEAT.calmAfter)) return;
  if ((run.spawnTimer -= dt) > 0) return;
  const chase = chaseMode(run);
  run.spawnTimer = chase ? CHASE.spawnEvery[run.stars] : w.spawnEvery;
  if (run.police.filter(chasing).length >= (chase ? CHASE.maxPolice[run.stars] : w.maxPolice)) return;
  const car = run.car;
  for (let tries = 0; tries < 8; tries++) {
    // Mostly from behind and the sides, so they chase; now and then from ahead.
    const side = run.rng() < 0.8 ? Math.PI + (run.rng() * 2 - 1) * 1.9 : (run.rng() * 2 - 1) * 0.9;
    const at = spot(run, car.heading + side, SPAWN.near + run.rng() * (SPAWN.far - SPAWN.near), 2);
    if (!at) continue;
    const kind = pickKind(run, w.interceptors);
    addPolice(run, kind, 'chase', at.x, at.z, Math.atan2(car.z - at.z, car.x - at.x), POLICE[kind].speed * 0.7);
    return;
  }
}

/** Which police car comes next. Chase mode unlocks kinds by stars (`ESCALATION`). */
function pickKind(run: Run, interceptors: number): PoliceKind {
  if (!chaseMode(run)) return run.rng() < interceptors ? 'interceptor' : 'patrol';
  const E = ESCALATION;
  const vans = run.police.filter((p) => p.kind === 'van' && p.wreck <= 0).length;
  if (run.stars >= E.vansFrom && vans < E.maxVans && run.rng() < E.vanShare) return 'van';
  if (run.stars >= E.interceptorsFrom && run.rng() < interceptors) return 'interceptor';
  return 'patrol';
}

/** A few police cars always cruise the area, wanted or not. */
export function keepPatrols(run: Run): void {
  const n = run.police.filter((p) => p.role === 'patrol' && p.wreck <= 0).length;
  if (n >= PATROL.count) return;
  const at = spot(run, run.rng() * Math.PI * 2, 60 + run.rng() * 30, 2);
  if (at) addPolice(run, 'patrol', 'patrol', at.x, at.z, run.rng() * Math.PI * 2, POLICE.patrol.speed * PATROL.speedShare);
}
