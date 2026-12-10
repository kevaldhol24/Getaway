/**
 * Car-shaped collisions and crash physics.
 *
 * Every car is a capsule: a segment along its length with rounded ends (`SHAPE`), close to the box the model is drawn
 * as, so cars touch at their bodies instead of sinking into each other (the old 1.1 m circles let a 3.6 m car's nose
 * sink ~1.5 m into another). Hits are rigid-body impulses: pushed apart fully, momentum swapped by mass with some
 * bounce, a hit off the middle sets the car spinning (torque), and a big enough hit throws it into the air.
 */
import { CRASH_PHYSICS as K, WORLDS, type WorldId } from './Tuning';

export interface Shape { half: number; r: number }

/** Half the straight part of each car, and the rounded ends' radius (cars are 3.6-3.9 m long, 1.95 m wide). */
export const SHAPE: Record<'player' | 'patrol' | 'interceptor' | 'van', Shape> = {
  player: { half: 0.85, r: 0.95 },
  patrol: { half: 0.85, r: 0.95 },
  interceptor: { half: 1.0, r: 0.95 },
  van: { half: 1.25, r: 1.1 },
};

export interface Body {
  x: number;
  z: number;
  heading: number;
  vx: number;
  vz: number;
  /** Height and vertical speed (thrown by a hit). */
  y: number;
  vy: number;
  spin: number;
  spinRate: number;
}

export interface Contact {
  /** Normal from a to b, how deep they overlap, and where they touch. */
  nx: number;
  nz: number;
  depth: number;
  px: number;
  pz: number;
}

/** Where two capsules overlap, or null. */
export function contact(a: Body, sa: Shape, b: Body, sb: Shape): Contact | null {
  const ax = Math.cos(a.heading) * sa.half, az = Math.sin(a.heading) * sa.half;
  const bx = Math.cos(b.heading) * sb.half, bz = Math.sin(b.heading) * sb.half;
  const [s, t] = closest(a.x - ax, a.z - az, 2 * ax, 2 * az, b.x - bx, b.z - bz, 2 * bx, 2 * bz);
  const cax = a.x - ax + 2 * ax * s, caz = a.z - az + 2 * az * s;
  const cbx = b.x - bx + 2 * bx * t, cbz = b.z - bz + 2 * bz * t;
  let dx = cbx - cax, dz = cbz - caz;
  let d = Math.hypot(dx, dz);
  const min = sa.r + sb.r;
  if (d >= min) return null;
  if (d < 1e-4) {
    dx = b.x - a.x; dz = b.z - a.z; d = Math.hypot(dx, dz);
    if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
  }
  const nx = dx / d, nz = dz / d;
  return { nx, nz, depth: min - Math.min(d, min), px: cax + nx * sa.r, pz: caz + nz * sa.r };
}

/** Where a capsule overlaps a circle (an obstacle); normal from the circle to the car. */
export function contactCircle(a: Body, sa: Shape, ox: number, oz: number, or: number): Contact | null {
  const ax = Math.cos(a.heading) * sa.half, az = Math.sin(a.heading) * sa.half;
  const s = clamp01(((ox - (a.x - ax)) * 2 * ax + (oz - (a.z - az)) * 2 * az) / (4 * sa.half * sa.half || 1));
  const cx = a.x - ax + 2 * ax * s, cz = a.z - az + 2 * az * s;
  const dx = cx - ox, dz = cz - oz;
  const d = Math.hypot(dx, dz);
  const min = sa.r + or;
  if (d >= min || d < 1e-4) return null;
  return { nx: dx / d, nz: dz / d, depth: min - d, px: ox + (dx / d) * or, pz: oz + (dz / d) * or };
}

export interface Hit {
  /** Closing speed along the normal before the hit (m/s), and the speed change each body got. */
  closing: number;
  dva: number;
  dvb: number;
}

/**
 * Resolves a contact between two moving bodies: pushes them apart by mass, then an impulse with bounce `e`. A hit
 * off-centre spins the bodies; a hard one lifts them. `ma`/`mb` = Infinity for something that doesn't move.
 */
export function resolve(a: Body, sa: Shape, ma: number, b: Body, sb: Shape, mb: number, c: Contact, e: number): Hit {
  const wa = 1 / ma, wb = 1 / mb;
  const share = c.depth / (wa + wb);
  a.x -= c.nx * share * wa; a.z -= c.nz * share * wa;
  b.x += c.nx * share * wb; b.z += c.nz * share * wb;
  const closing = (a.vx - b.vx) * c.nx + (a.vz - b.vz) * c.nz;
  if (closing <= 0) return { closing: 0, dva: 0, dvb: 0 };
  // Lever arms (contact point from each centre) across the normal: an off-centre hit turns the car.
  const ra = (c.px - a.x) * c.nz - (c.pz - a.z) * c.nx;
  const rb = (c.px - b.x) * c.nz - (c.pz - b.z) * c.nx;
  const ia = inertia(sa, ma), ib = inertia(sb, mb);
  const j = ((1 + e) * closing) / (wa + wb + (ra * ra) / ia + (rb * rb) / ib);
  a.vx -= c.nx * j * wa; a.vz -= c.nz * j * wa;
  b.vx += c.nx * j * wb; b.vz += c.nz * j * wb;
  knock(a, (-ra * j) / ia, j * wa);
  knock(b, (rb * j) / ib, j * wb);
  return { closing, dva: j * wa, dvb: j * wb };
}

/**
 * The world's gravity and lift (WORLDS: the Moon floats cars). Set once per step by `worldPhysics` so the crash code
 * below needn't pass the run around; every run steps alone, so this is safe and stays deterministic.
 */
const phys = { gravity: 1, lift: 1 };
export function worldPhysics(world: WorldId | undefined): void {
  const w = WORLDS[world ?? 'grass'];
  phys.gravity = w.gravity;
  phys.lift = w.lift;
}

/** After a hit: spin from the torque, and up into the air if the speed change was big. */
function knock(o: Body, dw: number, dv: number): void {
  if (!isFinite(dv) || dv === 0) return;
  const w = Math.max(-K.maxSpin, Math.min(K.maxSpin, dw * K.spinGain));
  if (Math.abs(w) > K.spinFrom || dv > K.loseControlAt) {
    o.spinRate = Math.abs(w) > K.spinFrom ? w : o.spinRate || (dw < 0 ? -1 : 1) * K.spinFrom;
    o.spin = Math.max(o.spin, Math.min(K.spinMax, K.spinBase + dv * K.spinPerSpeed));
  }
  const from = K.liftFrom / phys.lift;
  if (dv > from) o.vy = Math.max(o.vy, Math.min(K.liftMax * Math.min(phys.lift, 1.2), (dv - from) * K.liftPerSpeed * phys.lift));
}

/**
 * A car with no grip (spun out by a hit): the tyres scrub, sideways much harder than along the car, so a car knocked
 * backwards slows and slides instead of being turned round by magic. In the air, nothing slows it.
 */
export function skid(o: Body, dt: number): void {
  o.heading += o.spinRate * dt;
  o.spinRate *= Math.max(0, 1 - K.spinDamp * dt);
  if (o.y > 0) return;
  const fx = Math.cos(o.heading), fz = Math.sin(o.heading);
  let along = o.vx * fx + o.vz * fz;
  let side = -o.vx * fz + o.vz * fx;
  along = toward0(along, K.rollFriction * dt);
  side = toward0(side, K.sideFriction * dt);
  o.vx = fx * along - fz * side;
  o.vz = fz * along + fx * side;
}

/** Height: up and back down; a hard landing kills a little speed. Returns true on landing. */
export function fall(o: Body, dt: number): boolean {
  if (o.y <= 0 && o.vy <= 0) return false;
  o.vy -= K.gravity * phys.gravity * dt;
  o.y += o.vy * dt;
  if (o.y > 0) return false;
  o.y = 0;
  o.vy = 0;
  o.vx *= K.landKeep;
  o.vz *= K.landKeep;
  return true;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const toward0 = (v: number, by: number) => (v > by ? v - by : v < -by ? v + by : 0);
/** A capsule's turning inertia, as a box of its length and width. */
const inertia = (s: Shape, m: number) => (m * ((2 * (s.half + s.r)) ** 2 + (2 * s.r) ** 2)) / 12;

/** Closest points of segments p + s*d1 and q + t*d2 (s, t in 0..1). */
function closest(px: number, pz: number, d1x: number, d1z: number, qx: number, qz: number, d2x: number, d2z: number): [number, number] {
  const rx = px - qx, rz = pz - qz;
  const a = d1x * d1x + d1z * d1z, e = d2x * d2x + d2z * d2z, f = d2x * rx + d2z * rz;
  const c = d1x * rx + d1z * rz, b = d1x * d2x + d1z * d2z;
  const den = a * e - b * b;
  let s = den > 1e-8 ? clamp01((b * f - c * e) / den) : 0;
  let t = (b * s + f) / e;
  if (t < 0) { t = 0; s = clamp01(-c / a); } else if (t > 1) { t = 1; s = clamp01((b - c) / a); }
  return [s, t];
}
