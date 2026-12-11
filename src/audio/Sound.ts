import { RADIO_FILES } from './radio';
/**
 * The game's audio: one AudioContext, music, sound, siren and radio buses (each with its own slider in Settings), the
 * sound files from public/audio/ (all made in code by tools/make-audio.ts) and helpers to play one-shots and loops.
 *
 * Browsers only let audio start after a tap or key, so the context starts suspended and `unlock` resumes it on the
 * first one. The files load in the background after the garage shows; anything asked for before it's loaded is
 * simply skipped. Hidden tab or app → everything is suspended (no sound in the background).
 */

/** A Settings → Sound slider (0-100) to a gain: squared, so the slider feels even to the ear. */
const sliderGain = (v: number) => (Math.max(0, Math.min(100, v)) / 100) ** 2;

/** The buses, each with its own slider: music, sound effects, police sirens, police radio. */
export type Bus = 'music' | 'sfx' | 'siren' | 'radio';

/** LAME's lead-in (encoder + decoder delay) in seconds, for browsers that keep it when decoding an MP3. */
const MP3_LEAD_IN = 1105 / 44100;

interface Manifest { pad: number; loops: Record<string, { loop: number }> }

/** One-shot files in public/audio/ (recorded ones from tools/import-sounds.py, the rest from tools/make-audio.ts). */
const ONE_SHOTS = ['crash', 'knock', 'takedown', 'crate', 'splash', 'boom', 'spikes', 'cpNew', 'cpMissed', 'power', 'blocked', 'starUp', 'starDown', 'busted', 'bump', 'jump', 'shot', 'tap', 'tap2', 'buy', 'confirm', 'levelUp'];

/** A playing loop: change its volume, pitch and pan smoothly; stop it. */
export interface LoopHandle {
  set(gain: number, rate?: number, pan?: number): void;
  stop(fade?: number): void;
}

export class Sound {
  readonly ctx: AudioContext | null;
  readonly music: GainNode | null;
  readonly sfx: GainNode | null;
  readonly siren: GainNode | null;
  readonly radio: GainNode | null;
  /** Low-pass on the music (closed a little in the pause menu). */
  readonly musicTone: BiquadFilterNode | null;
  private buffers = new Map<string, AudioBuffer>();
  private loopInfo = new Map<string, { start: number; end: number }>();
  private unlocked = false;
  /** Last start time of each one-shot (the same sound isn't stacked within a few ms). */
  private lastPlay = new Map<string, number>();
  /** Called once every file has loaded. */
  onReady: () => void = () => {};

  constructor() {
    const AC = (globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
      ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) {
      this.ctx = this.music = this.sfx = this.siren = this.radio = this.musicTone = null;
      return;
    }
    this.ctx = new AC({ latencyHint: 'interactive' });
    // A gentle limiter at the end keeps a pile-up of crashes from clipping.
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.knee.value = 6;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    limiter.connect(this.ctx.destination);
    this.music = this.ctx.createGain();
    this.musicTone = this.ctx.createBiquadFilter();
    this.musicTone.type = 'lowpass';
    this.musicTone.frequency.value = 20000;
    this.music.connect(this.musicTone).connect(limiter);
    this.sfx = this.ctx.createGain();
    this.sfx.connect(limiter);
    this.siren = this.ctx.createGain();
    this.siren.connect(limiter);
    this.radio = this.ctx.createGain();
    this.radio.connect(limiter);
    const wake = () => this.unlock();
    for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, wake, { capture: true });
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx || !this.unlocked) return;
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    });
  }

  /** Slider values 0-100 from Settings → Sound. */
  setVolumes(v: { volMusic: number; volSound: number; volSiren: number; volRadio: number }): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.music!.gain.setTargetAtTime(sliderGain(v.volMusic), t, 0.05);
    this.sfx!.gain.setTargetAtTime(sliderGain(v.volSound), t, 0.05);
    this.siren!.gain.setTargetAtTime(sliderGain(v.volSiren), t, 0.05);
    this.radio!.gain.setTargetAtTime(sliderGain(v.volRadio), t, 0.05);
  }

  private bus(b: Bus): GainNode {
    return b === 'music' ? this.music! : b === 'siren' ? this.siren! : b === 'radio' ? this.radio! : this.sfx!;
  }

  unlock(): void {
    if (!this.ctx || document.hidden) return;
    this.unlocked = true;
    if (this.ctx.state !== 'running') void this.ctx.resume();
  }

  get now(): number {
    return this.ctx?.currentTime ?? 0;
  }

  has(name: string): boolean {
    return this.buffers.has(name);
  }

  /**
   * A music track, streamed (never decoded whole: a few minutes of decoded music is tens of MB on a phone) through
   * the music bus. Returns the element and its gain, or null without audio.
   */
  stream(name: string, base = './audio/'): { el: HTMLAudioElement; gain: GainNode } | null {
    if (!this.ctx) return null;
    const el = new Audio(`${base}${name}.mp3`);
    el.preload = 'auto';
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    this.ctx.createMediaElementSource(el).connect(gain).connect(this.music!);
    return { el, gain };
  }

  /** Loads every file in the background (a few at a time); missing or broken files are skipped. */
  async load(base = './audio/'): Promise<void> {
    if (!this.ctx) return;
    let manifest: Manifest;
    try {
      manifest = await (await fetch(`${base}audio.json`)).json();
    } catch {
      return;
    }
    // The run's loops first (the engine and tyres are heard at once), then the one-shots and radio lines.
    const names = [...Object.keys(manifest.loops), ...ONE_SHOTS, ...RADIO_FILES];
    const one = async (name: string) => {
      try {
        const data = await (await fetch(`${base}${name}.mp3`)).arrayBuffer();
        const b = await this.ctx!.decodeAudioData(data);
        const loop = manifest.loops[name];
        if (loop) {
          // Browsers that trim the MP3 lead-in give exactly loop + pad; others keep the lead-in at the start.
          const lead = b.duration - (loop.loop + manifest.pad) > MP3_LEAD_IN * 0.5 ? MP3_LEAD_IN : 0;
          this.loopInfo.set(name, { start: lead, end: lead + loop.loop });
        }
        this.buffers.set(name, b);
      } catch {
        /* skip it */
      }
    };
    this.onReady();
    for (let i = 0; i < names.length; i += 4) await Promise.all(names.slice(i, i + 4).map(one));
  }

  /** Plays a one-shot (on the sound bus unless told). `pan` -1..1; `rate` changes its pitch. */
  play(name: string, gain = 1, pan = 0, rate = 1, delay = 0, bus: Bus = 'sfx'): void {
    const b = this.buffers.get(name);
    if (!this.ctx || !b || gain <= 0.01 || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + delay;
    if (t - (this.lastPlay.get(name) ?? -1) < 0.05) return;
    this.lastPlay.set(name, t);
    const src = this.ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    let out: AudioNode = g;
    if (pan) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      out = p;
    }
    src.connect(g);
    out.connect(this.bus(bus));
    src.start(t);
  }

  /** Starts a loop on a bus (silent until `set`), from `at` (context time) so several can start in step. */
  loop(name: string, bus: Bus, at = 0, gain = 0): LoopHandle | null {
    const b = this.buffers.get(name);
    const info = this.loopInfo.get(name);
    if (!this.ctx || !b || !info) return null;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.loop = true;
    src.loopStart = info.start;
    src.loopEnd = info.end;
    const g = ctx.createGain();
    g.gain.value = gain;
    const p = ctx.createStereoPanner();
    src.connect(g).connect(p).connect(this.bus(bus));
    src.start(Math.max(at, ctx.currentTime), info.start);
    let stopped = false;
    return {
      set(gain: number, rate?: number, pan?: number) {
        if (stopped) return;
        const t = ctx.currentTime;
        g.gain.setTargetAtTime(gain, t, 0.06);
        if (rate !== undefined) src.playbackRate.setTargetAtTime(rate, t, 0.08);
        if (pan !== undefined) p.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), t, 0.08);
      },
      stop(fade = 0.15) {
        if (stopped) return;
        stopped = true;
        const t = ctx.currentTime;
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(0, t + fade);
        src.stop(t + fade + 0.05);
      },
    };
  }
}
