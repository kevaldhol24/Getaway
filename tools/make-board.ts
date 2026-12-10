/**
 * Builds the sound board: every sound and track in the game now, plus the variants in tools/audio/*Variants.ts, as
 * MP3s and a JSON list in an output folder (default /tmp/board). The page itself is tools/board.html (copied in).
 * Run: `npx tsx tools/make-board.ts [outDir]` (needs ffmpeg). Publish the folder as an artifact for Keval to listen.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SR, peakOf, wav, type Buf, type Stereo } from './audio/dsp';
import { VARIANTS } from './audio/sfxVariants';
import { chaseBreakout, chaseNightRun, garageLofi, garageNight } from './audio/musicVariants';

const OUT = process.argv[2] || '/tmp/board';
const PAD = 0.25;
mkdirSync(join(OUT, 'a'), { recursive: true });
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

function encode(file: string, channels: Buf[], kbps: number): void {
  const w = join('/tmp', `board-${file}.wav`);
  writeFileSync(w, wav(channels));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', w, '-codec:a', 'libmp3lame', '-b:a', `${kbps}k`, join(OUT, 'a', `${file}.mp3`)]);
  rmSync(w);
}
const padded = (x: Buf) => {
  const p = Math.round(PAD * SR);
  const out = new Float32Array(x.length + p);
  out.set(x);
  for (let i = 0; i < p; i++) out[x.length + i] = x[i % x.length];
  return out;
};
const LOOPS = new Set(['screech']);

/** Variant one-shots and loops, by group. */
const variants: Record<string, { name: string; file: string; loop?: number }[]> = {};
for (const [group, set] of Object.entries(VARIANTS)) {
  variants[group] = [];
  for (const [name, make] of Object.entries(set)) {
    const file = `${group}-${slug(name)}`;
    const x = make();
    if (LOOPS.has(group)) {
      encode(file, [padded(x)], 64);
      variants[group].push({ name, file, loop: x.length / SR });
    } else {
      encode(file, [x], 64);
      variants[group].push({ name, file });
    }
  }
}

/** Music variants: stems share one gain (as in make-audio.ts). */
const music: { id: string; name: string; files: Record<string, string>; loop: number }[] = [];
function addMusic(id: string, name: string, stems: Record<string, Stereo>): void {
  const n = Object.values(stems)[0].l.length;
  const sumL = new Float32Array(n), sumR = new Float32Array(n);
  for (const s of Object.values(stems)) for (let i = 0; i < n; i++) { sumL[i] += s.l[i]; sumR[i] += s.r[i]; }
  const g = 0.89 / (peakOf(sumL, sumR) || 1);
  const files: Record<string, string> = {};
  for (const [stem, s] of Object.entries(stems)) {
    const file = `${id}${stem ? `-${stem}` : ''}`;
    encode(file, [padded(s.l.map((v) => v * g)), padded(s.r.map((v) => v * g))], 80);
    files[stem || 'mix'] = file;
  }
  music.push({ id, name, files, loop: n / SR });
}
addMusic('chase-b', 'Chase B: Night run', chaseNightRun());
addMusic('chase-c', 'Chase C: Breakout', chaseBreakout());
addMusic('garage-b', 'Garage B: Lo-fi', { '': garageLofi() });
addMusic('garage-c', 'Garage C: Night garage', { '': garageNight() });

// The game's own files (the "A" of each group), copied as they are.
const game = JSON.parse(readFileSync('public/audio/audio.json', 'utf8')) as { pad: number; loops: Record<string, { loop: number }> };
const current = ['crash', 'knock', 'takedown', 'crate', 'splash', 'boom', 'spikes', 'cash', 'checkpoint', 'cpNew', 'cpMissed', 'repair', 'boostPick', 'shieldUp', 'starDrop', 'blocked', 'starUp', 'starDown', 'busted', 'bump', 'jump', 'tap', 'buy', 'levelUp', ...Object.keys(game.loops)];
for (const name of current) copyFileSync(`public/audio/${name}.mp3`, join(OUT, 'a', `game-${name}.mp3`));

// The list goes into the page itself (no extra request).
const data = JSON.stringify({ pad: PAD, gameLoops: game.loops, variants, music });
writeFileSync(join(OUT, 'index.html'), readFileSync('tools/board.html', 'utf8').replace('/*BOARD*/null', data));
console.log(`board in ${OUT}: ${Object.values(variants).flat().length} sound variants, ${music.length} music variants`);
