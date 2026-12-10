/**
 * Air bonus: cash for time in the air. Every flight of your car (off a ramp, or thrown up by a crash) is timed, and
 * when it lands a flight of at least AIR.min s pays AIR.perSec per second (at most AIR.max). Time counts at the
 * world's gravity (on the Moon every flight floats ~3x longer, so it pays per Earth second). A flight from hitting
 * a rock or tree pays nothing.
 */
import { AIR, WORLDS } from './Tuning';
import type { Run } from './state';

export function airBonus(run: Run, dt: number): void {
  if (run.car.y > 0) {
    run.airTime += dt;
    return;
  }
  if (run.airTime === 0) {
    // On the ground. A crash that is about to throw the car up (vy > 0) keeps its flight unpaid.
    if (run.car.vy <= 0) run.airVoid = false;
    return;
  }
  const paid = !run.airVoid;
  run.airVoid = false;
  const secs = run.airTime * WORLDS[run.options.world ?? 'grass'].gravity;
  if (paid && secs >= AIR.min && run.sink === 0) {
    const cash = Math.min(AIR.max, Math.round(secs * AIR.perSec));
    run.cash += cash;
    run.events.push({ type: 'air', secs, cash });
  }
  run.airTime = 0;
}
