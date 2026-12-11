/**
 * The sounds of a run, read from the sim each frame (the sim never knows about audio): your engine, tyres and turbo,
 * the nearest police sirens, the helicopter, and a one-shot for each sim event. Sounds away from your car are quieter
 * and panned to the side of the screen they're on.
 */
import type { Run, SimEvent } from '../sim/state';
import { CARS, type CarId } from '../sim/Tuning';
import type { LoopHandle, Sound } from './Sound';

/** Levels and ranges (on the sound bus, under the player's Sound volume). */
export const SFX = {
  /** Distance (m) at which a sound away from you is at half volume, and how far the pan reaches full side. */
  half: 28,
  panReach: 30,
  engine: { base: 0.16, perSpeed: 0.12, top: 28, gears: 3 },
  screech: { level: 0.42, minSlip: 0.14, fullSlip: 0.5, minSpeed: 6 },
  turbo: 0.3,
  /** Sirens: level at the car, half-volume distance (m), and a faint far-off level while you're wanted. */
  siren: { level: 0.32, half: 22, far: 0.035 },
  rotor: { level: 0.5, half: 30 },
};

/**
 * Which recorded engine each car gets (tools/import-sounds.py): light, quick cars the bright one, heavy ones the deep
 * one, the rest the middle one.
 */
function engineFor(id: CarId): string {
  const c = CARS[id];
  if (c.mass >= 1.35) return 'engine4';
  if (c.mass < 0.9 || c.speed >= 1.15) return 'engine1';
  return 'engine2';
}
/** Power-ups share one sound at different pitches. */
const POWER_RATE = { repair: 1, boost: 1.15, shield: 0.9, star: 0.8 } as const;

export class RunSounds {
  private loops: Partial<Record<'engine' | 'screech' | 'turbo' | 'siren' | 'siren2' | 'rotor', LoopHandle>> = {};

  private car: CarId = 'getaway';
  /** Police radio lines are told every event too. */
  onEvent: (ev: SimEvent) => void = () => {};

  constructor(private s: Sound) {}

  /** A run starts (or comes back from pause): the car's loops start, silent until the first update. */
  start(car: CarId = this.car): void {
    this.car = car;
    this.stop(0.05);
    for (const name of ['engine', 'screech', 'turbo', 'rotor'] as const) {
      const h = this.s.loop(name === 'engine' ? engineFor(car) : name, 'sfx');
      if (h) this.loops[name] = h;
    }
    const a = this.s.loop('siren', 'siren');
    // The second siren starts half way through its wail, so two cars never wail in step.
    const b = this.s.loop('siren', 'siren', this.s.now + 4.7);
    if (a) this.loops.siren = a;
    if (b) this.loops.siren2 = b;
  }

  stop(fade = 0.3): void {
    for (const h of Object.values(this.loops)) h?.stop(fade);
    this.loops = {};
  }

  /** Per frame while playing: loops follow the car and the police; then the frame's events. */
  update(run: Run, rotate: boolean): void {
    if (!this.loops.engine && this.s.has(engineFor(run.loadout.carId))) this.start(run.loadout.carId);
    const car = run.car;
    const speed = Math.hypot(car.vx, car.vz);
    // Screen-right of the car (for panning): with a turning camera it's the car's right, else +x.
    const rx = rotate ? -Math.sin(car.heading) : 1;
    const rz = rotate ? Math.cos(car.heading) : 0;
    const where = (x: number, z: number) => {
      const dx = x - car.x, dz = z - car.z;
      const d = Math.hypot(dx, dz);
      return { att: 1 / (1 + (d / SFX.half) ** 2), pan: Math.max(-1, Math.min(1, (dx * rx + dz * rz) / SFX.panReach)) * 0.8, d };
    };

    // Engine: pitch climbs through a few pretend gears; turbo pushes it up.
    const boosting = run.freeTurbo > 0 || (run.boost && run.turbo > 0);
    const e = SFX.engine;
    const k = Math.min(1, speed / e.top);
    const gear = Math.min(e.gears - 1, Math.floor(k * e.gears));
    const inGear = k * e.gears - gear;
    const flying = car.y > 0.6 ? 0.15 : 0;
    this.loops.engine?.set(e.base + e.perSpeed * k + (boosting ? 0.05 : 0), 0.62 + 0.24 * gear + 0.42 * inGear + (boosting ? 0.12 : 0) + flying);

    // Tyres: squeal while the car slides sideways (drifts and spins), not in the air.
    const sc = SFX.screech;
    const slip = speed > 1 ? Math.abs(Math.atan2(Math.sin(Math.atan2(car.vz, car.vx) - car.heading), Math.cos(Math.atan2(car.vz, car.vx) - car.heading))) : 0;
    const slide = Math.min(1, Math.max(0, (Math.min(slip, Math.PI - slip) - sc.minSlip) / (sc.fullSlip - sc.minSlip)));
    const fast = Math.min(1, Math.max(0, (speed - sc.minSpeed) / 8));
    this.loops.screech?.set(car.y > 0.3 || run.sink > 0 ? 0 : sc.level * slide * fast, 0.92 + 0.15 * slide);

    this.loops.turbo?.set(boosting ? SFX.turbo : 0, 1 + 0.2 * k);

    // Sirens: the two nearest police after you (wrecks are quiet).
    const near = run.police
      .filter((p) => p.wreck <= 0 && p.stun <= 0 && (p.role === 'chase' || p.role === 'guard'))
      .map((p) => ({ p, d: Math.hypot(p.x - car.x, p.z - car.z) }))
      .sort((a, b) => a.d - b.d);
    const sirenAt = (i: number) => {
      const n = near[i];
      if (!n) return { g: run.stars > 0 && i === 0 ? SFX.siren.far : 0, pan: 0 };
      const w = where(n.p.x, n.p.z);
      return { g: Math.max(SFX.siren.far, SFX.siren.level / (1 + (n.d / SFX.siren.half) ** 2)), pan: w.pan };
    };
    const s1 = sirenAt(0), s2 = sirenAt(1);
    this.loops.siren?.set(s1.g, 1, s1.pan);
    this.loops.siren2?.set(s2.g * 0.8, 1.06, s2.pan);

    if (run.heli) {
      const w = where(run.heli.x, run.heli.z);
      this.loops.rotor?.set(SFX.rotor.level / (1 + (w.d / SFX.rotor.half) ** 2), 1, w.pan);
    } else this.loops.rotor?.set(0);

    let crashed = false;
    for (const ev of run.events) {
      crashed = this.event(ev, where, crashed) || crashed;
      this.onEvent(ev);
    }
  }

  /** One sim event → its sound. Returns true for a crash (so a damage hit in the same frame doesn't play twice). */
  private event(ev: SimEvent, where: (x: number, z: number) => { att: number; pan: number; d: number }, crashed: boolean): boolean {
    const s = this.s;
    const vary = () => 0.94 + Math.random() * 0.12;
    switch (ev.type) {
      case 'crash': {
        const w = where(ev.x, ev.z);
        if (w.d < 5) s.play('crash', 0.85, w.pan, vary());
        else s.play('knock', 0.9 * w.att, w.pan, vary());
        return true;
      }
      case 'hit':
        if (!crashed && (ev.source === 'ram' || ev.source === 'roadblock' || ev.source === 'obstacle')) s.play('knock', Math.min(1, 0.4 + ev.amount / 30), 0, vary());
        return false;
      case 'takedown': {
        const w = where(ev.x, ev.z);
        s.play('takedown', Math.max(0.5, w.att), w.pan, vary());
        if (ev.cash > 0) s.play('buy', 0.5, 0, 1, 0.25);
        return true;
      }
      case 'wreck': {
        const w = where(ev.x, ev.z);
        s.play('takedown', 0.6 * w.att, w.pan, 0.85 * vary());
        return true;
      }
      case 'splash': {
        const w = where(ev.x, ev.z);
        s.play('splash', Math.max(0.15, w.att), w.pan, vary());
        break;
      }
      case 'blast': {
        const w = where(ev.x, ev.z);
        s.play('boom', Math.max(0.3, w.att), w.pan, vary());
        break;
      }
      case 'spikes': s.play('spikes', 0.9); break;
      case 'star': if (ev.up && ev.stars > 0) s.play('starUp', 0.7); else if (!ev.up) s.play('starDown', 0.6); break;
      case 'checkpoint': s.play('confirm', 0.8); s.play('buy', 0.6, 0, 1, 0.2); break;
      case 'cpNew': s.play('cpNew', 0.55); break;
      case 'cpMissed': s.play('cpMissed', 0.7); break;
      case 'crate': {
        const w = where(ev.x, ev.z);
        s.play('crate', 0.8 * Math.max(0.4, w.att), w.pan, vary());
        break;
      }
      case 'busted': s.play('busted', 0.9); break;
      case 'power': s.play('power', 0.8, 0, POWER_RATE[ev.kind]); break;
      case 'blocked': s.play('blocked', 0.75, 0, vary()); break;
      case 'bump': s.play('bump', 0.25 + 0.45 * ev.k, 0, vary()); break;
      case 'jump': s.play('jump', 0.7); break;
      case 'shot': s.play('shot', 0.4, 0, vary()); break;
      default: break;
    }
    return false;
  }
}
