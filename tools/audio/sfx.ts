/**
 * Every sound effect, made in code. One-shots return a mono buffer; loops (engine, tyres, siren, rotor, turbo) are
 * made periodic so they loop without a click (src/audio/ plays them and moves their pitch and volume live).
 */
import { SR, adsr, biquad, buf, decay, drive, hz, mixIn, mul, noise, normalize, osc, rngOf, scale, trim, type Buf } from './dsp';

const R = rngOf(777);

// ---------- building blocks ----------

const thump = (f0: number, f1: number, len: number, t: number) => mul(osc(len, (x) => f1 + (f0 - f1) * Math.exp(-x * 30), 'sine'), decay(len, t));
const burst = (len: number, type: 'lp' | 'hp' | 'bp', f: number | ((t: number) => number), t: number, q = 0.7) => mul(biquad(noise(len, R), type, f, q), decay(len, t));

/** Metal: a few inharmonic rings that die fast. */
function metal(base: number, len: number, t: number): Buf {
  const out = buf(len);
  for (const r of [1, 1.69, 2.53, 3.64, 5.4]) mixIn(out, mul(osc(len, base * r * (0.97 + R() * 0.06), 'sine', R()), decay(len, t * (0.4 + R() * 0.6))), 0, 0.25);
  return out;
}

/** Bits of debris: small clicks scattered after the hit. */
function debris(len: number, count: number, f = 3000): Buf {
  const out = buf(len);
  for (let i = 0; i < count; i++) {
    const at = Math.round(R() ** 1.6 * (len - 0.05) * SR);
    mixIn(out, burst(0.04, 'bp', f * (0.6 + R() * 0.8), 0.03, 2), at, 0.3 + R() * 0.5);
  }
  return out;
}

/** Glass: bright pings scattered over half a second. */
function glass(len: number, count: number): Buf {
  const out = buf(len);
  for (let i = 0; i < count; i++) {
    const at = Math.round(R() ** 2 * (len - 0.15) * SR);
    mixIn(out, mul(osc(0.12, 3000 + R() * 5000, 'sine', R()), decay(0.12, 0.06 + R() * 0.06)), at, 0.12 + R() * 0.12);
  }
  mixIn(out, burst(len, 'hp', 6000, len * 0.6), 0, 0.25);
  return out;
}

const notes = (list: [string, number, number][], voice: (f: number, len: number) => Buf, total: number): Buf => {
  const out = buf(total);
  for (const [n, at, len] of list) mixIn(out, voice(hz(n), len), Math.round(at * SR));
  return out;
};
const chime = (f: number, len: number) => {
  const l = len + 0.4;
  const o = osc(l, f, 'sine');
  mixIn(o, osc(l, f * 2, 'sine'), 0, 0.3);
  mixIn(o, osc(l, f * 3.01, 'sine'), 0, 0.12);
  return mul(o, decay(l, 0.5));
};
const squareBlip = (f: number, len: number) => mul(biquad(osc(len + 0.05, f, 'square', 0, 0.3), 'lp', 3500), adsr(len, 0.003, 0.05, 0.6, 0.05));

const done = (b: Buf, peak = 0.9) => trim(normalize(b, peak));

// ---------- one-shots ----------

export const ONE_SHOTS: Record<string, () => Buf> = {
  /** Your car hits something hard (rock, police, roadblock). */
  crash() {
    const len = 0.9;
    const out = buf(len);
    mixIn(out, thump(160, 45, len, 0.35), 0, 1);
    mixIn(out, burst(len, 'lp', (t) => 4000 * Math.exp(-t * 6) + 300, 0.3), 0, 0.8);
    mixIn(out, metal(380, len, 0.5), 0, 0.6);
    mixIn(out, debris(len, 9), Math.round(0.03 * SR), 0.6);
    return done(drive(out, 1.8));
  },
  /** A lighter knock (police hitting each other, small bumps into rocks). */
  knock() {
    const len = 0.45;
    const out = buf(len);
    mixIn(out, thump(130, 55, len, 0.2), 0, 1);
    mixIn(out, burst(len, 'bp', 900, 0.12, 0.8), 0, 0.6);
    mixIn(out, metal(520, len, 0.25), 0, 0.35);
    return done(out, 0.8);
  },
  /** You wrecked a police car: crunch, glass, and a pop. */
  takedown() {
    const len = 1.1;
    const out = buf(len);
    mixIn(out, thump(180, 40, len, 0.45), 0, 1);
    mixIn(out, burst(len, 'lp', (t) => 5000 * Math.exp(-t * 4) + 400, 0.5), 0, 0.9);
    mixIn(out, metal(300, len, 0.7), 0, 0.5);
    mixIn(out, glass(len, 18), Math.round(0.02 * SR), 0.8);
    mixIn(out, debris(len, 14), Math.round(0.05 * SR), 0.5);
    return done(drive(out, 2));
  },
  /** Wooden crates knocked off the pile. */
  crate() {
    const len = 0.45;
    const out = buf(len);
    for (let i = 0; i < 4; i++) {
      const at = Math.round((i * 0.05 + R() * 0.03) * SR);
      mixIn(out, burst(0.12, 'bp', 500 + R() * 500, 0.08, 2.5), at, 0.9);
      mixIn(out, mul(osc(0.15, 180 + R() * 120, 'sine'), decay(0.15, 0.1)), at, 0.5);
    }
    return done(out, 0.8);
  },
  /** Into the water (or lava): a heavy splash with bubbles. */
  splash() {
    const len = 1.3;
    const out = buf(len);
    const n = biquad(noise(len, R), 'lp', (t) => 3500 * Math.exp(-t * 2.5) + 300);
    mixIn(out, mul(n, mul(adsr(0.05, 0.03, 0.02, 1, 0.01), decay(len, 1.1))), 0, 0.2);
    mixIn(out, mul(n, decay(len, 1.0, 0.04)), 0, 0.9);
    for (let i = 0; i < 12; i++) {
      const f0 = 300 + R() * 500;
      mixIn(out, mul(osc(0.08, (t) => f0 * (1 + t * 12), 'sine'), decay(0.08, 0.06)), Math.round((0.15 + R() * 0.9) * SR), 0.25);
    }
    mixIn(out, thump(90, 40, len, 0.3), 0, 0.6);
    return done(out);
  },
  /** A helicopter bomb going off. */
  boom() {
    const len = 1.6;
    const out = buf(len);
    mixIn(out, thump(110, 32, len, 0.9), 0, 1);
    mixIn(out, biquad(mul(noise(len, R), decay(len, 1.3, 0.004)), 'lp', (t) => 2600 * Math.exp(-t * 3) + 150), 0, 1.2);
    mixIn(out, debris(len, 10, 1800), Math.round(0.1 * SR), 0.4);
    return done(drive(out, 2.5));
  },
  /** Tyres over a spike strip: pops and a hiss. */
  spikes() {
    const len = 0.8;
    const out = buf(len);
    for (const at of [0, 0.06]) {
      mixIn(out, burst(0.05, 'hp', 1500, 0.03), Math.round(at * SR), 1);
      mixIn(out, thump(120, 60, 0.15, 0.1), Math.round(at * SR), 0.6);
    }
    mixIn(out, mul(biquad(noise(len, R), 'hp', 4000), mul(adsr(0.1, 0.01, 0.05, 0.8, 0.6), decay(len, 0.8))), Math.round(0.05 * SR), 0.5);
    return done(out, 0.8);
  },
  /** Cash: a coin ding. */
  cash() {
    return done(notes([['B5', 0, 0.06], ['E6', 0.07, 0.3]], (f, l) => mul(osc(l + 0.3, f, 'square', 0, 0.25), decay(l + 0.3, 0.35)), 0.7).map((v) => v * 0.5), 0.7);
  },
  /** Checkpoint done: a bright rising chime. */
  checkpoint() {
    return done(notes([['A5', 0, 0.1], ['C#6', 0.07, 0.1], ['E6', 0.14, 0.1], ['A6', 0.21, 0.5]], chime, 1.3));
  },
  /** A new checkpoint is out. */
  cpNew() {
    return done(notes([['E5', 0, 0.06], ['A5', 0.08, 0.12]], (f, l) => mul(osc(l + 0.2, f, 'sine'), decay(l + 0.2, 0.25)), 0.5), 0.6);
  },
  /** A cash grab got away. */
  cpMissed() {
    const s = (f: number, l: number) => mul(biquad(osc(l + 0.05, f, 'saw'), 'lp', 1200), adsr(l, 0.005, 0.05, 0.7, 0.05));
    return done(notes([['E4', 0, 0.12], ['C4', 0.15, 0.3]], s, 0.6), 0.6);
  },
  /** Power-ups. */
  repair() {
    const out = notes([['E5', 0, 0.08], ['G#5', 0.06, 0.08], ['B5', 0.12, 0.08], ['E6', 0.18, 0.3]], chime, 1);
    mixIn(out, mul(biquad(noise(0.6, R), 'bp', (t) => 2000 + 6000 * t, 3), decay(0.6, 0.5)), 0, 0.2);
    return done(out, 0.8);
  },
  boostPick() {
    const len = 0.7;
    const out = mul(biquad(noise(len, R), 'bp', (t) => 300 + 5000 * (t / len) ** 1.5, 2), adsr(0.5, 0.2, 0.1, 0.8, 0.2));
    mixIn(out, mul(osc(len, (t) => 200 + 900 * t, 'saw'), mul(adsr(0.5, 0.05, 0.2, 0.5, 0.2), decay(len, 0.7))).map((v) => v * 0.15), 0);
    return done(out, 0.8);
  },
  shieldUp() {
    const len = 0.9;
    const out = buf(len);
    for (const [f, d] of [[880, 1], [1320, 1.004], [1760, 0.997]] as const)
      mixIn(out, mul(osc(len, (t) => f * d * (0.8 + 0.25 * Math.min(1, t * 4)), 'sine', R()), adsr(0.5, 0.05, 0.2, 0.6, 0.35)), 0, 0.3);
    mixIn(out, mul(biquad(noise(len, R), 'hp', 5000), adsr(0.3, 0.01, 0.2, 0.3, 0.3)), 0, 0.1);
    return done(out, 0.75);
  },
  /** Star drop power-up (heat falls). */
  starDrop() {
    return done(notes([['E6', 0, 0.08], ['B5', 0.08, 0.08], ['G5', 0.16, 0.08], ['E5', 0.24, 0.3]], chime, 1), 0.75);
  },
  /** The shield stopped a hit. */
  blocked() {
    const len = 0.5;
    const out = mul(osc(len, (t) => 300 + 1500 * Math.exp(-t * 14), 'saw'), decay(len, 0.3));
    mixIn(out, metal(900, len, 0.4), 0, 0.5);
    mixIn(out, burst(0.1, 'hp', 3000, 0.06), 0, 0.4);
    return done(biquad(out, 'lp', 5000), 0.8);
  },
  /** One more star: a dramatic synth hit. */
  starUp() {
    const len = 1.2;
    const out = buf(len);
    for (const n of ['A2', 'E3', 'A3', 'C4']) mixIn(out, biquad(osc(len, hz(n), 'saw', R()), 'lp', (t) => 300 + 3500 * Math.exp(-t * 5), 1.2), 0, 0.3);
    const env = decay(len, 1.0, 0.004);
    const res = mul(out, env);
    mixIn(res, thump(90, 40, len, 0.5), 0, 0.7);
    return done(drive(res, 1.5), 0.85);
  },
  /** Heat cooled by one star. */
  starDown() {
    const s = (f: number, l: number) => mul(osc(l + 0.3, f, 'tri'), decay(l + 0.3, 0.4));
    return done(notes([['E5', 0, 0.1], ['A4', 0.12, 0.3]], s, 0.8), 0.6);
  },
  /** Busted: the run is over. A low falling sting. */
  busted() {
    const len = 2.2;
    const out = buf(len);
    for (const [n, k] of [['A2', 1], ['E3', 0.7], ['A3', 0.5]] as const)
      mixIn(out, biquad(osc(len, (t) => hz(n) * (1 - 0.25 * Math.min(1, t / 1.6)), 'saw', R()), 'lp', (t) => 2400 * Math.exp(-t * 2) + 200, 1.1), 0, 0.3 * k);
    const res = mul(out, adsr(1.6, 0.01, 0.3, 0.7, 0.6));
    mixIn(res, thump(70, 30, len, 1.0), 0, 0.8);
    return done(drive(res, 1.4), 0.85);
  },
  /** Over a pebble. */
  bump() {
    const len = 0.15;
    const out = thump(110, 60, len, 0.1);
    mixIn(out, burst(0.08, 'bp', 1800, 0.05, 1.2), 0, 0.4);
    return done(out, 0.6);
  },
  /** Off a jump ramp. */
  jump() {
    const len = 0.7;
    const out = mul(biquad(noise(len, R), 'bp', (t) => 500 + 1800 * t, 1.5), adsr(0.4, 0.1, 0.2, 0.7, 0.3));
    mixIn(out, thump(140, 60, 0.2, 0.12), 0, 0.5);
    return done(out, 0.7);
  },
  /** The roof gun (Heist only). */
  shot() {
    const out = mul(osc(0.15, (t) => 900 * Math.exp(-t * 25) + 120, 'square'), decay(0.15, 0.1));
    mixIn(out, burst(0.05, 'hp', 2000, 0.03), 0, 0.5);
    return done(biquad(out, 'lp', 4000), 0.6);
  },
  /** Interface. */
  tap() {
    const out = mul(osc(0.05, 1500, 'sine'), decay(0.05, 0.04, 0.001));
    mixIn(out, burst(0.01, 'hp', 4000, 0.008), 0, 0.3);
    return done(out, 0.5);
  },
  buy() {
    const out = notes([['E6', 0, 0.05], ['A6', 0.06, 0.25]], (f, l) => mul(osc(l + 0.2, f, 'square', 0, 0.25), decay(l + 0.2, 0.3)), 0.6);
    mixIn(out, burst(0.08, 'bp', 3000, 0.06, 2), 0, 0.3);
    return done(out, 0.6);
  },
  levelUp() {
    const out = notes([['A4', 0, 0.1], ['C#5', 0.1, 0.1], ['E5', 0.2, 0.1], ['A5', 0.3, 0.6]], squareBlip, 1.3);
    mixIn(out, notes([['A5', 0.3, 0.6], ['E6', 0.3, 0.6]], chime, 1.3), 0, 0.5);
    return done(out, 0.75);
  },
};

// ---------- loops ----------

/** Makes a loop from a function of a buffer length: renders 3 periods of a periodic signal and keeps the middle. */
function periodic(len: number, make: (n: number) => Buf): Buf {
  const n = Math.round(len * SR);
  const all = make(n);
  return all.slice(n, 2 * n);
}
/** Repeats a pattern 3 times (so filters settle and the loop wraps cleanly). */
const tile3 = (one: Buf) => {
  const out = new Float32Array(one.length * 3);
  for (let k = 0; k < 3; k++) out.set(one, k * one.length);
  return out;
};

export const LOOPS: Record<string, () => Buf> = {
  /** Engine at a set rpm (the game changes its pitch): firing pulses through a body filter. 1 s, 60 pulses. */
  engine() {
    return normalize(periodic(1, (n) => {
      const pulses = 60;
      const one = new Float32Array(n);
      const per = n / pulses;
      for (let p = 0; p < pulses; p++) {
        const amp = 0.75 + R() * 0.25 + (p % 4 === 0 ? 0.2 : 0);
        for (let i = 0; i < per * 0.8; i++) one[Math.floor(p * per + i)] += amp * Math.exp(-i / (per * 0.18)) * (1 + (R() - 0.5) * 0.4);
      }
      let x = tile3(one);
      x = biquad(x, 'lp', 900, 1.1);
      const rumble = biquad(x, 'bp', 180, 1.5);
      for (let i = 0; i < x.length; i++) x[i] = x[i] * 0.7 + rumble[i] * 0.8;
      return drive(biquad(x, 'hp', 40), 1.6);
    }), 0.8);
  },
  /** Tyre squeal: a whistling resonant noise that wobbles. 2 s. */
  screech() {
    return normalize(periodic(2, (n) => {
      const one = noise(n / SR, R);
      const x = tile3(one);
      // The wobble repeats every period (2 s = 6 cycles of a 3 Hz wobble, plus a slower 1 Hz one).
      const f = (t: number) => 1350 + 180 * Math.sin(2 * Math.PI * 3 * t) + 120 * Math.sin(2 * Math.PI * 1 * t);
      const a = biquad(x, 'bp', f, 14);
      const b = biquad(x, 'bp', (t) => f(t) * 2.02, 10);
      const out = new Float32Array(x.length);
      for (let i = 0; i < x.length; i++) out[i] = a[i] + b[i] * 0.4 + x[i] * 0.02;
      return drive(scale(out, 3), 1.5);
    }), 0.8);
  },
  /** Police siren (wail): rises and falls over 4 s, through a small horn speaker. */
  siren() {
    return normalize(periodic(4, (n) => {
      const len = (n * 3) / SR;
      const f = (t: number) => {
        const ph = (t % 4) / 4;
        const k = ph < 0.5 ? ph * 2 : 2 - ph * 2;
        return 650 + 750 * Math.sin((k * Math.PI) / 2);
      };
      // Stretch the pitch a hair so one period holds a whole number of cycles (no click where it loops).
      let cycles = 0;
      for (let i = 0; i < n; i++) cycles += f(i / SR) / SR;
      const fit = Math.round(cycles) / cycles;
      const x = osc(len, (t) => f(t) * fit, 'square', 0, 0.45);
      const h = biquad(biquad(x, 'bp', 1100, 0.9), 'lp', 3500);
      return drive(h, 1.4);
    }), 0.8);
  },
  /** Helicopter rotor: thumps at 12 Hz with a turbine whine. 2 s. */
  rotor() {
    return normalize(periodic(2, (n) => {
      const one = new Float32Array(n);
      const per = n / 24;
      for (let p = 0; p < 24; p++) {
        const chop = burst(per / SR, 'lp', 700, (per / SR) * 0.6);
        mixIn(one, chop, Math.floor(p * per), p % 2 ? 0.7 : 1);
        mixIn(one, thump(80, 50, per / SR, (per / SR) * 0.7), Math.floor(p * per), 0.8);
      }
      const x = tile3(one);
      const whine = osc(x.length / SR, 2200, 'sine');
      for (let i = 0; i < x.length; i++) x[i] += whine[i] * 0.03;
      return x;
    }), 0.8);
  },
  /** Turbo: a jet roar with a whine. 1 s. */
  turbo() {
    return normalize(periodic(1, (n) => {
      const x = tile3(noise(n / SR, R));
      const a = biquad(x, 'bp', 900, 0.6);
      const b = biquad(x, 'bp', 2600, 3);
      const w = osc(x.length / SR, 1800, 'sine');
      const out = new Float32Array(x.length);
      for (let i = 0; i < x.length; i++) out[i] = a[i] + b[i] * 0.5 + w[i] * 0.04;
      return out;
    }), 0.8);
  },
};
