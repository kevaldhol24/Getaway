/** The synth voices used by the music and some sounds: drums, bass, pluck, pad, lead, electric piano, bell. */
import { SR, adsr, biquad, buf, decay, drive, hz, mixIn, mul, noise, osc, scale, type Buf } from './dsp';

const rand = (() => {
  // Its own seed, so drum hits vary a little but always the same way.
  let s = 12345;
  return () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
})();

export function kick(level = 1): Buf {
  const len = 0.5;
  const body = osc(len, (t) => 45 + 110 * Math.exp(-t * 28), 'sine');
  const click = biquad(noise(0.01, rand), 'hp', 3000);
  const out = mul(body, decay(len, 0.45));
  mixIn(out, mul(click, decay(0.01, 0.008)), 0, 0.25);
  return scale(drive(out, 1.6), level);
}

export function snare(level = 1): Buf {
  const len = 0.3;
  const n = biquad(noise(len, rand), 'bp', 1900, 0.7);
  const out = mul(n, decay(len, 0.22));
  mixIn(out, mul(osc(0.12, (t) => 200 - 40 * t, 'tri'), decay(0.12, 0.1)), 0, 0.6);
  return scale(out, level);
}

export function clap(level = 1): Buf {
  const out = buf(0.3);
  for (const t of [0, 0.011, 0.022]) mixIn(out, mul(biquad(noise(0.2, rand), 'bp', 1300, 1.2), decay(0.2, t === 0.022 ? 0.18 : 0.02)), Math.round(t * SR), 0.9);
  return scale(out, level);
}

export function hat(open = false, level = 1): Buf {
  const len = open ? 0.35 : 0.06;
  return scale(mul(biquad(biquad(noise(len, rand), 'hp', 7500), 'hp', 6000), decay(len, open ? 0.3 : 0.045)), level);
}

export function crashCymbal(level = 1): Buf {
  return scale(mul(biquad(noise(1.8, rand), 'hp', 4500), decay(1.8, 1.6, 0.001)), level);
}

export function rim(level = 1): Buf {
  return scale(mul(biquad(noise(0.05, rand), 'bp', 2400, 3), decay(0.05, 0.03)), level);
}

/** Driving synth bass: saw plus a square an octave down, filter that opens on each note. */
export function bass(f: number, len: number, level = 1, bright = 1): Buf {
  const total = len + 0.05;
  const raw = osc(total, f, 'saw');
  mixIn(raw, osc(total, f / 2, 'square'), 0, 0.5);
  const filt = biquad(raw, 'lp', (t) => 160 + 1100 * bright * Math.exp(-t * 14) + 200 * bright, 1.4);
  return scale(drive(mul(filt, adsr(len, 0.004, 0.1, 0.75, 0.04)), 1.4), level * 0.6);
}

/** Plucky arp note. */
export function pluck(f: number, len: number, level = 1): Buf {
  const total = len + 0.25;
  const raw = osc(total, f, 'saw');
  mixIn(raw, osc(total, f * 1.005, 'saw'), 0, 0.7);
  const filt = biquad(raw, 'lp', (t) => 500 + 4200 * Math.exp(-t * 18), 1.1);
  return scale(mul(filt, decay(total, 0.32)), level * 0.4);
}

/** Wide soft pad from detuned saws (returns one side; call twice with other detunes for stereo). */
export function pad(notes: number[], len: number, level = 1, cut = 1400, detune = [0.996, 1.004]): Buf {
  const total = len + 0.8;
  const raw = buf(total);
  for (const f of notes) for (const d of detune) mixIn(raw, osc(total, f * d, 'saw', rand()), 0, 1 / notes.length);
  return scale(mul(biquad(raw, 'lp', cut, 0.6), adsr(len, 0.35, 0.3, 0.85, 0.7)), level * 0.5);
}

/** Saw lead with delayed vibrato. */
export function lead(f: number, len: number, level = 1): Buf {
  const total = len + 0.15;
  const vib = (t: number) => f * (1 + 0.006 * Math.sin(2 * Math.PI * 5.6 * t) * Math.min(1, Math.max(0, (t - 0.12) * 5)));
  const raw = osc(total, vib, 'saw');
  mixIn(raw, osc(total, (t) => vib(t) * 1.008, 'square', 0.3, 0.4), 0, 0.45);
  const filt = biquad(raw, 'lp', (t) => 1800 + 1600 * Math.exp(-t * 6), 0.9);
  return scale(mul(filt, adsr(len, 0.01, 0.15, 0.7, 0.12)), level * 0.35);
}

/** Electric piano (two-operator FM): bright bell-like attack that mellows. */
export function epiano(f: number, len: number, level = 1): Buf {
  const total = len + 1.2;
  const out = buf(total);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const index = 0.25 + 1.4 * Math.exp(-t * 7);
    const mod = Math.sin(2 * Math.PI * f * t) * index;
    const tine = Math.sin(2 * Math.PI * f * 14 * t) * 0.12 * Math.exp(-t * 40);
    out[i] = Math.sin(2 * Math.PI * f * t + mod) + tine;
  }
  return scale(mul(out, mul(decay(total, 2.4, 0.003), adsr(len, 0.003, 0.01, 1, 0.5))), level * 0.3);
}

/** Soft bell (inharmonic partials). */
export function bell(f: number, len = 1.6, level = 1): Buf {
  const out = buf(len);
  for (const [r, a, d] of [[1, 1, 1.4], [2.76, 0.4, 0.6], [5.4, 0.2, 0.3], [2, 0.3, 0.9]] as const)
    mixIn(out, mul(osc(len, f * r, 'sine', rand()), decay(len, d * len * 0.7)), 0, a);
  return scale(out, level * 0.35);
}

/** Round sub bass. */
export function sub(f: number, len: number, level = 1): Buf {
  const total = len + 0.1;
  const raw = osc(total, f, 'sine');
  mixIn(raw, osc(total, f * 2, 'sine'), 0, 0.2);
  return scale(mul(raw, adsr(len, 0.02, 0.2, 0.8, 0.1)), level * 0.6);
}

export { hz };

// ---------- voices for the music variants ----------

/** Narrow square pluck (chiptune-ish arp). */
export function squarePluck(f: number, len: number, level = 1): Buf {
  const total = len + 0.15;
  const raw = osc(total, f, 'square', 0, 0.25);
  return scale(mul(biquad(raw, 'lp', (t) => 900 + 3500 * Math.exp(-t * 20)), decay(total, 0.22)), level * 0.3);
}

/** Brassy chord stab: a stack of saws with a fast filter swell. */
export function stab(notes: number[], len: number, level = 1): Buf {
  const total = len + 0.12;
  const raw = buf(total);
  for (const f of notes) for (const d of [0.995, 1.005]) mixIn(raw, osc(total, f * d, 'saw', rand()), 0, 1 / notes.length);
  const filt = biquad(raw, 'lp', (t) => 600 + 2600 * Math.min(1, t * 30) * Math.exp(-t * 7), 1.3);
  return scale(mul(filt, adsr(len, 0.008, 0.08, 0.6, 0.08)), level * 0.55);
}

/** Lead through a sweeping band-pass (wah). */
export function wahLead(f: number, len: number, level = 1): Buf {
  const total = len + 0.1;
  const raw = osc(total, (t) => f * (1 + 0.005 * Math.sin(2 * Math.PI * 5 * t)), 'saw');
  const filt = biquad(raw, 'bp', (t) => 500 + 1800 * (0.5 - 0.5 * Math.cos(Math.min(1, t / 0.25) * Math.PI)), 2.2);
  return scale(mul(filt, adsr(len, 0.01, 0.1, 0.8, 0.08)), level * 0.6);
}

/** Breathy flute-like tone. */
export function flute(f: number, len: number, level = 1): Buf {
  const total = len + 0.25;
  const raw = osc(total, (t) => f * (1 + 0.004 * Math.sin(2 * Math.PI * 4.8 * t) * Math.min(1, t * 2)), 'sine');
  mixIn(raw, osc(total, f * 2, 'sine'), 0, 0.12);
  mixIn(raw, biquad(noise(total, rand), 'bp', f * 2, 3), 0, 0.25);
  return scale(mul(raw, adsr(len, 0.08, 0.1, 0.85, 0.22)), level * 0.3);
}

export function tom(f = 110, level = 1): Buf {
  const len = 0.45;
  const out = mul(osc(len, (t) => f * (1 + 0.6 * Math.exp(-t * 20)), 'sine'), decay(len, 0.35));
  mixIn(out, mul(biquad(noise(0.05, rand), 'bp', 2000), decay(0.05, 0.03)), 0, 0.2);
  return scale(out, level);
}

/** Vinyl: a quiet hiss with crackles, `len` seconds. */
export function vinyl(len: number, level = 1): Buf {
  const out = scale(biquad(noise(len, rand), 'bp', 3000, 0.5), 0.04);
  for (let i = 0; i < len * 9; i++) mixIn(out, mul(biquad(noise(0.004, rand), 'hp', 2000), decay(0.004, 0.003, 0.0005)), Math.floor(rand() * len * SR), 0.3 + rand() * 0.6);
  return scale(out, level);
}
