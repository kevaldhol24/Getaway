/**
 * First-run controls tutorial (Keval, 12 Dec 2026). The run starts on an empty field (no rocks, trees, pebbles, ramps
 * or checkpoint). After a moment of driving the world slows right down and the view shows a thumb on the right half
 * of the screen; holding it (turning right) brings the speed back. Two seconds later the same for the left half, then
 * for both halves together (drives straight; Keval, 12 Dec 2026). Then the chunks off screen are made again with their rocks and trees, and the run goes on as
 * any other (the first checkpoint appears). Steps at sim time; `run.tutorial.scale` is how fast main.ts runs the sim.
 */
import { TUTORIAL as T, WORLD } from './Tuning';
import type { Run, TutorialStage } from './state';

/** The hint stages wait for a press; the rest move on after a time. */
const NEXT: Record<TutorialStage, TutorialStage | null> = { lead: 'right', right: 'gapRight', gapRight: 'left', left: 'gapLeft', gapLeft: 'both', both: 'outro', outro: null };
const WAIT: Partial<Record<TutorialStage, number>> = { lead: T.lead, gapRight: T.gap, gapLeft: T.gap, outro: T.outro };

/** True while the tutorial runs (the field stays empty and no checkpoint is put out). */
export const tutoring = (run: Run) => !!run.tutorial;

/** True when this stage is waiting for its press (the world runs slow). */
export const hinting = (stage: TutorialStage) => stage === 'right' || stage === 'left' || stage === 'both';

export function tutorial(run: Run, dt: number): void {
  const tu = run.tutorial;
  if (!tu) return;
  tu.t += dt;
  const down = tu.stage === 'right' ? run.steer > 0 : tu.stage === 'left' ? run.steer < 0 : tu.stage === 'both' ? run.brake : false;
  // Only a fresh press counts: a thumb already on that side when the hint comes up would skip it unseen.
  if (!down) tu.armed = true;
  const pressed = down && tu.armed;
  const wait = WAIT[tu.stage];
  if (pressed || (wait !== undefined && tu.t >= wait)) {
    const next = NEXT[tu.stage];
    if (!next) return finish(run);
    tu.stage = next;
    tu.t = 0;
    tu.armed = false;
  }
  // Eases into slow motion while a hint waits (dt is sim time, so it settles gently, ~0.7 s of real time), and back
  // out fast once pressed (dt / scale is about a real-time second, so that takes ~0.15 s).
  tu.scale = hinting(tu.stage) ? Math.max(T.slowmo, tu.scale - T.easeIn * dt) : Math.min(1, tu.scale + T.easeOut * (dt / Math.max(tu.scale, 0.1)));
}

/**
 * Ends the tutorial: the empty chunks far enough off screen are dropped, so they're made again (with rocks, trees,
 * pebbles and ramps) on the next step; the ones round the car stay empty, so nothing pops up in view.
 */
function finish(run: Run): void {
  run.tutorial = null;
  const c = WORLD.chunk;
  for (const key of [...run.obstacles.keys()]) {
    const [cx, cz] = key.split(',').map(Number);
    const dx = Math.max(cx * c - run.car.x, 0, run.car.x - (cx + 1) * c);
    const dz = Math.max(cz * c - run.car.z, 0, run.car.z - (cz + 1) * c);
    if (Math.hypot(dx, dz) < T.refill) continue;
    run.obstacles.delete(key);
    run.pebbles.delete(key);
    run.ramps.delete(key);
  }
  run.chunkVersion++;
}
