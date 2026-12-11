/**
 * Music. In a run: a playlist of the three chase tracks Keval picked (sound board 2, 11 Dec 2026), starting with a
 * different one each run and crossfading into the next when one ends. The stars set how full it sounds: muffled and
 * quieter before you're wanted, opening up and getting louder as the stars climb. The garage plays Lunar Strings
 * (Keval's pick, sound board 3), crossfading into its own start when it ends.
 */
import type { Sound } from './Sound';

export const MUSIC = {
  /** Files in public/audio/ (tools/import-sounds.py). */
  chase: ['music-chase', 'music-cyber', 'music-vice'],
  garage: 'music-garage',
  /** Garage and results: full and a little quieter than a run. */
  garageLook: { tone: 20000, level: 0.6 },
  /** Low-pass cut-off (Hz) and level: before you're wanted, then by stars (index = stars, 1..5). */
  calm: { tone: 900, level: 0.55 },
  byStars: [
    { tone: 900, level: 0.55 },
    { tone: 2600, level: 0.7 },
    { tone: 6000, level: 0.8 },
    { tone: 20000, level: 0.85 },
    { tone: 20000, level: 0.92 },
    { tone: 20000, level: 1 },
  ],
  /** Paused: muffled and quieter. */
  paused: { tone: 700, level: 0.35 },
  /** Seconds of crossfade between tracks, and fade on a bust. */
  crossfade: 2,
  fade: 1.2,
  /** Ducked to this share while the police radio talks. */
  duck: 0.55,
};

type Track = { el: HTMLAudioElement; gain: GainNode };

export class Music {
  private track: Track | null = null;
  private next = Math.floor(Math.random() * MUSIC.chase.length);
  private paused = false;
  private duckBy = 1;
  private stars = -1;
  private wanted = false;
  private mode: 'off' | 'garage' | 'chase' = 'off';

  constructor(private s: Sound) {}

  /** Garage and results: the garage track (a run's track fades out first). */
  toGarage(): void {
    if (this.mode === 'garage' && this.track) return;
    this.stop(MUSIC.fade);
    this.mode = 'garage';
    this.paused = false;
    this.start(MUSIC.garage);
  }

  /** A run starts: the next track in the playlist, muffled until you're wanted. */
  toChase(): void {
    this.stop(0.3);
    this.mode = 'chase';
    this.paused = false;
    this.stars = -1;
    this.start(MUSIC.chase[this.next]);
    this.update(0, false);
  }

  private start(name: string): void {
    if (this.mode === 'chase') this.next = (MUSIC.chase.indexOf(name) + 1) % MUSIC.chase.length;
    const t = this.s.stream(name);
    if (!t) return;
    this.track = t;
    t.el.addEventListener('timeupdate', () => {
      // Near the end: crossfade into the next chase track, or into the garage track's own start.
      if (this.track === t && this.mode !== 'off' && t.el.duration && t.el.duration - t.el.currentTime < MUSIC.crossfade) {
        this.fadeOut(t, MUSIC.crossfade);
        this.start(this.mode === 'chase' ? MUSIC.chase[this.next] : name);
      }
    });
    // Before the first tap the browser refuses to play; the garage track then starts on that tap.
    t.el.play().catch(() => {
      const retry = () => { if (this.track === t) void t.el.play().catch(() => {}); };
      for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, retry, { once: true, capture: true });
    });
    this.apply(0.4);
  }

  /** Each frame of a run: the stars set the tone and level. */
  update(stars: number, wanted: boolean): void {
    if (this.mode !== 'chase' || (stars === this.stars && wanted === this.wanted)) return;
    this.stars = stars;
    this.wanted = wanted;
    this.apply(0.5);
  }

  /** Busted: the music fades out under the sting. */
  bust(): void {
    this.stop(MUSIC.fade);
  }

  pause(on: boolean): void {
    this.paused = on;
    this.apply(0.15);
  }

  /** The police radio is talking: the music dips under it. */
  duck(on: boolean): void {
    this.duckBy = on ? MUSIC.duck : 1;
    this.apply(0.15);
  }

  private apply(ease: number): void {
    const ctx = this.s.ctx;
    if (!ctx || !this.track) return;
    const look = this.paused ? MUSIC.paused : this.mode === 'garage' ? MUSIC.garageLook : this.wanted ? MUSIC.byStars[Math.min(5, Math.max(1, this.stars))] : MUSIC.calm;
    this.track.gain.gain.setTargetAtTime(look.level * this.duckBy, ctx.currentTime, ease);
    this.s.musicTone?.frequency.setTargetAtTime(look.tone, ctx.currentTime, ease);
  }

  private fadeOut(t: Track, seconds: number): void {
    const ctx = this.s.ctx;
    if (!ctx) return;
    t.gain.gain.setTargetAtTime(0, ctx.currentTime, seconds / 3);
    setTimeout(() => {
      t.el.pause();
      t.el.removeAttribute('src');
      t.el.load();
    }, seconds * 1000 + 300);
  }

  private stop(fade: number): void {
    this.mode = 'off';
    if (this.track) this.fadeOut(this.track, fade);
    this.track = null;
    const ctx = this.s.ctx;
    if (ctx) this.s.musicTone?.frequency.setTargetAtTime(20000, ctx.currentTime, 0.2);
  }
}
