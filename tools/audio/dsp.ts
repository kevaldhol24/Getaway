/**
 * A tiny offline synth for `tools/make-audio.ts`: every sound and music track in the game is made here in code (no
 * samples, no licences). Plain arrays of samples at `SR`; helpers to make tones, noise, envelopes and filters, and to
 * mix them into a buffer. Seeded, so the same code always makes the same files.
 */
import { mulberry32 } from '../../src/util/rng';

export const SR = 44100;
export type Buf = Float32Array;

export const buf = (seconds: number): Buf => new Float32Array(Math.max(1, Math.round(seconds * SR)));
export const rngOf = (seed: number) => mulberry32(seed);

/** Note name ("A4", "C#5", "Eb3") to frequency. */
export function hz(note: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(note);
  if (!m) throw new Error(`bad note ${note}`);
  const semis: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  const n = semis[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12;
  return 440 * 2 ** (n / 12);
}

/** Adds `src` into `dst` from sample `at`, scaled; wraps round the end when `wrap` (for seamless loops). */
export function mixIn(dst: Buf, src: Buf, at: number, gain = 1, wrap = false): void {
  for (let i = 0; i < src.length; i++) {
    let j = at + i;
    if (j >= dst.length) {
      if (!wrap) break;
      j %= dst.length;
    }
    if (j >= 0) dst[j] += src[i] * gain;
  }
}

/** Attack-decay envelope with an optional hold and sustain level, `len` seconds long, release at the end. */
export function adsr(len: number, a: number, d: number, s: number, r: number): Buf {
  const out = buf(len + r);
  const A = a * SR, D = d * SR, L = len * SR, R = r * SR;
  let last = 0;
  for (let i = 0; i < out.length; i++) {
    let v: number;
    if (i < A) v = i / Math.max(1, A);
    else if (i < A + D) v = 1 - (1 - s) * ((i - A) / Math.max(1, D));
    else if (i < L) v = s;
    else v = last * Math.max(0, 1 - (i - L) / Math.max(1, R)) ** 1;
    if (i < L) last = v;
    out[i] = v;
  }
  return out;
}

/** Exponential decay envelope: 1 → ~0 over `t` seconds (time to -60 dB), with a short click-free attack. */
export function decay(len: number, t: number, attack = 0.002): Buf {
  const out = buf(len);
  const k = Math.log(1000) / (t * SR);
  for (let i = 0; i < out.length; i++) out[i] = Math.exp(-k * i) * Math.min(1, i / (attack * SR));
  return out;
}

export const mul = (a: Buf, b: Buf): Buf => {
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = a[i] * (i < b.length ? b[i] : 0);
  return out;
};
export const scale = (a: Buf, g: number): Buf => a.map((v) => v * g);

export type Wave = 'sine' | 'saw' | 'square' | 'tri';
/** An oscillator whose frequency follows `f(t)` (seconds → Hz); band-limited enough for our use by a soft saw. */
export function osc(len: number, f: number | ((t: number) => number), wave: Wave = 'sine', phase0 = 0, pw = 0.5): Buf {
  const out = buf(len);
  let ph = phase0;
  for (let i = 0; i < out.length; i++) {
    const fr = typeof f === 'number' ? f : f(i / SR);
    ph += fr / SR;
    ph -= Math.floor(ph);
    out[i] = wave === 'sine' ? Math.sin(2 * Math.PI * ph)
      : wave === 'saw' ? polySaw(ph, fr / SR)
      : wave === 'square' ? (ph < pw ? 1 : -1) + polyBlep(ph, fr / SR) - polyBlep((ph + 1 - pw) % 1, fr / SR)
      : 1 - 4 * Math.abs(ph - 0.5);
  }
  return out;
}
function polyBlep(t: number, dt: number): number {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}
const polySaw = (ph: number, dt: number) => 2 * ph - 1 - polyBlep(ph, dt);

/** White noise. */
export function noise(len: number, rng: () => number): Buf {
  const out = buf(len);
  for (let i = 0; i < out.length; i++) out[i] = rng() * 2 - 1;
  return out;
}

/** RBJ biquad filter, cutoff can move with time (`f(t)`). */
export function biquad(x: Buf, type: 'lp' | 'hp' | 'bp', f: number | ((t: number) => number), q = 0.707): Buf {
  const out = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  const set = (fc: number) => {
    const w = (2 * Math.PI * Math.min(fc, SR * 0.45)) / SR;
    const cw = Math.cos(w), al = Math.sin(w) / (2 * q);
    const a0 = 1 + al;
    if (type === 'lp') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2; }
    else if (type === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2; }
    else { b0 = al; b1 = 0; b2 = -al; }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 = (-2 * cw) / a0; a2 = (1 - al) / a0;
  };
  if (typeof f === 'number') set(f);
  for (let i = 0; i < x.length; i++) {
    if (typeof f !== 'number' && (i & 31) === 0) set(f(i / SR));
    const y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = y;
    out[i] = y;
  }
  return out;
}

/** Soft clip (tanh) with drive. */
export const drive = (x: Buf, k: number): Buf => x.map((v) => Math.tanh(v * k) / Math.tanh(k));

/** Stereo buffer pair. */
export interface Stereo { l: Buf; r: Buf }
export const stereo = (seconds: number): Stereo => ({ l: buf(seconds), r: buf(seconds) });
/** Adds a mono sound into a stereo buffer at `t` seconds, panned -1..1 (wraps for loops). */
export function place(dst: Stereo, src: Buf, t: number, gain = 1, pan = 0, wrap = true): void {
  const a = Math.cos(((pan + 1) * Math.PI) / 4), b = Math.sin(((pan + 1) * Math.PI) / 4);
  const at = Math.round(t * SR);
  mixIn(dst.l, src, at, gain * a * Math.SQRT2, wrap);
  mixIn(dst.r, src, at, gain * b * Math.SQRT2, wrap);
}

/**
 * Stereo echo (ping-pong) as a send effect, run round the loop twice so the echoes at the end wrap into the start.
 * Returns only the wet signal.
 */
export function pingPong(x: Stereo, delay: number, feedback: number, lp = 3000): Stereo {
  const n = x.l.length, d = Math.round(delay * SR);
  const l = new Float32Array(n), r = new Float32Array(n);
  let fl = 0, fr = 0;
  const a = Math.exp((-2 * Math.PI * lp) / SR);
  for (let pass = 0; pass < 3; pass++)
    for (let i = 0; i < n; i++) {
      const j = (i - d + n) % n;
      // Left feeds right and right feeds left.
      fl = (1 - a) * (x.l[i] * 0.5 + x.r[i] * 0.5 + r[j] * feedback) + a * fl;
      fr = (1 - a) * (l[j] * feedback) + a * fr;
      l[i] = fl;
      r[i] = fr;
    }
  return { l, r };
}

/** A small Schroeder reverb (4 combs + 2 allpasses per side), looped round twice for seamless tails; wet only. */
export function reverb(x: Stereo, size = 0.8, damp = 0.4): Stereo {
  const combs = [1116, 1188, 1277, 1356], aps = [556, 441];
  const side = (inp: Buf, spread: number): Buf => {
    const n = inp.length;
    const out = new Float32Array(n);
    const cb = combs.map((c) => ({ b: new Float32Array(c + spread), i: 0, f: 0 }));
    const ab = aps.map((c) => ({ b: new Float32Array(c + spread), i: 0 }));
    for (let pass = 0; pass < 2; pass++)
      for (let k = 0; k < n; k++) {
        const v = inp[k] * 0.015;
        let s = 0;
        for (const c of cb) {
          const y = c.b[c.i];
          c.f = y * (1 - damp) + c.f * damp;
          c.b[c.i] = v + c.f * size;
          c.i = (c.i + 1) % c.b.length;
          s += y;
        }
        for (const a of ab) {
          const y = a.b[a.i];
          a.b[a.i] = s + y * 0.5;
          a.i = (a.i + 1) % a.b.length;
          s = y - s;
        }
        out[k] = s;
      }
    return out;
  };
  return { l: side(x.l, 0), r: side(x.r, 23) };
}

export function addStereo(dst: Stereo, src: Stereo, gain = 1): void {
  for (let i = 0; i < dst.l.length; i++) {
    dst.l[i] += src.l[i] * gain;
    dst.r[i] += src.r[i] * gain;
  }
}

export const peakOf = (...bs: Buf[]) => bs.reduce((m, b) => b.reduce((mm, v) => Math.max(mm, Math.abs(v)), m), 0);

/** Normalises to `peak` (linear). */
export function normalize(x: Buf, peak = 0.9): Buf {
  const p = peakOf(x) || 1;
  return x.map((v) => (v * peak) / p);
}

/** Short fade in and out (avoids clicks at the ends of one-shots). */
export function fadeEnds(x: Buf, inS = 0.002, outS = 0.02): Buf {
  const a = Math.round(inS * SR), b = Math.round(outS * SR);
  for (let i = 0; i < a && i < x.length; i++) x[i] *= i / a;
  for (let i = 0; i < b && i < x.length; i++) x[x.length - 1 - i] *= i / b;
  return x;
}

/** Trims trailing near-silence. */
export function trim(x: Buf, floor = 0.001): Buf {
  let end = x.length;
  while (end > 1 && Math.abs(x[end - 1]) < floor) end--;
  return fadeEnds(x.slice(0, Math.min(x.length, end + Math.round(0.01 * SR))));
}

/** 16-bit PCM WAV bytes (mono or stereo). */
export function wav(channels: Buf[]): Uint8Array {
  const n = channels[0].length, ch = channels.length;
  const data = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const str = (o: number, s: string) => [...s].forEach((c, i) => data.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); data.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, ch, true);
  data.setUint32(24, SR, true); data.setUint32(28, SR * ch * 2, true); data.setUint16(32, ch * 2, true);
  data.setUint16(34, 16, true); str(36, 'data'); data.setUint32(40, n * ch * 2, true);
  for (let i = 0; i < n; i++)
    for (let c = 0; c < ch; c++) data.setInt16(44 + (i * ch + c) * 2, Math.max(-1, Math.min(1, channels[c][i])) * 32767, true);
  return new Uint8Array(data.buffer);
}
