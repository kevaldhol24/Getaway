import type { Run } from '../sim/state';
import type { View } from '../world/View';
import type { ArrowKind, Glow, Hud } from './Hud';

/** Margin (px) between an edge arrow and the screen edge. */
const MARGIN = 26;
/** Arrows keep clear of the top corners' HUD (health, stars, clock, goal chip): this much of the height, at most px. */
const TOP_BAND = 0.27;
const TOP_MAX = 104;
/** Nor sit on the Turbo buttons (both bottom corners): its width and height plus room, in px. */
const TURBO_W = 130;
const TURBO_H = 200;
/** Chasers further than this (m) get no glow: only the ones about to reach you. */
const POLICE_RANGE = 75;
/** Glow strength of the furthest chaser in range (the nearest is 1). */
const GLOW_MIN = 0.35;
/** Siren flashes a second (red/blue swaps). */
const SIREN_HZ = 4;
/** The checkpoint distance floats this far (m) from the car, past the arrow on the ground. */
const DIST_AT = 8;

type Kind = ArrowKind;

/**
 * What's off screen: chasers coming at you light the screen edge red and blue (no arrows, v0.25.0), loot and
 * power-ups get arrows. The checkpoint has the arrow on the ground by the car; its distance floats beside it.
 */
export function edgeArrows(run: Run, view: View, hud: Hud, time: number): void {
  const w = innerWidth;
  const h = innerHeight;
  const cx = w / 2;
  const cy = h / 2;
  /** Where the line from the middle towards a point off screen meets the edge (top kept clear if `band`). */
  const edge = (x: number, z: number, band: boolean) => {
    const p = view.project(x, z, w, h);
    if (p.on) return null;
    let dx = p.x - cx;
    let dy = p.y - cy;
    if (p.behind) { dx = -dx; dy = -dy; }
    const m = band ? MARGIN : 0;
    const top = band ? Math.min(TOP_MAX, h * TOP_BAND) : 0;
    const kx = (dx >= 0 ? w - m - cx : cx - m) / Math.abs(dx || 1e-3);
    const ky = (dy >= 0 ? h - m - cy : cy - top) / Math.abs(dy || 1e-3);
    const k = Math.min(kx, ky);
    return { x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx) };
  };

  const list: { x: number; y: number; angle: number; kind: Kind }[] = [];
  const add = (x: number, z: number, kind: Kind) => {
    const e = edge(x, z, true);
    if (!e) return;
    if ((e.x > w - TURBO_W || e.x < TURBO_W) && e.y > h - TURBO_H) e.y = h - TURBO_H;
    list.push({ ...e, kind });
  };
  for (const l of run.loot) add(l.x, l.z, 'loot');
  for (const u of run.powerups) add(u.x, u.z, u.kind);
  hud.setArrows(list);

  const car = run.car;
  const glows: Glow[] = [];
  const flash = Math.floor(time * SIREN_HZ);
  run.police.forEach((p, i) => {
    if (p.role !== 'chase' || p.wreck > 0) return;
    const d = Math.hypot(p.x - car.x, p.z - car.z);
    if (d >= POLICE_RANGE) return;
    const e = edge(p.x, p.z, false);
    if (e) glows.push({ x: e.x, y: e.y, side: Math.abs(e.x - cx) > w / 2 - 1 && Math.abs(e.y - cy) < h / 2 - 1, red: (flash + i) % 2 === 0, strength: GLOW_MIN + (1 - GLOW_MIN) * (1 - d / POLICE_RANGE) });
  });
  hud.setGlows(glows);

  const c = run.checkpoint;
  const d = c ? Math.hypot(c.x - car.x, c.z - car.z) : 0;
  if (c && d > c.r && run.mode === 'playing') {
    const a = Math.atan2(c.z - car.z, c.x - car.x);
    const p = view.project(car.x + Math.cos(a) * DIST_AT, car.z + Math.sin(a) * DIST_AT, w, h);
    hud.setGoalDist(p.x, p.y, `${c.kind.toUpperCase()} · ${Math.round(d)} m`);
  } else hud.setGoalDist(0, 0, null);
}
