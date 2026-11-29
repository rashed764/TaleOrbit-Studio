import type { TimelineEvaluation } from './timeline';

/**
 * Procedural Web Audio ambient/foley bed that runs beneath the ElevenLabs narration.
 * Keeps narration dominant (~0.14 max ambient bed gain) with zero external audio 404s.
 */
export class ProceduralSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private rumbleGain: GainNode | null = null;
  private padGain: GainNode | null = null;
  private padOsc1: OscillatorNode | null = null;
  private padOsc2: OscillatorNode | null = null;
  private muted = false;
  private started = false;

  public initAndResume(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.14;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Filtered pink-ish noise buffer for wind & rain bed
    const bufSize = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufSize; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.0;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 460;
    windFilter.Q.value = 1.4;

    const windGain = ctx.createGain();
    windGain.gain.value = 0.0;
    noiseSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    noiseSrc.start();
    this.windGain = windGain;

    // Low volcanic rumble oscillator
    const rumbleOsc = ctx.createOscillator();
    rumbleOsc.type = 'triangle';
    rumbleOsc.frequency.value = 46;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.0;
    rumbleOsc.connect(rumbleGain);
    rumbleGain.connect(master);
    rumbleOsc.start();
    this.rumbleGain = rumbleGain;

    // Subtle emotional orchestral pad (sine + triangle fifth)
    const padOsc1 = ctx.createOscillator();
    const padOsc2 = ctx.createOscillator();
    padOsc1.type = 'sine';
    padOsc2.type = 'triangle';
    padOsc1.frequency.value = 146.83; // D3
    padOsc2.frequency.value = 220.0; // A3
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 520;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.0;
    padOsc1.connect(padFilter);
    padOsc2.connect(padFilter);
    padFilter.connect(padGain);
    padGain.connect(master);
    padOsc1.start();
    padOsc2.start();
    this.padOsc1 = padOsc1;
    this.padOsc2 = padOsc2;
    this.padGain = padGain;

    this.started = true;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.14, this.ctx.currentTime, 0.05);
    }
  }

  public update(ev: TimelineEvaluation, isPlaying: boolean): void {
    if (!this.ctx || !this.windGain || !this.rumbleGain || !this.padGain || !this.padOsc1 || !this.padOsc2) return;
    const now = this.ctx.currentTime;
    if (!isPlaying) {
      this.windGain.gain.setTargetAtTime(0, now, 0.08);
      this.rumbleGain.gain.setTargetAtTime(0, now, 0.08);
      this.padGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const id = ev.scene.id;
    const windLevel = id === '01' ? ev.coldFactor * 0.45 : id === '02' || id === '03' || id === '09' ? 0.55 : id === '06' || id === '08' ? 0.3 : 0.1;
    const rumbleLevel = id === '05' ? 0.72 * Math.min(1, ev.sceneProgress * 2.2) : id === '04' ? 0.25 : 0.0;
    const padLevel = id === '09' || id === '10' || id === '11' ? 0.42 : id === '07' || id === '08' ? 0.24 : 0.08;

    // Resolution chord shift in Scenes 10-11
    if (id === '10' || id === '11') {
      this.padOsc1.frequency.setTargetAtTime(174.61, now, 0.4); // F3
      this.padOsc2.frequency.setTargetAtTime(261.63, now, 0.4); // C4
    } else {
      this.padOsc1.frequency.setTargetAtTime(146.83, now, 0.4);
      this.padOsc2.frequency.setTargetAtTime(220.0, now, 0.4);
    }

    // Fade gently at very end (last 1.5s)
    const endFade = ev.timeSec > 71.5 ? Math.max(0, (73.09 - ev.timeSec) / 1.59) : 1;

    this.windGain.gain.setTargetAtTime(windLevel * endFade, now, 0.15);
    this.rumbleGain.gain.setTargetAtTime(rumbleLevel * endFade, now, 0.15);
    this.padGain.gain.setTargetAtTime(padLevel * endFade, now, 0.2);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.started = false;
    }
  }
}
