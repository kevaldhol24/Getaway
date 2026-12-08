/** Car movement maths shared by your car and the police: headings, grip driving, drift sliding, braking. */
import type { Body } from './collide';

export const fwdX = (h: number) => Math.cos(h);

export const fwdZ = (h: number) => Math.sin(h);

/** Shortest signed angle from a to b. */
export const angleTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** Turns velocity towards the heading (grip) and speeds up or slows down towards `top`. */
export function drive(o: { heading: number; vx: number; vz: number }, top: number, accel: number, grip: number, dt: number): void {
  const speed = Math.hypot(o.vx, o.vz);
  const fx = fwdX(o.heading);
  const fz = fwdZ(o.heading);
  const k = Math.min(1, grip * dt);
  let vx = o.vx + (fx * speed - o.vx) * k;
  let vz = o.vz + (fz * speed - o.vz) * k;
  const s = Math.hypot(vx, vz);
  const want = s < top ? Math.min(top, s + accel * dt) : Math.max(top, s - accel * 1.5 * dt);
  if (s > 1e-3) {
    vx *= want / s;
    vz *= want / s;
  } else {
    vx = fx * want;
    vz = fz * want;
  }
  o.vx = vx;
  o.vz = vz;
}

/**
 * Drift handling: swings the direction of travel round towards the nose (by `grip` per second, as an angle, so the
 * speed is kept through the slide), then speeds up or slows down towards `top`.
 */
export function slide(o: { heading: number; vx: number; vz: number }, top: number, accel: number, grip: number, dt: number): void {
  let speed = Math.hypot(o.vx, o.vz);
  const dir = speed > 0.5 ? Math.atan2(o.vz, o.vx) : o.heading;
  const next = dir + angleTo(dir, o.heading) * Math.min(1, grip * dt);
  speed = speed < top ? Math.min(top, speed + accel * dt) : Math.max(top, speed - accel * 1.5 * dt);
  o.vx = Math.cos(next) * speed;
  o.vz = Math.sin(next) * speed;
}

export function slowDown(p: { vx: number; vz: number }, rate: number, dt: number): void {
  const s = Math.hypot(p.vx, p.vz);
  if (s < 1e-3) return;
  const k = Math.max(0, s - rate * dt) / s;
  p.vx *= k;
  p.vz *= k;
}

/** A still thing to bump into (rocks, trees, a parked roadblock car). */
export const still = (x: number, z: number, heading = 0): Body => ({ x, z, heading, vx: 0, vz: 0, y: 0, vy: 0, spin: 0, spinRate: 0 });
