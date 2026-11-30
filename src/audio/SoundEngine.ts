import { EngineSoundType, SurfaceMaterialType } from '../types/game';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private oscPrimary: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private surfaceNoise: AudioBufferSourceNode | null = null;
  private surfaceFilter: BiquadFilterNode | null = null;
  private surfaceGain: GainNode | null = null;
  private windNoise: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private jungleRiverNoise: AudioBufferSourceNode | null = null;
  private jungleRiverFilter: BiquadFilterNode | null = null;
  private jungleRiverGain: GainNode | null = null;
  private jungleBirdTimer: number | null = null;
  private muted = false;
  private engineRunning = false;
  private jungleRunning = false;
  private currentType: EngineSoundType = 'thumper';

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.04);
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  public startEngine(type: EngineSoundType): void {
    this.currentType = type;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (this.engineRunning) return;

    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 420;
    this.filter.Q.value = 3.2;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.08;

    this.oscPrimary = ctx.createOscillator();
    this.oscHarmonic = ctx.createOscillator();

    this.configureOscillators(type);

    this.oscPrimary.connect(this.filter);
    this.oscHarmonic.connect(this.filter);
    this.filter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.oscPrimary.start();
    this.oscHarmonic.start();

    // Surface tire rolling + Wind rush noise generators
    const noiseBuf = this.createNoiseBuffer(ctx, 2);

    this.surfaceNoise = ctx.createBufferSource();
    this.surfaceNoise.buffer = noiseBuf;
    this.surfaceNoise.loop = true;
    this.surfaceFilter = ctx.createBiquadFilter();
    this.surfaceFilter.type = 'bandpass';
    this.surfaceFilter.frequency.value = 240;
    this.surfaceFilter.Q.value = 1.8;
    this.surfaceGain = ctx.createGain();
    this.surfaceGain.gain.value = 0;
    this.surfaceNoise.connect(this.surfaceFilter);
    this.surfaceFilter.connect(this.surfaceGain);
    this.surfaceGain.connect(this.masterGain);
    this.surfaceNoise.start();

    this.windNoise = ctx.createBufferSource();
    this.windNoise.buffer = noiseBuf;
    this.windNoise.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 420;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    this.windNoise.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    this.windNoise.start();

    this.engineRunning = true;
  }

  private configureOscillators(type: EngineSoundType): void {
    if (!this.oscPrimary || !this.oscHarmonic) return;
    switch (type) {
      case 'thumper':
        this.oscPrimary.type = 'sawtooth';
        this.oscHarmonic.type = 'square';
        break;
      case 'twin':
        this.oscPrimary.type = 'sawtooth';
        this.oscHarmonic.type = 'triangle';
        break;
      case 'inline4':
        this.oscPrimary.type = 'sawtooth';
        this.oscHarmonic.type = 'sawtooth';
        break;
      case 'v4':
        this.oscPrimary.type = 'sawtooth';
        this.oscHarmonic.type = 'square';
        break;
      case 'gp':
        this.oscPrimary.type = 'sawtooth';
        this.oscHarmonic.type = 'sawtooth';
        break;
    }
  }

  public updateEngine(
    rpmRatio: number,
    throttle: number,
    airborne: boolean,
    speedRatio = 0,
    surface: SurfaceMaterialType = 'asphalt'
  ): void {
    if (!this.engineRunning || !this.ctx || !this.oscPrimary || !this.oscHarmonic || !this.filter || !this.engineGain) {
      return;
    }

    const t = this.ctx.currentTime;
    const clampedRpm = Math.max(0, Math.min(1.15, rpmRatio));

    let baseFreq = 38;
    let maxFreq = 165;
    let harmonicMul = 2.0;

    switch (this.currentType) {
      case 'thumper':
        baseFreq = 32;
        maxFreq = 128;
        harmonicMul = 1.5;
        break;
      case 'twin':
        baseFreq = 28;
        maxFreq = 112;
        harmonicMul = 1.33;
        break;
      case 'inline4':
        baseFreq = 52;
        maxFreq = 240;
        harmonicMul = 2.0;
        break;
      case 'v4':
        baseFreq = 46;
        maxFreq = 215;
        harmonicMul = 1.75;
        break;
      case 'gp':
        baseFreq = 58;
        maxFreq = 275;
        harmonicMul = 2.02;
        break;
    }

    const airBoost = airborne ? 1.12 : 1.0;
    const freq = (baseFreq + (maxFreq - baseFreq) * clampedRpm) * airBoost;

    this.oscPrimary.frequency.setTargetAtTime(freq, t, 0.05);
    this.oscHarmonic.frequency.setTargetAtTime(freq * harmonicMul, t, 0.05);
    this.filter.frequency.setTargetAtTime(280 + clampedRpm * 1650 + throttle * 450, t, 0.05);
    this.engineGain.gain.setTargetAtTime(0.06 + throttle * 0.09 + clampedRpm * 0.04, t, 0.06);

    // Tire rolling audio on Wood vs Steel vs Bamboo vs Asphalt
    if (this.surfaceFilter && this.surfaceGain) {
      if (airborne || speedRatio < 0.03) {
        this.surfaceGain.gain.setTargetAtTime(0, t, 0.05);
      } else {
        const surfFreq =
          surface === 'wood'
            ? 210 + speedRatio * 140
            : surface === 'bark'
            ? 175 + speedRatio * 125
            : surface === 'wet-wood'
            ? 840 + speedRatio * 680
            : surface === 'bamboo'
            ? 320 + speedRatio * 180
            : surface === 'steel'
            ? 680 + speedRatio * 520
            : surface === 'dirt'
            ? 390 + speedRatio * 220
            : 280 + speedRatio * 190;
        const surfQ =
          surface === 'steel'
            ? 4.5
            : surface === 'bark'
            ? 3.1
            : surface === 'wet-wood'
            ? 1.5
            : surface === 'wood'
            ? 2.4
            : 1.3;
        const isSpecialSurf =
          surface === 'wood' ||
          surface === 'steel' ||
          surface === 'bamboo' ||
          surface === 'bark' ||
          surface === 'wet-wood';
        const surfVol = (isSpecialSurf ? 0.095 : 0.04) * Math.min(1, speedRatio * 1.4);
        this.surfaceFilter.frequency.setTargetAtTime(surfFreq, t, 0.06);
        this.surfaceFilter.Q.setTargetAtTime(surfQ, t, 0.06);
        this.surfaceGain.gain.setTargetAtTime(surfVol, t, 0.06);
      }
    }

    // Wind rush scaling smoothly with velocity
    if (this.windFilter && this.windGain) {
      const windLevel = Math.max(0, speedRatio - 0.15);
      this.windFilter.frequency.setTargetAtTime(360 + windLevel * 1400, t, 0.08);
      this.windGain.gain.setTargetAtTime(Math.min(0.11, windLevel * 0.09), t, 0.08);
    }
  }

  public startJungleAmbience(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.jungleRunning) return;

    const riverBuf = this.createNoiseBuffer(ctx, 3);
    this.jungleRiverNoise = ctx.createBufferSource();
    this.jungleRiverNoise.buffer = riverBuf;
    this.jungleRiverNoise.loop = true;

    this.jungleRiverFilter = ctx.createBiquadFilter();
    this.jungleRiverFilter.type = 'bandpass';
    this.jungleRiverFilter.frequency.value = 520;
    this.jungleRiverFilter.Q.value = 0.65;

    this.jungleRiverGain = ctx.createGain();
    this.jungleRiverGain.gain.value = 0.055;

    this.jungleRiverNoise.connect(this.jungleRiverFilter);
    this.jungleRiverFilter.connect(this.jungleRiverGain);
    this.jungleRiverGain.connect(this.masterGain);
    this.jungleRiverNoise.start();

    this.jungleBirdTimer = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted || !this.jungleRunning) return;
      this.playJungleBirdChirp();
    }, 2400);

    this.jungleRunning = true;
  }

  private playJungleBirdChirp(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = 2 + (Math.random() > 0.5 ? 1 : 0);
    const baseF = 1850 + Math.random() * 1100;
    for (let i = 0; i < notes; i++) {
      const t0 = now + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseF, t0);
      osc.frequency.exponentialRampToValueAtTime(baseF * (1.28 + Math.random() * 0.18), t0 + 0.06);
      osc.frequency.exponentialRampToValueAtTime(baseF * 0.92, t0 + 0.095);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.045, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.095);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.1);
    }
  }

  public stopJungleAmbience(): void {
    if (this.jungleBirdTimer !== null) {
      clearInterval(this.jungleBirdTimer);
      this.jungleBirdTimer = null;
    }
    if (!this.jungleRunning) return;
    try {
      this.jungleRiverNoise?.stop();
      this.jungleRiverNoise?.disconnect();
      this.jungleRiverFilter?.disconnect();
      this.jungleRiverGain?.disconnect();
    } catch {
      // ignore
    }
    this.jungleRiverNoise = null;
    this.jungleRiverFilter = null;
    this.jungleRiverGain = null;
    this.jungleRunning = false;
  }

  public stopEngine(): void {
    this.stopJungleAmbience();
    if (!this.engineRunning) return;
    try {
      this.oscPrimary?.stop();
      this.oscHarmonic?.stop();
      this.surfaceNoise?.stop();
      this.windNoise?.stop();
      this.oscPrimary?.disconnect();
      this.oscHarmonic?.disconnect();
      this.filter?.disconnect();
      this.engineGain?.disconnect();
      this.surfaceNoise?.disconnect();
      this.surfaceFilter?.disconnect();
      this.surfaceGain?.disconnect();
      this.windNoise?.disconnect();
      this.windFilter?.disconnect();
      this.windGain?.disconnect();
    } catch {
      // ignore already stopped
    }
    this.oscPrimary = null;
    this.oscHarmonic = null;
    this.filter = null;
    this.engineGain = null;
    this.surfaceNoise = null;
    this.surfaceFilter = null;
    this.surfaceGain = null;
    this.windNoise = null;
    this.windFilter = null;
    this.windGain = null;
    this.engineRunning = false;
  }

  public playRevBurst(type: EngineSoundType): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    const startF = type === 'twin' ? 42 : type === 'thumper' ? 48 : 74;
    const peakF = type === 'gp' ? 230 : type === 'inline4' ? 195 : 135;

    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(peakF, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(startF * 1.1, now + 0.42);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(2100, now + 0.16);
    filter.frequency.exponentialRampToValueAtTime(450, now + 0.42);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.46);
  }

  public playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.05);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playCoin(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.setValueAtTime(1320, now + 0.055);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playStunt(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.001, now + idx * 0.045);
      gain.gain.linearRampToValueAtTime(0.13, now + idx * 0.045 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.24);
    });
  }

  public playLand(intensity: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
    gain.gain.setValueAtTime(Math.min(0.28, 0.1 + intensity * 0.18), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playCrash(isWaterSplash = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;

    // Noise burst for metallic scrape or jungle river water splash
    const duration = isWaterSplash ? 0.72 : 0.45;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const decay = isWaterSplash ? 0.24 : 0.14;
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * decay));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isWaterSplash ? 980 : 480, now);
    filter.frequency.exponentialRampToValueAtTime(isWaterSplash ? 260 : 140, now + duration - 0.03);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isWaterSplash ? 0.44 : 0.38, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);

    // Sub impact
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isWaterSplash ? 120 : 95, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.3);
    subGain.gain.setValueAtTime(0.36, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.34);
  }
}

export const soundEngine = new SoundEngine();
