/**
 * One fixed step of a run (60 Hz). The order matters: your car moves first, then heat and new police, police drive
 * and crash, then weapons and the mode's own rules (checkpoints or heists), then the bust check. Each part lives in
 * its own file in this folder; this one only calls them.
 */
import { BUST, STEP, XP } from './Tuning';
import { moveCar } from './car';
import { checkpoints } from './checkpoints';
import { carPoliceCollisions, policeCollisions } from './crashes';
import { hazards } from './hazards';
import { updateHeat } from './heat';
import { cornered, keepLoot, robbery } from './heist';
import { helicopter } from './helicopter';
import type { Run } from './state';
import { weapons } from './weapons';
import { updateChunks } from './world';
import { worldPhysics } from './collide';
import { movePolice } from './police/drive';
import { powerups } from './powerups';
import { lakes } from './lakes';
import { pebbles } from './pebbles';
import { ramps } from './ramps';
import { airBonus } from './air';
import { gone, keepPatrols, spawnPolice } from './police/spawn';
import { tutorial, tutoring } from './tutorial';

/** Advances a run by one fixed step. Does nothing after the bust. */
export function step(run: Run, dt = STEP): void {
  if (run.mode !== 'playing') return;
  worldPhysics(run.options.world);
  const before = Math.floor(run.time / 10);
  run.time += dt;
  if (Math.floor(run.time / 10) > before) run.xp += XP.per10s;
  if (updateChunks(run)) run.chunkVersion++;

  const heist = run.options.mode === 'heist';
  tutorial(run, dt);
  moveCar(run, dt);
  pebbles(run, dt);
  ramps(run);
  airBonus(run, dt);
  updateHeat(run, dt);
  spawnPolice(run, dt);
  if (heist) {
    keepPatrols(run);
    keepLoot(run, dt);
  }
  for (const p of run.police) movePolice(run, p, dt);
  policeCollisions(run);
  carPoliceCollisions(run);
  lakes(run, dt);
  run.police = run.police.filter((p) => !(p.wreck < 0) && !gone(run, p));

  weapons(run, dt);
  if (heist) {
    hazards(run, dt);
    robbery(run);
    cornered(run, dt);
  } else {
    if (!tutoring(run)) checkpoints(run, dt);
    powerups(run, dt);
    hazards(run, dt);
    helicopter(run, dt);
  }

  if ((run.comboTimer -= dt) <= 0) run.combo = 0;
  const by = run.sink >= 1 ? 'drowned' : run.car.hp <= 0 ? 'damage' : run.bust >= BUST.time ? 'cornered' : null;
  if (by) {
    run.car.hp = Math.max(0, run.car.hp);
    run.mode = 'busted';
    run.bustedBy = by;
    run.events.push({ type: 'busted', by });
  }
}