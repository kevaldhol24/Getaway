/**
 * Music: the calm garage track, and the chase track in four stems that come in as the stars climb (base always, drums
 * from 1 star, arp from 2, lead from 3). Before the police are after you the base plays muffled.
 */
import type { LoopHandle, Sound } from './Sound';

/** Levels of the music (on the music bus, under the player's Music volume). */
export const MUSIC = {
  garage: 0.7,
  /** Stem levels; a stem comes in from `from` stars. */
  stems: { base: { level: 0.95, from: 0 }, drums: { level: 0.95, from: 1 }, arp: { level: 0.85, from: 2 }, lead: { level: 0.85, from: 3 } },
  /** Cut-off of the muffled base before you're wanted (Hz), and fades (s). */
  calmTone: 900,
  pausedTone: 700,
  fade: 1.2,
};
type Stem = keyof typeof MUSIC.stems;

export class Music {
  private garage: LoopHandle | null = null;
  private stems: Partial<Record<Stem, LoopHandle>> = {};
  private want: 'garage' | 'chase' | null = null;
  private stars = -1;
  private wanted = false;
  /** Paused: everything plays at this share. */
  private dim = 1;

  constructor(private s: Sound) {
    s.onReady = () => this.want === 'garage' && this.toGarage();
  }

  /** Garage and results. Starts the garage track (if it isn't playing) and stops the chase. */
  toGarage(): void {
    this.want = 'garage';
    this.stopChase(MUSIC.fade);
    this.tone(false);
    if (!this.garage) {
      this.garage = this.s.loop('garage', 'music');
      this.garage?.set(MUSIC.garage);
    }
  }

  /** A run starts: the chase track from the top, in step, with only the base playing. */
  toChase(): void {
    this.want = 'chase';
    this.garage?.stop(0.6);
    this.garage = null;
    this.stopChase(0.1);
    this.tone(false);
    const at = this.s.now + 0.1;
    for (const stem of Object.keys(MUSIC.stems) as Stem[]) {
      const h = this.s.loop(`chase-${stem}`, 'music', at);
      if (h) this.stems[stem] = h;
    }
    this.stars = -1;
    this.dim = 1;
    this.update(0, false);
  }

  /** Each frame of a run: brings stems in or out with the stars. */
  update(stars: number, wanted: boolean): void {
    if (this.want !== 'chase' || (stars === this.stars && wanted === this.wanted)) return;
    this.stars = stars;
    this.wanted = wanted;
    for (const [stem, h] of Object.entries(this.stems) as [Stem, LoopHandle][]) {
      const st = MUSIC.stems[stem];
      const on = stem === 'base' || (wanted && stars >= st.from);
      h.set(on ? st.level * this.dim : 0);
    }
    const ctx = this.s.ctx;
    if (ctx && this.s.musicTone) this.s.musicTone.frequency.setTargetAtTime(this.dim < 1 ? MUSIC.pausedTone : wanted ? 20000 : MUSIC.calmTone, ctx.currentTime, 0.2);
  }

  /** Busted: the chase fades out under the sting. */
  bust(): void {
    this.want = null;
    this.stopChase(MUSIC.fade);
  }

  /** Paused: the music goes muffled and quieter. */
  pause(on: boolean): void {
    this.tone(on);
    this.dim = on ? 0.4 : 1;
    const st = this.stars;
    this.stars = -1;
    this.update(st, this.wanted);
  }

  private tone(muffled: boolean): void {
    const ctx = this.s.ctx;
    if (ctx && this.s.musicTone) this.s.musicTone.frequency.setTargetAtTime(muffled ? MUSIC.pausedTone : 20000, ctx.currentTime, 0.1);
  }

  private stopChase(fade: number): void {
    for (const h of Object.values(this.stems)) h?.stop(fade);
    this.stems = {};
  }
}
