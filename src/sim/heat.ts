/** Heat and wanted stars: how crimes raise them, how chase mode keeps them rising, how heist mode cools down. */
import { CHASE, HEAT, XP } from './Tuning';
import { chaseMode, chasing } from './common';
import type { Run } from './state';

export function addHeat(run: Run, n: number): void {
  run.heat += n;
  run.calm = 0;
  updateStars(run);
}

export function updateStars(run: Run): void {
  let stars = 0;
  for (const t of chaseMode(run) ? CHASE.stars : HEAT.stars) if (run.heat >= t) stars++;
  if (stars === run.stars) return;
  const up = stars > run.stars;
  run.stars = stars;
  // A star never reached before this run: XP.
  if (stars > run.maxStars) run.xp += XP.perStar * (stars - run.maxStars);
  run.maxStars = Math.max(run.maxStars, stars);
  run.events.push({ type: 'star', stars, up });
  // Lost them: every chaser gives up and goes back on patrol.
  if (stars === 0) for (const p of run.police) if (p.role === 'chase') p.role = 'patrol';
}

/** Chase mode: the first checkpoint you drive into, or the first police car you ram, makes you wanted. */
export function alert(run: Run): void {
  if (run.alerted) return;
  run.alerted = true;
  run.heat = Math.max(run.heat, CHASE.startHeat);
  updateStars(run);
}

export function updateHeat(run: Run, dt: number): void {
  run.ramTimer = Math.max(0, run.ramTimer - dt);
  if (chaseMode(run)) {
    // Chase mode: quiet until you go for a checkpoint or ram the police, then the pursuit only ever grows.
    if (!run.alerted) return;
    run.heat += CHASE.heatPerSecond * dt;
    run.calm = 0;
    updateStars(run);
    return;
  }
  const seen = run.police.some((p) => chasing(p) && Math.hypot(p.x - run.car.x, p.z - run.car.z) < HEAT.calmRange);
  run.calm = seen ? 0 : run.calm + dt;
  if (run.calm > HEAT.calmAfter && run.heat > 0) {
    run.heat = Math.max(0, run.heat - HEAT.coolRate * dt);
    updateStars(run);
  }
}
