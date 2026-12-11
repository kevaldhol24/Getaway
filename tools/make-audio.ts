/**
 * Makes every sound and music file of the game into public/audio/ (all made in code by tools/audio/, no samples).
 * Needs ffmpeg (for MP3). Run: `npx tsx tools/make-audio.ts` (add names to make only some, e.g. `crash garage`).
 *
 * Loops are written with their first `PAD` seconds repeated at the end, and their loop length goes into
 * public/audio/audio.json, so the game can loop them exactly even when a browser keeps the MP3 encoder's lead-in.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SR, peakOf, wav, type Buf, type Stereo } from './audio/dsp';
import { LOOPS, ONE_SHOTS } from './audio/sfx';
import { chase, garage } from './audio/music';

const OUT = 'public/audio';
const TMP = '/tmp/getaway-audio';
const PAD = 0.25;
const only = process.argv.slice(2);
/**
 * Sounds now taken from recordings (tools/import-sounds.py, Keval's picks of 11 Dec 2026) are no longer made here, and
 * the code-made music is retired (the synth parts stay for the sound boards). Name one to make it anyway.
 */
const RECORDED = ['crash', 'knock', 'takedown', 'boom', 'splash', 'tap', 'buy', 'engine', 'screech', 'rotor', 'cash', 'checkpoint', 'repair', 'boostPick', 'shieldUp', 'starDrop', 'chase', 'garage', 'crate', 'bump', 'levelUp', 'cpNew', 'siren'];
const want = (name: string) => (only.length ? only.includes(name) : !RECORDED.includes(name));
mkdirSync(OUT, { recursive: true });
mkdirSync(TMP, { recursive: true });

// Keeps what tools/import-sounds.py wrote (its loops and music).
const MANIFEST = join(OUT, 'audio.json');
const saved = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : { loops: {} };
const manifest: Record<string, { loop: number }> = saved.loops;

function encode(name: string, channels: Buf[], kbps: number): void {
  const w = join(TMP, `${name}.wav`);
  writeFileSync(w, wav(channels));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', w, '-codec:a', 'libmp3lame', '-b:a', `${kbps}k`, join(OUT, `${name}.mp3`)]);
  rmSync(w);
}

/** A loop plus its first PAD seconds again. */
const padded = (x: Buf) => {
  const p = Math.round(PAD * SR);
  const out = new Float32Array(x.length + p);
  out.set(x);
  for (let i = 0; i < p; i++) out[x.length + i] = x[i % x.length];
  return out;
};

for (const [name, make] of Object.entries(ONE_SHOTS)) if (want(name)) encode(name, [make()], 64);
for (const [name, make] of Object.entries(LOOPS))
  if (want(name)) {
    const x = make();
    manifest[name] = { loop: x.length / SR };
    encode(name, [padded(x)], 64);
  }

/** Music: the stems of one song share one gain, so they sum to a full mix that peaks just under 0 dB. */
function music(stems: Record<string, Stereo>, prefix: string): void {
  const n = Object.values(stems)[0].l.length;
  const sumL = new Float32Array(n), sumR = new Float32Array(n);
  for (const s of Object.values(stems)) for (let i = 0; i < n; i++) { sumL[i] += s.l[i]; sumR[i] += s.r[i]; }
  const g = 0.89 / (peakOf(sumL, sumR) || 1);
  for (const [stem, s] of Object.entries(stems)) {
    const name = prefix + stem;
    manifest[name] = { loop: n / SR };
    encode(name, [padded(s.l.map((v) => v * g)), padded(s.r.map((v) => v * g))], 80);
  }
}
if (want('chase')) music(chase(), 'chase-');
if (want('garage')) music({ '': garage() }, 'garage');

writeFileSync(MANIFEST, JSON.stringify({ ...saved, pad: PAD, loops: manifest }, null, 1) + '\n');
console.log(`made ${Object.keys(ONE_SHOTS).length} sounds, ${Object.keys(manifest).length} loops into ${OUT}`);
