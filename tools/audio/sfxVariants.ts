/**
 * Sound-effect variants for Keval to compare on the sound board (tools/make-board.ts). Each group's "A" is the sound
 * in the game now (sfx.ts); these are B, C, D. Same rules as sfx.ts: one-shots are mono buffers, loops are seamless.
 */
import { SR, adsr, biquad, buf, decay, drive, hz, mixIn, mul, noise, normalize, osc, rngOf, scale, trim, type Buf } from './dsp';

const R = rngOf(4242);
const done = (b: Buf, peak = 0.9) => trim(normalize(b, peak));
const thump = (f0: number, f1: number, len: number, t: number, speed = 30) => mul(osc(len, (x) => f1 + (f0 - f1) * Math.exp(-x * speed), 'sine'), decay(len, t));
const burst = (len: number, type: 'lp' | 'hp' | 'bp', f: number | ((t: number) => number), t: number, q = 0.7) => mul(biquad(noise(len, R), type, f, q), decay(len, t));
const at = (s: number) => Math.round(s * SR);
const seq = (list: [string, number, number][], voice: (f: number, len: number) => Buf, total: number): Buf => {
  const out = buf(total);
  for (const [n, t, l] of list) mixIn(out, voice(hz(n), l), at(t));
  return out;
};
const sq = (f: number, l: number) => mul(biquad(osc(l + 0.04, f, 'square', 0, 0.5), 'lp', 4000), adsr(l, 0.002, 0.02, 0.7, 0.04));
const fmBell = (f: number, l: number) => {
  const total = l + 0.8;
  const out = buf(total);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    out[i] = Math.sin(2 * Math.PI * f * t + 2.2 * Math.exp(-t * 5) * Math.sin(2 * Math.PI * f * 3.5 * t));
  }
  return mul(out, decay(total, 0.9));
};
/** Metal that creaks: a few rings whose pitch sags. */
function creak(base: number, len: number, t: number): Buf {
  const out = buf(len);
  for (const r of [1, 1.47, 2.13, 3.1]) mixIn(out, mul(osc(len, (x) => base * r * (1 - 0.08 * x), 'sine', R()), decay(len, t * (0.5 + R() * 0.5))), 0, 0.25);
  return out;
}
function scatter(len: number, count: number, make: () => Buf, spread = 1.6): Buf {
  const out = buf(len);
  for (let i = 0; i < count; i++) mixIn(out, make(), at(R() ** spread * (len - 0.12)), 0.3 + R() * 0.5);
  return out;
}
/** Loop helper: tiles a pattern 3 times, runs `fx` over it and keeps the middle (seamless). */
function loop(seconds: number, fx: (x: Buf) => Buf, make: (len: number) => Buf): Buf {
  const one = make(seconds);
  const x = new Float32Array(one.length * 3);
  for (let k = 0; k < 3; k++) x.set(one, k * one.length);
  // Same loudness as the game's squeal (RMS ~0.23), so they compare fairly.
  const y = normalize(fx(x).slice(one.length, 2 * one.length), 0.8);
  const rms = Math.sqrt(y.reduce((a, v) => a + v * v, 0) / y.length) || 1;
  return y.map((v) => Math.tanh((v * 0.23) / rms));
}

export const VARIANTS: Record<string, Record<string, () => Buf>> = {
  tap: {
    'B soft click': () => {
      const out = mul(biquad(noise(0.02, R), 'bp', 2500, 1.5), decay(0.02, 0.008, 0.0005));
      mixIn(out, mul(osc(0.03, 240, 'sine'), decay(0.03, 0.02)), 0, 0.5);
      return done(out, 0.5);
    },
    'C pop': () => done(mul(osc(0.05, (t) => 300 + 700 * Math.exp(-t * 90), 'sine'), decay(0.05, 0.035, 0.001)), 0.5),
    'D thock': () => {
      const out = mul(biquad(noise(0.06, R), 'bp', 700, 3), decay(0.06, 0.03, 0.0005));
      mixIn(out, mul(osc(0.06, 170, 'sine'), decay(0.06, 0.045)), 0, 0.7);
      return done(out, 0.5);
    },
  },
  buy: {
    'B register': () => {
      const out = seq([['A6', 0, 0.4]], (f, l) => mul(osc(l + 0.4, f, 'sine'), decay(l + 0.4, 0.6)), 0.9);
      mixIn(out, seq([['E7', 0, 0.3]], (f, l) => mul(osc(l, f, 'sine'), decay(l, 0.4)), 0.9), 0, 0.3);
      mixIn(out, scatter(0.3, 6, () => mul(osc(0.05, 4000 + R() * 3000, 'sine'), decay(0.05, 0.04))), at(0.03), 0.5);
      mixIn(out, burst(0.12, 'bp', 1200, 0.08, 2), at(0.1), 0.4);
      return done(out, 0.6);
    },
    'C coins': () => done(scatter(0.45, 9, () => mul(osc(0.15, 2500 + R() * 2500, 'square', 0, 0.3), decay(0.15, 0.1)), 1), 0.55),
  },
  screech: {
    'B rubber squeal': () => loop(2, (x) => {
      const out = new Float32Array(x.length);
      let ph = 0;
      for (let i = 0; i < x.length; i++) {
        const t = i / SR;
        const f = 1150 + 90 * Math.sin(2 * Math.PI * 2 * t) + 40 * Math.sin(2 * Math.PI * 7 * t) + 25 * x[i];
        ph += f / SR;
        out[i] = Math.sin(2 * Math.PI * ph) + 0.45 * Math.sin(4 * Math.PI * ph) + 0.2 * Math.sin(6 * Math.PI * ph);
      }
      const hiss = biquad(x, 'bp', 2500, 2);
      for (let i = 0; i < x.length; i++) out[i] = out[i] * 0.5 + hiss[i] * 0.4;
      return out;
    }, (s) => biquad(noise(s, R), 'lp', 400)),
    'C gritty slide': () => loop(2, (x) => {
      const a = biquad(x, 'bp', 1400, 1.2);
      const b = biquad(x, 'bp', 600, 2);
      const out = new Float32Array(x.length);
      for (let i = 0; i < x.length; i++) out[i] = a[i] + b[i] * 0.6;
      return drive(out, 2);
    }, (s) => {
      const n = noise(s, R);
      mixIn(n, scatter(s, Math.round(s * 60), () => mul(noise(0.01, R), decay(0.01, 0.006)), 1), 0, 2);
      return n;
    }),
    'D tyre chatter': () => loop(2, (x) => {
      const a = biquad(x, 'bp', 950, 6);
      const out = new Float32Array(x.length);
      for (let i = 0; i < x.length; i++) out[i] = a[i] * (0.6 + 0.4 * Math.sin(2 * Math.PI * 26 * (i / SR)));
      return drive(scale(out, 3), 1.5);
    }, (s) => noise(s, R)),
  },
  crash: {
    'B heavy crunch': () => {
      const len = 1.2;
      const out = buf(len);
      mixIn(out, thump(120, 38, len, 0.6), 0, 1);
      mixIn(out, burst(len, 'bp', (t) => 1400 * Math.exp(-t * 3) + 350, 0.45, 0.9), 0, 1);
      mixIn(out, creak(260, len, 0.9), at(0.02), 0.6);
      mixIn(out, scatter(len, 10, () => burst(0.05, 'bp', 1500 + R() * 2000, 0.03, 2)), at(0.06), 0.5);
      return done(drive(out, 2.2));
    },
    'C arcade punch': () => {
      const len = 0.45;
      const out = buf(len);
      mixIn(out, thump(200, 50, len, 0.22, 40), 0, 1);
      mixIn(out, burst(0.15, 'hp', 1800, 0.08), 0, 0.7);
      mixIn(out, mul(osc(len, 820, 'square', 0, 0.3), decay(len, 0.15)), 0, 0.2);
      return done(drive(out, 2.5));
    },
  },
  knock: {
    'B dull thud': () => {
      const len = 0.4;
      const out = thump(100, 45, len, 0.25);
      mixIn(out, burst(len, 'lp', 700, 0.15), 0, 0.6);
      mixIn(out, scatter(0.3, 4, () => burst(0.03, 'bp', 2200, 0.02, 3)), at(0.03), 0.3);
      return done(out, 0.8);
    },
    'C body hit': () => {
      const len = 0.35;
      const out = thump(170, 60, len, 0.18, 45);
      mixIn(out, burst(0.1, 'bp', 1600, 0.06, 1.2), 0, 0.8);
      return done(drive(out, 1.8), 0.8);
    },
  },
  takedown: {
    'B crunch and poof': () => {
      const len = 1.4;
      const out = buf(len);
      mixIn(out, thump(150, 35, len, 0.6), 0, 1);
      mixIn(out, burst(len, 'bp', (t) => 1600 * Math.exp(-t * 3) + 300, 0.5, 0.9), 0, 0.9);
      mixIn(out, creak(240, len, 0.8), 0, 0.5);
      // The car "pops" into scrap: a puff that swells.
      mixIn(out, mul(biquad(noise(0.6, R), 'bp', (t) => 400 + 2500 * t, 1), adsr(0.35, 0.25, 0.1, 0.8, 0.25)), at(0.12), 0.7);
      mixIn(out, thump(300, 80, 0.2, 0.12, 60), at(0.4), 0.6);
      return done(drive(out, 2));
    },
    'C arcade boom': () => {
      const len = 1;
      const out = buf(len);
      mixIn(out, thump(130, 40, len, 0.5), 0, 1);
      mixIn(out, biquad(mul(noise(len, R), decay(len, 0.7, 0.002)), 'lp', (t) => 3000 * Math.exp(-t * 5) + 200), 0, 1);
      mixIn(out, seq([['E6', 0.08, 0.06], ['B6', 0.14, 0.15]], (f, l) => mul(osc(l + 0.1, f, 'square', 0, 0.3), decay(l + 0.1, 0.15)), 0.5), 0, 0.25);
      return done(drive(out, 2.4));
    },
  },
  repair: {
    'B arcade': () => done(seq([['C5', 0, 0.06], ['E5', 0.06, 0.06], ['G5', 0.12, 0.06], ['C6', 0.18, 0.06], ['E6', 0.24, 0.06], ['G6', 0.3, 0.2]], sq, 0.7), 0.6),
    'C glow': () => {
      const out = seq([['E5', 0, 0.2], ['B5', 0.08, 0.2], ['E6', 0.16, 0.4]], fmBell, 1.6);
      mixIn(out, mul(biquad(noise(1, R), 'bp', (t) => 1500 + 5000 * t, 4), adsr(0.6, 0.3, 0.2, 0.6, 0.3)), 0, 0.25);
      return done(out, 0.75);
    },
  },
  boostPick: {
    'B arcade': () => {
      const out = mul(osc(0.4, (t) => 200 * 2 ** (t * 10), 'square', 0, 0.5), adsr(0.35, 0.005, 0.05, 0.7, 0.05));
      return done(biquad(out, 'lp', 5000), 0.55);
    },
    'C rocket': () => {
      const len = 0.9;
      const out = mul(biquad(noise(len, R), 'bp', (t) => 250 + 3000 * Math.min(1, t / 0.4), 1.2), adsr(0.6, 0.05, 0.2, 0.8, 0.3));
      mixIn(out, thump(90, 50, 0.4, 0.3), 0, 0.6);
      mixIn(out, mul(osc(len, (t) => 300 + 1400 * Math.min(1, t / 0.4), 'saw'), adsr(0.5, 0.02, 0.2, 0.4, 0.3)), 0, 0.08);
      return done(drive(out, 1.5), 0.8);
    },
  },
  shieldUp: {
    'B arcade': () => {
      const out = buf(0.7);
      for (let k = 0; k < 8; k++) mixIn(out, sq(hz(k % 2 ? 'E6' : 'B5'), 0.04), at(k * 0.05), 0.6 + k * 0.05);
      return done(out, 0.55);
    },
    'C force field': () => {
      const len = 1.2;
      const out = buf(len);
      for (let i = 0; i < out.length; i++) {
        const t = i / SR;
        const f = 220 + 440 * Math.min(1, t / 0.5);
        out[i] = Math.sin(2 * Math.PI * f * t + 3 * Math.sin(2 * Math.PI * f * 1.5 * t)) * 0.5;
      }
      const res = mul(biquad(out, 'lp', 3000), adsr(0.7, 0.3, 0.2, 0.7, 0.45));
      mixIn(res, mul(biquad(noise(len, R), 'hp', 6000), adsr(0.6, 0.2, 0.2, 0.5, 0.4)), 0, 0.12);
      return done(res, 0.7);
    },
  },
  starDrop: {
    'B arcade': () => done(seq([['G6', 0, 0.05], ['E6', 0.05, 0.05], ['C6', 0.1, 0.05], ['G5', 0.15, 0.05], ['C5', 0.2, 0.2]], sq, 0.6), 0.55),
    'C glow': () => done(seq([['B5', 0, 0.2], ['G5', 0.1, 0.2], ['E5', 0.2, 0.5]], fmBell, 1.6), 0.7),
  },
};
