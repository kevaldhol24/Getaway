/**
 * Police radio chatter (Keval, 11 Dec 2026): short lines over a crackly police radio when the chase changes: you're
 * wanted, each new star (backup, spikes, roadblock, helicopter), a police car wrecked, the police losing you, and the
 * end of the run. Files come from tools/make-radio.sh; one variant is picked at random. Lines never pile up: one at a
 * time with a short gap, and the music dips under them. Settings → Sound → Police radio turns them off.
 */
import type { SimEvent } from '../sim/state';
import type { Music } from './music';
import type { Sound } from './Sound';

/** Event → how many variants there are (radio-<event>-<n>.mp3). */
const LINES = { wanted: 2, backup: 2, spikes: 2, roadblock: 2, heli: 2, takedown: 3, lost: 2, busted: 2, drowned: 1 } as const;
type Line = keyof typeof LINES;
/** Which line each new star level says. */
const STAR_LINE: Record<number, Line> = { 1: 'wanted', 2: 'backup', 3: 'spikes', 4: 'roadblock', 5: 'heli' };

export const RADIO = {
  level: 0.75,
  /** Seconds of quiet after a line before the next may play, and the share of takedowns that get a line. */
  gap: 4,
  takedownChance: 0.4,
  /** Roughly how long a line lasts (s), for ducking the music. */
  length: 3.2,
};

export const RADIO_FILES = Object.entries(LINES).flatMap(([e, n]) => Array.from({ length: n }, (_, i) => `radio-${e}-${i + 1}`));

export class Radio {
  on = true;
  private quietUntil = 0;
  private last: Partial<Record<Line, number>> = {};
  private undock = 0;

  constructor(private s: Sound, private music: Music) {}

  /** A new run: the first star always gets its line. */
  reset(): void {
    this.quietUntil = 0;
  }

  event(ev: SimEvent): void {
    if (ev.type === 'star' && ev.up && STAR_LINE[ev.stars]) this.say(STAR_LINE[ev.stars]);
    else if (ev.type === 'star' && !ev.up && ev.stars === 0) this.say('lost');
    else if (ev.type === 'takedown' && Math.random() < RADIO.takedownChance) this.say('takedown');
    else if (ev.type === 'busted') this.say(ev.by === 'drowned' ? 'drowned' : 'busted', true);
  }

  private say(line: Line, always = false): void {
    if (!this.on) return;
    const now = this.s.now;
    if (!always && now < this.quietUntil) return;
    // Not the same variant twice in a row.
    const n = LINES[line];
    let pick = 1 + Math.floor(Math.random() * n);
    if (n > 1 && pick === this.last[line]) pick = (pick % n) + 1;
    this.last[line] = pick;
    const name = `radio-${line}-${pick}`;
    if (!this.s.has(name)) return;
    this.s.play(name, RADIO.level, 0, 1, always ? 0.6 : 0, 'radio');
    this.quietUntil = now + RADIO.length + RADIO.gap;
    this.music.duck(true);
    clearTimeout(this.undock);
    this.undock = window.setTimeout(() => this.music.duck(false), RADIO.length * 1000);
  }
}
