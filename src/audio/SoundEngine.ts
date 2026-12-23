import type { SimState } from '../sim/types';

/**
 * Pure Web Audio API procedural sound synthesizer (zero external audio files):
 * - Multi-layered Raptor methalox roar (filtered brown/pink noise + sub-bass rumble + supersonic crackle)
 * - 13 -> 3 engine cutoff thump
 * - Metallic Mechazilla chopsticks catch clamp
 * - Engine-out warning chirp
 * - Deep RUD methalox explosion shockwave
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private roarGain: GainNode | null = null;
  private roarFilter: BiquadFilterNode | null = null;
  private crackleGain: GainNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private subGain: GainNode | null = null;

  private muted = false;
  private volume = 0.45;
  private initialized = false;
  private prevActiveEngines = 0;

  unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;
      master.connect(ctx.destination);
      this.masterGain = master;

      // 3-second looping brown-pink noise buffer for deep Raptor rocket roar
      const sampleRate = ctx.sampleRate;
      const len = sampleRate * 3;
      const roarBuf = ctx.createBuffer(1, len, sampleRate);
      const data = roarBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.045 * white) / 1.045;
        data[i] = Math.max(-1, Math.min(1, lastOut * 3.8 + white * 0.14));
      }

      const roarSrc = ctx.createBufferSource();
      roarSrc.buffer = roarBuf;
      roarSrc.loop = true;

      const roarFilter = ctx.createBiquadFilter();
      roarFilter.type = 'lowpass';
      roarFilter.frequency.value = 340;
      roarFilter.Q.value = 0.7;

      const roarGain = ctx.createGain();
      roarGain.gain.value = 0;

      roarSrc.connect(roarFilter);
      roarFilter.connect(roarGain);
      roarGain.connect(master);
      roarSrc.start();

      // Supersonic rocket exhaust "crackle" buffer (sharp asymmetric impulses!)
      const crackleBuf = ctx.createBuffer(1, len, sampleRate);
      const cData = crackleBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const r = Math.random();
        cData[i] = r > 0.985 ? (Math.random() * 2 - 1) * 0.95 : (Math.random() * 2 - 1) * 0.08;
      }
      const crackleSrc = ctx.createBufferSource();
      crackleSrc.buffer = crackleBuf;
      crackleSrc.loop = true;

      const crackleFilter = ctx.createBiquadFilter();
      crackleFilter.type = 'bandpass';
      crackleFilter.frequency.value = 1150;
      crackleFilter.Q.value = 0.9;

      const crackleGain = ctx.createGain();
      crackleGain.gain.value = 0;

      crackleSrc.connect(crackleFilter);
      crackleFilter.connect(crackleGain);
      crackleGain.connect(master);
      crackleSrc.start();

      // Sub-bass chamber rumble (46 Hz)
      const subOsc = ctx.createOscillator();
      subOsc.type = 'sawtooth';
      subOsc.frequency.value = 44;

      const subFilter = ctx.createBiquadFilter();
      subFilter.type = 'lowpass';
      subFilter.frequency.value = 95;

      const subGain = ctx.createGain();
      subGain.gain.value = 0;

      subOsc.connect(subFilter);
      subFilter.connect(subGain);
      subGain.connect(master);
      subOsc.start();

      this.roarFilter = roarFilter;
      this.roarGain = roarGain;
      this.crackleGain = crackleGain;
      this.subOsc = subOsc;
      this.subGain = subGain;
      this.initialized = true;
    } catch {
      // Audio unavailable (headless / restricted environment)
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  update(state: SimState, paused: boolean): void {
    if (!this.initialized || !this.ctx || !this.roarGain || !this.roarFilter || !this.crackleGain || !this.subGain || !this.subOsc) {
      return;
    }

    const now = this.ctx.currentTime;
    if (paused || state.status === 'ready' || state.status === 'crashed') {
      this.roarGain.gain.setTargetAtTime(0, now, 0.08);
      this.crackleGain.gain.setTargetAtTime(0, now, 0.08);
      this.subGain.gain.setTargetAtTime(0, now, 0.08);
      this.prevActiveEngines = state.activeEngines;
      return;
    }

    // 13 -> 3 cutoff acoustic thump
    if (this.prevActiveEngines === 13 && state.activeEngines <= 3) {
      this.playThump(75, 0.35, 0.45);
    }
    this.prevActiveEngines = state.activeEngines;

    const thrustNorm = Math.min(1.6, state.thrustN / 6.9e6);
    const proximity = 1 / (1 + Math.max(0, state.zBase - 40) / 360);
    const level = Math.min(1.0, thrustNorm * 0.55 * (0.45 + 0.55 * proximity));

    this.roarGain.gain.setTargetAtTime(level * 0.62, now, 0.06);
    this.roarFilter.frequency.setTargetAtTime(220 + thrustNorm * 420 + proximity * 240, now, 0.08);
    this.crackleGain.gain.setTargetAtTime(Math.max(0, thrustNorm - 0.25) * 0.22 * proximity, now, 0.06);
    this.subGain.gain.setTargetAtTime(level * 0.25, now, 0.06);
    this.subOsc.frequency.setTargetAtTime(38 + thrustNorm * 16, now, 0.08);
  }

  playCatchClamp(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Metallic Mechazilla steel clank + ascending telemetry confirmation chime
    this.playThump(130, 0.28, 0.55);

    const freqs = [523.25, 659.25, 783.99, 1046.5];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      const t0 = now + 0.14 + idx * 0.085;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.14, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.35);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.38);
    });
  }

  playEngineOutAlarm(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = i % 2 === 0 ? 880 : 660;
      const t0 = now + i * 0.16;
      gain.gain.setValueAtTime(0.08, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.14);
    }
  }

  playExplosion(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playThump(58, 1.35, 0.9);

    // Low-passed noise blast shockwave
    const len = Math.floor(this.ctx.sampleRate * 1.8);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.55));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.exponentialRampToValueAtTime(70, now + 1.5);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.95, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.75);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  private playThump(startFreq: number, duration: number, peak: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(22, now + duration);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
