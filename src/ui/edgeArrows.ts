import type { Run } from '../sim/state';
import type { View } from '../world/View';
import type { ArrowKind, Hud } from './Hud';

/** Margin (px) between an edge arrow and the screen edge. */
const MARGIN = 26;
/** Arrows keep clear of the top HUD band (health, stars, goal chip): this much of the screen height, at most 104 px. */
const TOP_BAND = 0.27;
const TOP_MAX = 104;
/** Nor sit on the Turbo button (bottom middle): half its width plus room, and its height plus room, in px. */
const TURBO_HALF_W = 70;
const TURBO_H = 118;
/** Chasers further than this (m) get no arrow: only the ones about to reach you. */
const POLICE_RANGE = 75;

type Kind = ArrowKind;

/** Arrows at the screen edge for the checkpoint, power-ups, loot and nearby chasers out of view. */
export function edgeArrows(run: Run, view: View, hud: Hud): void {
  const w = innerWidth;
  const h = innerHeight;
  const cx = w / 2;
  const cy = h / 2;
  const list: { x: number; y: number; angle: number; kind: Kind }[] = [];
  const add = (x: number, z: number, kind: Kind) => {
    const p = view.project(x, z, w, h);
    if (p.on) return;
    let dx = p.x - cx;
    let dy = p.y - cy;
    if (p.behind) { dx = -dx; dy = -dy; }
    const top = Math.min(TOP_MAX, h * TOP_BAND);
    const kx = (dx >= 0 ? w - MARGIN - cx : cx - MARGIN) / Math.abs(dx || 1e-3);
    const ky = (dy >= 0 ? h - MARGIN - cy : cy - top) / Math.abs(dy || 1e-3);
    const k = Math.min(kx, ky);
    const ax = cx + dx * k;
    let ay = cy + dy * k;
    if (Math.abs(ax - cx) < TURBO_HALF_W && ay > h - TURBO_H) ay = h - TURBO_H;
    list.push({ x: ax, y: ay, angle: Math.atan2(dy, dx), kind });
  };
  const car = run.car;
  for (const p of run.police) if (p.role === 'chase' && p.wreck <= 0 && Math.hypot(p.x - car.x, p.z - car.z) < POLICE_RANGE) add(p.x, p.z, 'police');
  for (const l of run.loot) add(l.x, l.z, 'loot');
  for (const u of run.powerups) add(u.x, u.z, u.kind);
  if (run.checkpoint) add(run.checkpoint.x, run.checkpoint.z, 'cp');
  hud.setArrows(list);
}
