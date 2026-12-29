export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private muted = false;
  private musicEnabled = true;
  private musicInterval: number | null = null;
  private musicStep = 0;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.36;
    this.masterGain.connect(this.ctx.destination);

    // Rich GT Coupe dual-oscillator engine synth
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 520;
    this.engineFilter.Q.value = 2.6;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 88;

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 176;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);
    this.engineOsc1.start();
    this.engineOsc2.start();

    // Filtered white noise for smooth R4 tire screech
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    this.screechFilter = this.ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1450;
    this.screechFilter.Q.value = 4.2;

    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0;

    noise.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.masterGain);
    noise.start();

    this.startMusicLoop();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.36, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
  }

  public update(rpm: number, speed: number, slip: number, drifting: boolean, active: boolean): void {
    if (!this.ctx || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter || !this.engineGain || !this.screechGain || !this.screechFilter) {
      return;
    }
    const t = this.ctx.currentTime;
    const baseFreq = 68 + rpm * 195 + Math.min(48, speed * 0.45);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, t, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.498, t, 0.04); // GT 5th harmonic growl
    this.engineFilter.frequency.setTargetAtTime(340 + rpm * 1450, t, 0.05);
    this.engineGain.gain.setTargetAtTime(active ? 0.14 + rpm * 0.12 : 0.04, t, 0.08);

    const screechLvl = active && (drifting || Math.abs(slip) > 0.16)
      ? Math.min(0.18, Math.abs(slip) * 0.34)
      : 0;
    this.screechGain.gain.setTargetAtTime(screechLvl, t, 0.05);
    this.screechFilter.frequency.setTargetAtTime(1220 + Math.abs(slip) * 900, t, 0.06);
  }

  public playTone(freq: number, duration = 0.14, type: OscillatorType = 'triangle', gainPeak = 0.22): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  public playCountdown(go: boolean): void {
    this.playTone(go ? 880 : 440, go ? 0.38 : 0.18, 'triangle', go ? 0.28 : 0.2);
    if (go) this.playTone(1320, 0.42, 'sine', 0.16);
  }

  public playBoost(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(640, t + 0.28);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1200, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.38);
  }

  public playLapChime(finalFinish = false): void {
    if (finalFinish) {
      this.playTone(523.25, 0.18, 'triangle', 0.2);
      setTimeout(() => this.playTone(659.25, 0.18, 'triangle', 0.2), 110);
      setTimeout(() => this.playTone(783.99, 0.22, 'triangle', 0.22), 220);
      setTimeout(() => this.playTone(1046.5, 0.45, 'triangle', 0.25), 340);
    } else {
      this.playTone(659.25, 0.14, 'triangle', 0.18);
      setTimeout(() => this.playTone(987.77, 0.26, 'triangle', 0.18), 90);
    }
  }

  public playWallBump(intensity: number): void {
    this.playTone(95 + intensity * 40, 0.12, 'square', Math.min(0.16, 0.06 + intensity * 0.1));
  }

  private startMusicLoop(): void {
    if (this.musicInterval !== null) return;
    // Stylish R4-inspired chill sunset jazz-house bass/chord pulse (~126 BPM)
    const bassNotes = [110, 110, 130.81, 146.83, 98, 98, 123.47, 130.81]; // Am -> C -> D -> G feel
    const arpNotes = [440, 523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 392.0];
    this.musicInterval = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted || !this.musicEnabled || this.ctx.state !== 'running') return;
      const i = this.musicStep % bassNotes.length;
      if (this.musicStep % 2 === 0) {
        this.playTone(bassNotes[i], 0.2, 'sine', 0.048);
      }
      if (this.musicStep % 2 === 1) {
        this.playTone(arpNotes[(this.musicStep >> 1) % arpNotes.length], 0.14, 'triangle', 0.024);
      }
      this.musicStep++;
    }, 238);
  }

  public dispose(): void {
    if (this.musicInterval !== null) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
