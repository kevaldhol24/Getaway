import type { Run } from './state';
import { MISSIONS } from './Tuning';
import { mulberry32 } from '../util/rng';

export type MissionKind = keyof typeof MISSIONS;
export interface Mission {
  kind: MissionKind;
  goal: number;
  progress: number;
  reward: number;
}

/** What the mission asks, in words. */
export function missionText(m: Mission): string {
  switch (m.kind) {
    case 'takedowns': return `Wreck ${m.goal} police`;
    case 'checkpoints': return `Clear ${m.goal} checkpoints`;
    case 'drift': return `Clear ${m.goal} drift zones`;
    case 'smash': return `Clear ${m.goal} smash checkpoints`;
    case 'grab': return `Grab ${m.goal} cash bags`;
    case 'stars': return `Reach ${m.goal} stars in one run`;
    case 'survive': return `Survive ${m.goal} s in one run`;
    case 'combo': return `Get a x${m.goal} combo`;
    case 'cash': return `Bank $${m.goal} in one run`;
  }
}

/** A new mission of a kind not already on the list; harder every three missions done. Seeded by how many are done. */
export function newMission(taken: MissionKind[], done: number): Mission {
  const rng = mulberry32(0x5eed + done * 7919);
  const kinds = (Object.keys(MISSIONS) as MissionKind[]).filter((k) => !taken.includes(k));
  const kind = kinds[Math.floor(rng() * kinds.length)];
  const tier = Math.min(MISSIONS[kind].goals.length - 1, Math.floor(done / 3));
  return { kind, goal: MISSIONS[kind].goals[tier], progress: 0, reward: MISSIONS[kind].reward * (tier + 1) };
}

/** How far a finished run got on each kind. */
function valueOf(run: Run, kind: MissionKind): number {
  switch (kind) {
    case 'takedowns': return run.takedowns;
    case 'checkpoints': return run.checkpoints;
    case 'drift': case 'smash': case 'grab': return run.kindsDone[kind];
    case 'stars': return run.maxStars;
    case 'survive': return Math.floor(run.time);
    case 'combo': return run.bestCombo;
    case 'cash': return run.cash;
  }
}

/**
 * Counts a finished run towards the missions. Returns the ones this run finished; done ones stay on the list (and stop
 * counting) until claimed in the garage.
 */
export function countRun(missions: Mission[], run: Run): Mission[] {
  const done: Mission[] = [];
  for (const m of missions) {
    if (m.progress >= m.goal) continue; // done already, waiting to be claimed
    const v = valueOf(run, m.kind);
    m.progress = MISSIONS[m.kind].perRun ? Math.max(m.progress, v) : m.progress + v;
    if (m.progress >= m.goal) done.push(m);
  }
  return done;
}
