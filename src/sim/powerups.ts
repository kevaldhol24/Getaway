/**
 * In-run power-ups (chase mode; Keval, 8 Dec 2026): pickups you drive through, used at once, nothing pauses. Repair
 * (health back), boost (free turbo), shield (no damage for a while), star drop (one wanted star less).
 */
import { CHASE, POWERUPS as PU } from './Tuning';
import { spot } from './common';
import { updateStars } from './heat';
import type { PowerKind, Run } from './state';

export function powerups(run: Run, dt: number): void {
  const car = run.car;
  run.shield = Math.max(0, run.shield - dt);
  run.freeTurbo = Math.max(0, run.freeTurbo - dt);
  // Far behind: gone.
  run.powerups = run.powerups.filter((p) => Math.hypot(p.x - car.x, p.z - car.z) < PU.despawn);
  // None until you're wanted: there's nothing to need them for.
  if (run.alerted && run.powerups.length < PU.maxOut && (run.powerTimer -= dt) <= 0) place(run);
  if (car.y > PU.reach) return; // flying over
  for (const p of run.powerups) {
    if (Math.hypot(p.x - car.x, p.z - car.z) > PU.pickup) continue;
    take(run, p.kind);
    run.events.push({ type: 'power', kind: p.kind, x: p.x, z: p.z });
    p.taken = true;
  }
  run.powerups = run.powerups.filter((p) => !p.taken);
}

/** Puts a power-up out ahead of you, in the open. Which kind is weighted: repair more likely when you're hurt. */
function place(run: Run): void {
  run.powerTimer = PU.every * (0.75 + run.rng() * 0.5);
  const car = run.car;
  const w: Record<PowerKind, number> = { ...PU.weights };
  if (car.hp < car.maxHp * PU.hurtBelow) w.repair *= PU.hurtRepair;
  if (car.hp >= car.maxHp) w.repair = 0;
  if (run.stars < PU.starFrom) w.star = 0;
  for (const p of run.powerups) w[p.kind] *= 0.3; // not two of a kind at once, mostly
  const kinds = Object.keys(w) as PowerKind[];
  let roll = run.rng() * kinds.reduce((a, k) => a + w[k], 0);
  let kind = kinds[0];
  for (const k of kinds) if ((roll -= w[k]) < 0) { kind = k; break; }
  for (let tries = 0; tries < 6; tries++) {
    const at = spot(run, car.heading + (run.rng() * 2 - 1) * PU.spread, PU.near + run.rng() * (PU.far - PU.near), PU.clear);
    if (!at) continue;
    run.powerups.push({ id: run.nextId++, kind, x: at.x, z: at.z, taken: false });
    return;
  }
}

function take(run: Run, kind: PowerKind): void {
  const car = run.car;
  if (kind === 'repair') car.hp = Math.min(car.maxHp, car.hp + car.maxHp * PU.repair);
  else if (kind === 'boost') {
    run.turbo = 1;
    run.freeTurbo = PU.boostTime;
  } else if (kind === 'shield') run.shield = PU.shieldTime;
  else if (kind === 'star' && run.stars > 0) {
    // Back to the start of one star less, so it takes a while to climb again.
    run.heat = run.stars >= 2 ? CHASE.stars[run.stars - 2] : 0;
    updateStars(run);
    // Chasers over the new limit that are far off give up and go.
    const max = CHASE.maxPolice[run.stars];
    const chasers = run.police
      .filter((p) => p.role === 'chase' && p.wreck <= 0)
      .sort((a, b) => Math.hypot(b.x - car.x, b.z - car.z) - Math.hypot(a.x - car.x, a.z - car.z));
    for (const p of chasers.slice(0, Math.max(0, chasers.length - max)))
      if (Math.hypot(p.x - car.x, p.z - car.z) > PU.giveUpBeyond) p.wreck = -1; // removed this step, no wreck shown
  }
}
