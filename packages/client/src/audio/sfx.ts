/**
 * All sounds are synthesized with the Web Audio API: no audio files, no licenses to track.
 * Browsers only allow audio after a user gesture, so the context is created lazily and
 * resumed on the first key press or click.
 */

const MUTE_KEY = 'toot-tube:muted';

export interface FartVoice {
  stop(): void;
}

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private muted = false;

  constructor() {
    try {
      this.muted = window.localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    const unlock = () => this.resume();
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', unlock);
  }

  get isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      window.localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // Not remembered: fine.
    }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.ctx.currentTime, 0.02);
    return this.muted;
  }

  private resume() {
    const ctx = this.audio();
    if (ctx && ctx.state === 'suspended') void ctx.resume();
  }

  private audio(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return this.ctx;
  }

  private ready(): { ctx: AudioContext; out: GainNode; noise: AudioBuffer } | null {
    const ctx = this.audio();
    if (!ctx || !this.master || !this.noise || ctx.state !== 'running') return null;
    return { ctx, out: this.master, noise: this.noise };
  }

  /**
   * A sustained fart that lasts until stop(). `pitch` is the base frequency in Hz
   * (lower = bigger animal). Each call is slightly different.
   */
  fart(pitch: number): FartVoice {
    const r = this.ready();
    if (!r) return { stop() {} };
    const { ctx, out, noise } = r;
    const now = ctx.currentTime;
    const base = pitch * (0.9 + Math.random() * 0.2);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(0.32, now + 0.04);
    env.connect(out);

    // Buzzy body: a sawtooth through a low-pass filter.
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base * 1.25, now);
    osc.frequency.exponentialRampToValueAtTime(base, now + 0.15);
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = base * 7;
    low.Q.value = 4;

    // "Flutter": a fast wobble of the volume, the part that makes it sound like a fart.
    const flutter = ctx.createGain();
    flutter.gain.value = 0.6;
    const lfo = ctx.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 16 + Math.random() * 12;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.4;
    lfo.connect(lfoDepth).connect(flutter.gain);

    // Slow pitch drift so long farts are not a flat tone.
    const drift = ctx.createOscillator();
    drift.frequency.value = 2 + Math.random() * 2;
    const driftDepth = ctx.createGain();
    driftDepth.gain.value = base * 0.12;
    drift.connect(driftDepth).connect(osc.frequency);

    osc.connect(low).connect(flutter).connect(env);

    // A little breathy noise on top.
    const hiss = ctx.createBufferSource();
    hiss.buffer = noise;
    hiss.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 500 + Math.random() * 300;
    band.Q.value = 1.2;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.25;
    hiss.connect(band).connect(hissGain).connect(flutter);

    const sources = [osc, lfo, drift, hiss];
    sources.forEach((s) => s.start(now));

    let stopped = false;
    return {
      stop: () => {
        if (stopped) return;
        stopped = true;
        const t = ctx.currentTime;
        env.gain.cancelScheduledValues(t);
        env.gain.setValueAtTime(env.gain.value, t);
        env.gain.linearRampToValueAtTime(0, t + 0.12);
        // A falling "pfft" at the end.
        osc.frequency.cancelScheduledValues(t);
        osc.frequency.setValueAtTime(osc.frequency.value, t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, base * 0.6), t + 0.12);
        sources.forEach((s) => s.stop(t + 0.15));
        setTimeout(() => env.disconnect(), 300);
      },
    };
  }

  /** Thump of the tube hitting a rock or a bank. `strength` 0..1. */
  thump(strength: number) {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5 * Math.min(1, strength), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    g.connect(out);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.2);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /** The tube popping: a noise burst and a squeaky deflate. */
  pop() {
    const r = this.ready();
    if (!r) return;
    const { ctx, out, noise } = r;
    const now = ctx.currentTime;

    const burst = ctx.createBufferSource();
    burst.buffer = noise;
    const high = ctx.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 900;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.7, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    burst.connect(high).connect(bg).connect(out);
    burst.start(now);
    burst.stop(now + 0.2);

    const squeak = ctx.createOscillator();
    squeak.type = 'triangle';
    squeak.frequency.setValueAtTime(900, now + 0.05);
    squeak.frequency.exponentialRampToValueAtTime(140, now + 0.9);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0, now);
    sg.gain.linearRampToValueAtTime(0.18, now + 0.08);
    sg.gain.linearRampToValueAtTime(0, now + 0.95);
    squeak.connect(sg).connect(out);
    squeak.start(now);
    squeak.stop(now + 1);
  }

  private notes(freqs: number[], step: number, type: OscillatorType, volume: number) {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    freqs.forEach((f, i) => {
      const t = now + i * step;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(volume, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + step * 2.5);
      g.connect(out);
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = f;
      osc.connect(g);
      osc.start(t);
      osc.stop(t + step * 2.6);
    });
  }

  /** A poop landing in the water. */
  plop() {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    g.connect(out);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.12);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  checkpoint() {
    this.notes([660, 990], 0.1, 'triangle', 0.25);
  }

  victory() {
    this.notes([523, 659, 784, 1047, 784, 1047], 0.12, 'square', 0.12);
  }
}

export const sfx = new Sfx();
