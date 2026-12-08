/** Chase-mode checkpoints: the four kinds (park, drift, smash, grab), filling them, and placing the next one. */
import { CAR, CARS, CHASE, CRASH_PHYSICS as CP, TERRAIN, XP } from './Tuning';
import { inWater } from './terrain';
import { contactCircle, resolve } from './collide';
import { carShape } from './common';
import { alert, updateStars } from './heat';
import { angleTo, still } from './motion';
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
  } else if (c.kind === 'smash') smashPile(run, c, dt);
  else {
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
  run.xp += XP.checkpoint + XP.checkpointPerStar * run.stars;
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
  let dist = 0;
  let at = { x: 0, z: 0 };
  // Hills and lakes: a few tries for a spot out of the water (off, the first try always stands).
  for (let tries = 0; tries < TERRAIN.dryTries; tries++) {
    dist = CHASE.near + run.rng() * (CHASE.far - CHASE.near);
    const a = car.heading + (run.rng() * 2 - 1) * 2;
    at = { x: car.x + Math.cos(a) * dist, z: car.z + Math.sin(a) * dist };
    if (!inWater(run, at.x, at.z)) break;
  }
  const crates = kind === 'smash' ? pile(at.x, at.z, run.rng() * Math.PI * 2) : [];
  const timeLeft = (dist / CAR.speed) * CHASE.grabTime + CHASE.grabSpare;
  run.checkpoint = { kind, x: at.x, z: at.z, r, fill: 0, crates, timeLeft, cool: 0 };
  if (clearCheckpoint(run)) run.chunkVersion++;
  run.events.push({ type: 'cpNew', kind });
}

/** Centre-to-centre spacing of the pile's boxes: a 3 x 3 layer, a 2 x 2 layer on it, one box on top (14 boxes). */
const GAP = CHASE.pileBox * 1.06;

/** The boxes of a smash pile at (x, z), turned by `rot`, bottom layer first. */
function pile(x: number, z: number, rot: number): Checkpoint['crates'] {
  const out: Checkpoint['crates'] = [];
  const cos = Math.cos(rot), sin = Math.sin(rot);
  [3, 2, 1].forEach((n, layer) => {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const u = (i - (n - 1) / 2) * GAP;
        const v = (j - (n - 1) / 2) * GAP;
        out.push({ x: x + u * cos - v * sin, z: z + u * sin + v * cos, y: layer * CHASE.pileBox, rot, hit: false });
      }
  });
  return out;
}

/**
 * Smash: ramming the pile. How hard you hit it (closing speed) sets how much comes off; a hard enough hit collapses it
 * and you drive straight through. Otherwise the pile is solid and you bounce off, without damage.
 */
function smashPile(run: Run, c: Checkpoint, dt: number): void {
  const car = run.car;
  c.cool = Math.max(0, c.cool - dt);
  if (car.y > 1.2) return; // flying over
  const hit = contactCircle(car, carShape(run), c.x, c.z, CHASE.pileRadius);
  if (!hit) return;
  // The contact normal points from the pile to the car: closing speed is the car's speed against it.
  const closing = -(car.vx * hit.nx + car.vz * hit.nz);
  if (closing > CHASE.pileFrom && c.cool <= 0) {
    c.cool = CHASE.pileCool;
    alert(run);
    c.fill = Math.min(1, c.fill + Math.max(CHASE.pileMin, closing / CHASE.pileFull));
    // Knock boxes off from the top down, as many as the damage so far.
    const down = c.fill >= 1 ? c.crates.length : Math.floor(c.fill * c.crates.length);
    for (let i = c.crates.length - 1, n = c.crates.filter((k) => k.hit).length; i >= 0 && n < down; i--) {
      const k = c.crates[i];
      if (k.hit) continue;
      k.hit = true;
      n++;
      run.events.push({ type: 'crate', x: k.x, z: k.z });
    }
    if (c.fill >= 1) return; // collapsed: drive on through
  }
  resolve(still(c.x, c.z), { half: 0, r: CHASE.pileRadius }, Infinity, car, carShape(run), CP.playerMass * CARS[run.loadout.carId].mass, hit, CP.wallBounce);
}
