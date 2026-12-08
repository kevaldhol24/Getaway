/** Chase-mode checkpoints: the four kinds (park, drift, smash, grab), filling them, and placing the next one. */
import { CAR, CHASE, XP } from './Tuning';
import { alert, updateStars } from './heat';
import { angleTo } from './motion';
import { clearCheckpoint } from './world';
import type { Checkpoint, CheckpointKind, Run } from './state';

export function checkpoints(run: Run, dt: number): void {
  const car = run.car;
  if (!run.checkpoint) newCheckpoint(run);
  const c = run.checkpoint;
  if (!c) return;
  const d = Math.hypot(car.x - c.x, car.z - c.z);
  const inside = d < c.r;
  if (inside) alert(run);
  if (c.kind === 'park') c.fill = inside ? c.fill + dt / CHASE.fillTime : Math.max(0, c.fill - CHASE.drain * dt);
  else if (c.kind === 'drift') {
    const speed = Math.hypot(car.vx, car.vz);
    const slip = speed > 5 ? Math.abs(angleTo(car.heading, Math.atan2(car.vz, car.vx))) : 0;
    if (inside && slip > CHASE.driftSlip) c.fill += dt / CHASE.driftFill;
    else if (!inside) c.fill = Math.max(0, c.fill - CHASE.drain * dt);
  } else if (c.kind === 'smash') {
    for (const k of c.crates)
      if (!k.hit && Math.hypot(car.x - k.x, car.z - k.z) < CHASE.crateHit) {
        k.hit = true;
        alert(run);
        run.events.push({ type: 'crate', x: k.x, z: k.z });
      }
    c.fill = c.crates.filter((k) => k.hit).length / c.crates.length;
  } else {
    if (d < CHASE.grabHit) c.fill = 1;
    else if ((c.timeLeft -= dt) <= 0) {
      // Got away: no cash, a new checkpoint somewhere else.
      run.events.push({ type: 'cpMissed' });
      run.checkpoint = null;
      return;
    }
  }
  if (c.fill < 1) return;
  const cash = Math.round((CHASE.cash + CHASE.cashGrow * run.checkpoints) * (c.kind === 'grab' ? CHASE.grabBonus : 1));
  run.cash += cash;
  run.xp += XP.rob;
  run.checkpoints++;
  run.heat += CHASE.checkpointHeat;
  updateStars(run);
  run.events.push({ type: 'checkpoint', x: c.x, z: c.z, cash });
  run.lastKind = c.kind;
  run.kindsDone[c.kind]++;
  run.checkpoint = null;
}

/** Puts out the next checkpoint: the first is always a plain park; then a random kind, never the same twice running. */
function newCheckpoint(run: Run): void {
  const car = run.car;
  let kind: CheckpointKind = 'park';
  if (run.checkpoints > 0) {
    const options = (Object.entries(CHASE.kinds) as [CheckpointKind, number][]).filter(([k]) => k !== run.lastKind);
    let roll = run.rng() * options.reduce((a, [, w]) => a + w, 0);
    kind = options[options.length - 1][0];
    for (const [k, w] of options) if ((roll -= w) < 0) { kind = k; break; }
  }
  const r = kind === 'drift' ? CHASE.driftRadius : kind === 'smash' ? CHASE.smashRadius : kind === 'grab' ? CHASE.grabHit : CHASE.radius;
  // Anywhere ahead-ish: the rocks and trees in the area are cleared below (and kept out of chunks made later; see
  // `world.ts`), so there's no need to hunt for an empty spot. That hunt used to miss: checkpoints sit 100-170 m away,
  // often in chunks not made yet, so the spot looked empty and rocks appeared inside it when the chunk was made.
  const dist = CHASE.near + run.rng() * (CHASE.far - CHASE.near);
  const a = car.heading + (run.rng() * 2 - 1) * 2;
  const at = { x: car.x + Math.cos(a) * dist, z: car.z + Math.sin(a) * dist };
  const crates: Checkpoint['crates'] = [];
  if (kind === 'smash')
    for (let i = 0; i < CHASE.crates; i++) {
      const ca = (i / CHASE.crates) * Math.PI * 2 + run.rng() * 0.8;
      const rr = r * (0.25 + run.rng() * 0.5);
      crates.push({ x: at.x + Math.cos(ca) * rr, z: at.z + Math.sin(ca) * rr, hit: false });
    }
  const timeLeft = (dist / CAR.speed) * CHASE.grabTime + CHASE.grabSpare;
  run.checkpoint = { kind, x: at.x, z: at.z, r, fill: 0, crates, timeLeft };
  if (clearCheckpoint(run)) run.chunkVersion++;
  run.events.push({ type: 'cpNew', kind });
}
