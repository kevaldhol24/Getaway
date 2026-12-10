/**
 * Music variants for Keval to compare on the sound board (tools/make-board.ts). Same shape as music.ts: chase
 * tracks give four stems (base, drums, arp, lead) of one seamless loop; garage tracks give one stereo loop.
 *
 * - Chase B "Night run": 140 bpm, D minor, galloping 16th bass, square arps, saw lead. Darker and faster.
 * - Chase C "Breakout": 112 bpm, E minor, breakbeat drums, funky bass, brass stabs, wah lead. Retro cop-show.
 * - Garage B "Lo-fi": 76 bpm, warm electric piano with vinyl crackle, swung drums, breathy flute.
 * - Garage C "Night garage": 96 bpm synthwave, wide pads, slow arp, soft gated drums, dreamy lead.
 */
import { SR, addStereo, buf, hz, mixIn, pingPong, place, reverb, stereo, type Buf, type Stereo } from './dsp';
import { bass, bell, clap, crashCymbal, epiano, flute, hat, kick, lead, pad, rim, snare, squarePluck, stab, sub, tom, vinyl, wahLead } from './instruments';
import { melody } from './music';

type Stems = Record<'base' | 'drums' | 'arp' | 'lead', Stereo>;
const n = (name: string) => hz(name);

export function chaseNightRun(): Stems {
  const bpm = 140, beat = 60 / bpm, bar = beat * 4, bars = 16, len = bar * bars;
  const prog = ['Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'Gm', 'A', 'A', 'Dm', 'Dm', 'Bb', 'Bb', 'C', 'C', 'A', 'A'];
  const chords: Record<string, string[]> = { Dm: ['D4', 'F4', 'A4'], Bb: ['Bb3', 'D4', 'F4'], Gm: ['G3', 'Bb3', 'D4'], A: ['A3', 'C#4', 'E4'], C: ['C4', 'E4', 'G4'] };
  const roots: Record<string, string> = { Dm: 'D2', Bb: 'Bb1', Gm: 'G2', A: 'A2', C: 'C2' };
  const base = stereo(len), drums = stereo(len), arp = stereo(len), leadS = stereo(len);

  // Galloping bass: 16ths in an "x . x x" pattern.
  const line: Buf = buf(len);
  prog.forEach((ch, b) => {
    for (let s = 0; s < 16; s++) {
      if (s % 4 === 1) continue;
      const f = n(roots[ch]) * 2 * (s === 14 ? 2 : 1);
      mixIn(line, bass(f, beat / 4 * 0.85, s % 4 === 0 ? 1 : 0.75, 1.1), Math.round((b * bar + (s * beat) / 4) * SR), 1, true);
    }
  });
  for (let i = 0; i < line.length; i++) line[i] *= 0.6 + 0.4 * Math.min(1, ((i / SR) % beat) / 0.12);
  place(base, line, 0, 0.85);
  for (let b = 0; b < bars; b += 2) {
    const notes = chords[prog[b]].map(n);
    place(base, pad(notes, bar * 2 - 0.1, 0.45, 1100, [0.993, 1.002]), b * bar, 0.5, -0.65);
    place(base, pad(notes, bar * 2 - 0.1, 0.45, 1100, [0.998, 1.007]), b * bar, 0.5, 0.65);
  }
  for (let q = 0; q < bars * 4; q++) place(base, hat(false, 0.6), q * beat + beat / 2, 0.3, 0.3);

  for (let b = 0; b < bars; b++) {
    for (let q = 0; q < 4; q++) {
      const t = b * bar + q * beat;
      place(drums, kick(1.1), t, 1);
      if (q === 1 || q === 3) { place(drums, snare(1.1), t, 0.55); place(drums, clap(), t, 0.3, 0.1); }
      for (let s = 0; s < 4; s++) place(drums, hat(false, s === 2 ? 1 : 0.6), t + (s * beat) / 4, 0.17, -0.2);
    }
    if (b % 8 === 0) place(drums, crashCymbal(), b * bar, 0.3, 0.4);
    if (b === 7 || b === 15) [180, 150, 120, 95].forEach((f, k) => place(drums, tom(f), b * bar + 3 * beat + (k * beat) / 4, 0.6, -0.5 + k * 0.33));
  }

  const dry = stereo(len);
  const pat = [0, 2, 1, 2, 0, 2, 1, 3];
  prog.forEach((ch, b) => {
    const tones = [...chords[ch].map((x) => n(x) * 2), n(chords[ch][0]) * 4];
    for (let s = 0; s < 16; s++) place(dry, squarePluck(tones[pat[s % 8]], beat / 4 * 0.7, s % 4 === 0 ? 1 : 0.7), b * bar + (s * beat) / 4, 1, s % 2 ? 0.35 : -0.35);
  });
  addStereo(arp, dry);
  addStereo(arp, pingPong(dry, beat * 0.75, 0.35, 3000), 0.4);

  const lines = [
    'D5 - - - A5 - - - F5 - G5 - A5 - - -',
    'Bb5 - - A5 - - F5 - D5 - - - F5 - - -',
    'G5 - - - D5 - - - Bb4 - C5 - D5 - - -',
    'E5 - - - C#5 - E5 - A5 - - - - - - -',
    'D6 - - - A5 - - - F5 - G5 - A5 - - -',
    'Bb5 - - A5 - - F5 - D5 - - - F5 - - -',
    'C6 - - - G5 - - - E5 - F5 - G5 - - -',
    'A5 - - - G5 - E5 - C#5 - - - A4 - - -',
  ];
  const ld = stereo(len);
  lines.forEach((l, p) => { for (const m of melody(l)) place(ld, lead(n(m.note), (m.len * beat) / 2 - 0.02, 1), p * bar * 2 + (m.at * beat) / 2, 0.85); });
  addStereo(leadS, ld);
  addStereo(leadS, pingPong(ld, beat * 0.75, 0.3, 2500), 0.3);
  addStereo(leadS, reverb(ld, 0.84, 0.4), 0.35);
  addStereo(base, reverb(base, 0.7, 0.5), 0.12);
  return { base, drums, arp, lead: leadS };
}

export function chaseBreakout(): Stems {
  const bpm = 112, beat = 60 / bpm, bar = beat * 4, bars = 16, len = bar * bars;
  const prog = ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'C', 'B', 'Em', 'Em', 'C', 'D', 'Am', 'C', 'B', 'B'];
  const chords: Record<string, string[]> = { Em: ['E4', 'G4', 'B4', 'D5'], C: ['C4', 'E4', 'G4', 'B4'], D: ['D4', 'F#4', 'A4', 'C5'], B: ['B3', 'D#4', 'F#4', 'A4'], Am: ['A3', 'C4', 'E4', 'G4'] };
  const roots: Record<string, string> = { Em: 'E2', C: 'C2', D: 'D2', B: 'B1', Am: 'A1' };
  const base = stereo(len), drums = stereo(len), arp = stereo(len), leadS = stereo(len);

  // Funky bass: short notes on a syncopated 16th pattern, octave pops.
  const bassPat: [number, number, number][] = [[0, 0, 0.9], [3, 12, 0.7], [6, 0, 0.8], [8, 0, 0.9], [10, 12, 0.7], [11, 7, 0.6], [14, 10, 0.8]];
  const line: Buf = buf(len);
  prog.forEach((ch, b) => {
    for (const [s, semi, v] of bassPat) mixIn(line, bass(n(roots[ch]) * 2 * 2 ** (semi / 12), beat / 4 * 0.9, v, 1.3), Math.round((b * bar + (s * beat) / 4) * SR), 1, true);
  });
  place(base, line, 0, 0.95);
  for (let b = 0; b < bars; b++) place(base, rim(0.8), b * bar + beat * 1.5, 0.25, 0.4);
  for (let q = 0; q < bars * 4; q++) place(base, hat(false, 0.7), q * beat + beat / 2, 0.28, -0.3);

  // Breakbeat: kick 1 and the "a" of 2 and 3; snare 2 and 4 with ghosts; swung 16th hats.
  const swing = (s: number) => (s % 2 ? 0.08 * beat : 0);
  for (let b = 0; b < bars; b++) {
    const t0 = b * bar;
    for (const s of [0, 7, 10]) place(drums, kick(1), t0 + (s * beat) / 4, 0.95);
    for (const s of [4, 12]) place(drums, snare(1.2), t0 + (s * beat) / 4, 0.6, 0.05);
    for (const s of [6, 9, 15]) place(drums, snare(0.5), t0 + (s * beat) / 4 + swing(s), 0.18, 0.05);
    for (let s = 0; s < 16; s++) place(drums, hat(s === 14, s % 4 === 2 ? 1 : 0.55), t0 + (s * beat) / 4 + swing(s), 0.17, -0.25);
    if (b % 4 === 0) place(drums, crashCymbal(), t0, 0.22, 0.5);
  }

  // Brass stabs on the off-beats.
  const st = stereo(len);
  prog.forEach((ch, b) => {
    const notes = chords[ch].map(n);
    for (const [s, l] of [[2, 0.5], [6, 0.5], [11, 1]] as const) place(st, stab(notes, (l * beat) / 2), b * bar + (s * beat) / 4, 1.1, s === 6 ? 0.3 : -0.3);
  });
  addStereo(arp, st);
  addStereo(arp, reverb(st, 0.7, 0.5), 0.2);

  const lines = [
    'B4 - D5 - E5 - - - G5 - E5 - D5 - B4 -',
    'C5 - - - E5 - G5 - F#5 - - - D5 - - -',
    'B4 - D5 - E5 - - - G5 - A5 - B5 - - -',
    'A5 - G5 - E5 - - - D#5 - - - F#5 - - -',
    'E5 - G5 - B5 - - - A5 - G5 - E5 - D5 -',
    'C5 - - - E5 - G5 - F#5 - - - A5 - - -',
    'A5 - - - G5 - E5 - C5 - - - E5 - - -',
    'D#5 - - - F#5 - - - B5 - - - - - - -',
  ];
  const ld = stereo(len);
  lines.forEach((l, p) => { for (const m of melody(l)) place(ld, wahLead(n(m.note), (m.len * beat) / 2 - 0.02, 1), p * bar * 2 + (m.at * beat) / 2, 0.8); });
  addStereo(leadS, ld);
  addStereo(leadS, reverb(ld, 0.8, 0.45), 0.3);
  addStereo(leadS, pingPong(ld, beat * 0.5, 0.25, 2500), 0.2);
  return { base, drums, arp, lead: leadS };
}

export function garageLofi(): Stereo {
  const bpm = 76, beat = 60 / bpm, bar = beat * 4, bars = 16, len = bar * bars;
  const out = stereo(len);
  const voicings: [string, string[]][] = [
    ['G2', ['G3', 'B3', 'D4', 'F#4', 'A4']],
    ['F#2', ['F#3', 'A3', 'C#4', 'E4']],
    ['E2', ['E3', 'G3', 'B3', 'D4', 'F#4']],
    ['A2', ['A3', 'C#4', 'E4', 'G4', 'B4']],
  ];
  const keys = stereo(len);
  for (let b = 0; b < bars; b++) {
    const [root, chord] = voicings[b % 4];
    const t0 = b * bar;
    // Lazy chords: on 1 (long) and the "and" of 3, rolled.
    for (const [at, l, v] of [[0, 2.2, 0.9], [2.5, 1.3, 0.6]] as const)
      chord.forEach((x, k) => place(keys, epiano(hz(x), l * beat, v * 0.55), t0 + at * beat + k * 0.02, 1, (k / (chord.length - 1)) * 1.0 - 0.5));
    place(out, sub(hz(root) * 2, beat * 1.8), t0, 0.7);
    place(out, sub(hz(root) * 2, beat * 0.8), t0 + 2.5 * beat, 0.5);
    // Swung, soft drums (8th swing 62%).
    const sw = (e: number) => Math.floor(e / 2) * beat + (e % 2 ? beat * 0.62 : 0);
    for (const e of [0, 5]) place(out, kick(0.6), t0 + sw(e), 0.6);
    for (const e of [2, 6]) place(out, snare(0.6), t0 + sw(e), 0.2, 0.1);
    for (let e = 0; e < 8; e++) place(out, hat(false, e % 2 ? 0.5 : 0.8), t0 + sw(e), 0.11, -0.25);
  }
  // Tremolo on the keys, then reverb.
  for (let i = 0; i < keys.l.length; i++) {
    const tr = 0.85 + 0.15 * Math.sin((2 * Math.PI * i) / SR / (beat / 2));
    keys.l[i] *= tr;
    keys.r[i] *= 2 - tr - 0.15;
  }
  addStereo(out, keys);
  addStereo(out, reverb(keys, 0.85, 0.55), 0.3);
  const tune = [
    'B4 - - A4 B4 - D5 - - - - - . . . .',
    'C#5 - - - E5 - - - C#5 - - - . . . .',
    'B4 - - G4 B4 - D5 - F#5 - - - E5 - - -',
    'E5 - - - - - C#5 - - - - - . . . .',
  ];
  const mel = stereo(len);
  for (let half = 0; half < 2; half++)
    tune.forEach((line, p) => {
      if (half === 0 && p < 2) return; // the flute only joins late in the first half
      for (const m of melody(line)) place(mel, flute(hz(m.note), (m.len * beat) / 2), (half * 8 + p * 2) * bar + (m.at * beat) / 2, 0.75, 0.15);
    });
  addStereo(out, mel);
  addStereo(out, reverb(mel, 0.88, 0.5), 0.4);
  const v = vinyl(len, 1);
  place(out, v, 0, 0.6, -0.2);
  return out;
}

export function garageNight(): Stereo {
  const bpm = 96, beat = 60 / bpm, bar = beat * 4, bars = 16, len = bar * bars;
  const out = stereo(len);
  const prog: [string, string[]][] = [
    ['F2', ['F3', 'Ab3', 'C4', 'Eb4']],
    ['Db2', ['Db3', 'F3', 'Ab3', 'C4']],
    ['Ab2', ['Ab3', 'C4', 'Eb4', 'G4']],
    ['Eb2', ['Eb3', 'G3', 'Bb3', 'D4']],
  ];
  const pads = stereo(len);
  for (let b = 0; b < bars; b += 2) {
    const [root, chord] = prog[(b / 2) % 4];
    const f = chord.map(hz);
    place(pads, pad(f, bar * 2 - 0.1, 0.6, 1600, [0.994, 1.003]), b * bar, 0.6, -0.7);
    place(pads, pad(f, bar * 2 - 0.1, 0.6, 1600, [0.997, 1.006]), b * bar, 0.6, 0.7);
    for (let e = 0; e < 16; e++) place(out, bass(hz(root) * 2, beat / 2 * 0.8, e % 2 ? 0.6 : 0.85, 0.6), b * bar + (e * beat) / 2, 0.55);
    // Slow arp in 8ths over the two bars.
    const tones = [...f.map((x) => x * 2), f[0] * 4];
    const pat = [0, 1, 2, 3, 4, 3, 2, 1];
    for (let e = 0; e < 16; e++) place(pads, squarePluck(tones[pat[e % 8]], beat / 2 * 0.8, 0.8), b * bar + (e * beat) / 2, 0.55, e % 2 ? 0.4 : -0.4);
  }
  addStereo(out, pads);
  addStereo(out, pingPong(pads, beat * 0.75, 0.4, 2200), 0.25);
  addStereo(out, reverb(pads, 0.85, 0.5), 0.25);
  const drums = stereo(len);
  for (let b = 0; b < bars; b++) {
    for (let q = 0; q < 4; q++) {
      const t = b * bar + q * beat;
      if (q === 0 || q === 2) place(drums, kick(0.8), t, 0.6);
      if (q === 1 || q === 3) place(drums, snare(0.9), t, 0.3);
      place(drums, hat(false, 0.7), t + beat / 2, 0.12, 0.3);
    }
  }
  addStereo(out, drums);
  addStereo(out, reverb(drums, 0.88, 0.3), 0.22);
  const tune = [
    'C5 - - - - - Ab4 - C5 - Eb5 - - - - -',
    'F5 - - - - - Eb5 - C5 - - - - - - -',
    'Eb5 - - - - - C5 - Eb5 - G5 - - - - -',
    'F5 - - - G5 - - - Bb4 - - - - - - -',
  ];
  const mel = stereo(len);
  tune.forEach((line, p) => {
    for (const m of melody(line)) place(mel, lead(hz(m.note), (m.len * beat) / 2, 0.6), (8 + p * 2) * bar + (m.at * beat) / 2, 0.55);
  });
  for (const t of [0, 8]) place(mel, bell(hz('C6'), 2, 0.5), t * bar, 0.3, 0.4);
  addStereo(out, mel);
  addStereo(out, pingPong(mel, beat * 0.75, 0.4, 2000), 0.35);
  addStereo(out, reverb(mel, 0.9, 0.4), 0.45);
  return out;
}
