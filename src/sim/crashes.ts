/** Car-to-car hits: police into police (and roadblocks), and you into police. */
import { CARS, CHASE, CRASH, CRASH_PHYSICS as CP, DAMAGE, HEAT, KIND_CHASE, POLICE_AI as AI, POLICE_SKILL } from './Tuning';
import { SHAPE, contact, resolve } from './collide';
import { carShape, chaseMode, impact, policeMass, skilled } from './common';
import { hurt, takedown } from './damage';
import { addHeat, alert } from './heat';
import type { Run } from './state';

export function policeCollisions(run: Run): void {
  const list = run.police;
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      const aStill = a.role === 'block';
      const bStill = b.role === 'block';
      if (a.wreck > 0 || b.wreck > 0 || (aStill && bStill) || Math.abs(a.y - b.y) > 1.2) continue;
      const c = contact(a, SHAPE[a.kind], b, SHAPE[b.kind]);
      if (!c) continue;
      const outOfControl = a.spin > 0 || a.stun > 0 || b.spin > 0 || b.stun > 0;
      // A car you sent flying into another: that one's on you too.
      const blame = Math.max(a.blame, b.blame);
      a.blame = b.blame = blame;
      const hit = resolve(a, SHAPE[a.kind], aStill ? Infinity : policeMass(run, a), b, SHAPE[b.kind], bStill ? Infinity : policeMass(run, b), c, CP.bounce);
      if (hit.closing <= 0) continue;
      // Into a parked roadblock car fast: the moving one is wrecked.
      if (aStill || bStill) {
        if (hit.closing > CRASH.wreckSpeed) takedown(run, aStill ? b : a);
        continue;
      }
      // A car out of control slams another: both go.
      if (hit.closing > CRASH.wreckSpeed && outOfControl) {
        takedown(run, a);
        takedown(run, b);
      }
      if (hit.closing > CP.bigHit) run.events.push({ type: 'crash', x: c.px, z: c.pz });
    }
}

export function carPoliceCollisions(run: Run): void {
  const car = run.car;
  for (const p of run.police) {
    if (p.wreck > 0 || Math.abs(p.y - car.y) > 1.2) continue;
    const c = contact(car, carShape(run), p, SHAPE[p.kind]);
    if (!c) continue;
    const parked = p.role === 'block';
    // Real hits: pushed apart, momentum swapped by mass (police get heavier with stars), spin from where it hit, and
    // a hard one throws the lighter car (you) into the air.
    const hit = resolve(car, carShape(run), CP.playerMass * CARS[run.loadout.carId].mass, p, SHAPE[p.kind], parked ? Infinity : policeMass(run, p), c, parked ? CP.wallBounce : CP.bounce);
    const closing = hit.closing;
    if (closing <= 0) continue;
    if (closing > CP.bigHit) run.events.push({ type: 'crash', x: c.px, z: c.pz });
    if (parked) {
      if (closing > 3) hurt(run, DAMAGE.roadblock, 'roadblock');
      continue;
    }
    p.backoff = AI.backoff;
    if (closing > 2) p.blame = AI.blameTime;
    if (closing > 4) alert(run);
    // Ramming a police car is a crime (heat); only cars already after you hurt you.
    if (run.ramTimer <= 0 && closing > 4 && p.role !== 'guard') {
      run.ramTimer = HEAT.ramCooldown;
      addHeat(run, HEAT.ram);
    }
    if (chaseMode(run)) {
      if (closing > CHASE.damageFrom) hurt(run, impact(closing) * KIND_CHASE[p.kind].damage * skilled(run, POLICE_SKILL.damage) * CHASE.ramDamage[run.stars], 'ram');
    } else if (p.role === 'chase' && closing > 2 && p.stun <= 0) {
      const base = p.kind === 'interceptor' ? DAMAGE.interceptorRam : DAMAGE.patrolRam;
      hurt(run, base * (1 + DAMAGE.ramPerStar * Math.max(0, run.stars - 1)), 'ram');
    }
  }
}
