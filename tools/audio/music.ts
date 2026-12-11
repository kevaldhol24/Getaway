/**
 * The two music tracks, made in code. Each returns named stereo stems of exactly one loop, so they loop seamlessly.
 *
 * - Chase (128 bpm, A minor, 16 bars = 30 s): `base` (bass, pad, soft hats) always plays in a run; `drums` come in at
 *   1 star, `arp` at 2, `lead` at 3 (src/audio/music.ts sets the levels).
 * - Garage (88 bpm, 16 bars): one stereo file, calm electric piano, sub bass, soft drums, a bell tune in the second half.
 */
import { SR, addStereo, buf, hz, mixIn, pingPong, place, reverb, stereo, type Buf, type Stereo } from './dsp';
import { bass, bell, clap, crashCymbal, epiano, hat, kick, lead, pad, pluck, rim, snare, sub } from './instruments';

const CHORDS: Record<string, string[]> = {
  Am: ['A', 'C', 'E'], F: ['F', 'A', 'C'], C: ['C', 'E', 'G'], G: ['G', 'B', 'D'], E: ['E', 'G#', 'B'],
};
const BASS_ROOT: Record<string, string> = { Am: 'A2', F: 'F2', C: 'C3', G: 'G2', E: 'E2' };

/** Parses a melody line on an 8th-note grid: a note starts it, "-" holds it, "." rests. */
export function melody(line: string): { note: string; at: number; len: number }[] {
  const out: { note: string; at: number; len: number }[] = [];
  line.trim().split(/\s+/).forEach((tok, i) => {
    if (tok === '-') { if (out.length) out[out.length - 1].len++; }
    else if (tok !== '.') out.push({ note: tok, at: i, len: 1 });
  });
  return out;
}

export function chase(): Record<'base' | 'drums' | 'arp' | 'lead', Stereo> {
  const bpm = 128, beat = 60 / bpm, bar = beat * 4, bars = 16, len = bar * bars;
  const prog = ['Am', 'Am', 'F', 'F', 'C', 'C', 'G', 'G', 'Am', 'Am', 'F', 'F', 'C', 'C', 'G', 'E'];
  const base = stereo(len), drums = stereo(len), arp = stereo(len), leadS = stereo(len);

  // Bass: driving 8ths, the octave on the 3rd and 7th, pumped by an imaginary kick (ducks on every beat).
  const bassLine: Buf = buf(len);
  prog.forEach((ch, b) => {
    for (let e = 0; e < 8; e++) {
      const f = hz(BASS_ROOT[ch]) * (e === 2 || e === 6 ? 2 : 1);
      mixIn(bassLine, bass(f, beat / 2 * 0.9, e % 2 ? 0.8 : 1, 0.9), Math.round((b * bar + e * beat / 2) * SR), 1, true);
    }
  });
  for (let i = 0; i < bassLine.length; i++) {
    const inBeat = (i / SR) % beat;
    bassLine[i] *= 0.55 + 0.45 * Math.min(1, inBeat / 0.18);
  }
  place(base, bassLine, 0, 0.9);
  // Pad: the chord, two bars at a time, wide.
  for (let b = 0; b < bars; b += 2) {
    const notes = CHORDS[prog[b]].map((n) => hz(`${n}4`) / (n === 'A' || n === 'G' || n === 'G#' || n === 'B' ? 2 : 1));
    place(base, pad(notes, bar * 2 - 0.1, 0.5, 1300, [0.994, 1.003]), b * bar, 0.55, -0.6);
    place(base, pad(notes, bar * 2 - 0.1, 0.5, 1300, [0.997, 1.006]), b * bar, 0.55, 0.6);
  }
  // Soft off-beat hats in the base, so it moves before the drums come in.
  for (let q = 0; q < bars * 4; q++) place(base, hat(false, 0.5), q * beat + beat / 2, 0.35, 0.3);

  // Drums.
  for (let b = 0; b < bars; b++) {
    for (let q = 0; q < 4; q++) {
      const t = b * bar + q * beat;
      place(drums, kick(), t, 0.95);
      if (q === 1 || q === 3) { place(drums, snare(), t, 0.5, 0.05); place(drums, clap(), t, 0.35, -0.1); }
      place(drums, hat(true, 0.6), t + beat / 2, 0.22, 0.25);
      for (let s = 0; s < 4; s++) if (s !== 2) place(drums, hat(false, s === 0 ? 0.5 : 0.8), t + (s * beat) / 4, 0.18, -0.25);
    }
    if (b === 0 || b === 8) place(drums, crashCymbal(), b * bar, 0.28, -0.4);
    // A snare roll into the next phrase.
    if (b === 7 || b === 15) for (let s = 0; s < 4; s++) place(drums, snare(), b * bar + 3 * beat + (s * beat) / 4, 0.25 + 0.08 * s, 0.1);
  }

  // Arp: 16ths up and down the chord, with a ping-pong echo.
  const pattern = [0, 1, 2, 3, 2, 1, 0, 1];
  const dry = stereo(len);
  prog.forEach((ch, b) => {
    const tones = [...CHORDS[ch].map((n) => hz(`${n}4`)), hz(`${CHORDS[ch][0]}5`)];
    for (let s = 0; s < 16; s++) {
      const f = tones[pattern[s % 8]];
      place(dry, pluck(f, beat / 4 * 0.8, s % 4 === 0 ? 1 : 0.7), b * bar + (s * beat) / 4, 0.9, s % 2 ? 0.25 : -0.25);
    }
  });
  addStereo(arp, dry);
  addStereo(arp, pingPong(dry, beat * 0.75, 0.38, 2500), 0.45);

  // Lead tune, with reverb.
  const lines = [
    'E5 - - D5 E5 - G5 - A5 - - G5 E5 - D5 -',
    'C5 - - D5 C5 - A4 - C5 - D5 - E5 - - -',
    'G5 - - E5 G5 - A5 - G5 - E5 - D5 - C5 -',
    'D5 - - B4 D5 - E5 - D5 - B4 - G4 - - -',
    'A5 - - G5 A5 - C6 - B5 - - A5 G5 - E5 -',
    'C5 - - D5 C5 - A4 - C5 - D5 - E5 - - -',
    'G5 - - E5 G5 - A5 - G5 - E5 - D5 - C5 -',
    'D5 - - B4 D5 - - - G#4 - B4 - E5 - - -',
  ];
  const leadDry = stereo(len);
  lines.forEach((line, p) => {
    for (const n of melody(line)) place(leadDry, lead(hz(n.note), (n.len * beat) / 2 - 0.02), p * bar * 2 + (n.at * beat) / 2, 0.85, 0);
  });
  addStereo(leadS, leadDry);
  addStereo(leadS, pingPong(leadDry, beat * 0.75, 0.3, 2200), 0.3);
  addStereo(leadS, reverb(leadDry, 0.82, 0.45), 0.35);

  // A little room on the base and drums.
  addStereo(base, reverb(base, 0.7, 0.5), 0.15);
  addStereo(drums, reverb(drums, 0.6, 0.6), 0.08);
  return { base, drums, arp, lead: leadS };
}

export function garage(): Stereo {
  const bpm = 88, beat = 60 / bpm, bar = beat * 4, bars = 16, len = bar * bars;
  const out = stereo(len);
  const voicings: [string, string[]][] = [
    ['A2', ['A3', 'C4', 'E4', 'G4', 'B4']],
    ['F2', ['F3', 'A3', 'C4', 'E4', 'G4']],
    ['D2', ['D3', 'F3', 'A3', 'C4', 'E4']],
    ['E2', ['E3', 'G#3', 'B3', 'D4', 'F#4']],
  ];
  const keys = stereo(len);
  for (let b = 0; b < bars; b++) {
    const [root, chord] = voicings[Math.floor(b / 2) % 4];
    const t0 = b * bar;
    // Electric piano: on 1, the "and" of 2, and 4, strummed a little.
    for (const [at, l, v] of [[0, 1.5, 1], [1.5, 1, 0.7], [3, 0.9, 0.55]] as const)
      chord.forEach((n, k) => place(keys, epiano(hz(n), l * beat, v * 0.55), t0 + at * beat + k * 0.012, 1, (k / (chord.length - 1)) * 1.2 - 0.6));
    // Sub bass.
    place(out, sub(hz(root) * 2, beat * 1.4), t0, 0.75);
    place(out, sub(hz(root) * 2, beat * 0.45), t0 + 2.5 * beat, 0.55);
    place(out, sub(hz(root) * 3, beat * 0.9), t0 + 3 * beat, 0.45);
    // Soft drums with a swing on the 8ths.
    place(out, kick(0.55), t0, 0.7);
    place(out, kick(0.45), t0 + 2.5 * beat, 0.6);
    place(out, rim(0.9), t0 + beat, 0.35, 0.15);
    place(out, snare(0.5), t0 + 3 * beat, 0.22, 0.1);
    for (let e = 0; e < 8; e++) place(out, hat(false, e % 2 ? 0.55 : 0.8), t0 + Math.floor(e / 2) * beat + (e % 2 ? beat * 0.6 : 0), 0.13, -0.3);
  }
  addStereo(out, keys);
  addStereo(out, reverb(keys, 0.85, 0.5), 0.35);
  // Second half: a slow bell tune.
  const tune = [
    'E5 - - - G5 - A5 - - - - - . . . .',
    'C5 - - - E5 - G5 - - - E5 - . . . .',
    'F5 - - - E5 - D5 - - - C5 - . . . .',
    'B4 - - - - - G#4 - - - - - . . . .',
  ];
  const bells = stereo(len);
  tune.forEach((line, p) => {
    for (const n of melody(line)) place(bells, bell(hz(n.note), 1.8, 0.8), (8 + p * 2) * bar + (n.at * beat) / 2, 0.7, 0.2);
  });
  addStereo(out, bells);
  addStereo(out, pingPong(bells, beat * 1.5, 0.35, 2000), 0.35);
  addStereo(out, reverb(bells, 0.85, 0.4), 0.4);
  return out;
}
