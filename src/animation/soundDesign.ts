import { CANONICAL_AUDIO_CUES, computeCueEnvelope, isNarrationSpeakingAt, type AudioCue } from './audioPlan';
import type { TimelineEvaluation } from './timeline';

/**
 * Live Web Audio procedural preview engine driven directly by CANONICAL_AUDIO_CUES
 * so interactive playback and server FFmpeg WAV export stay aligned on cues, gains, and ducking.
 */
export class ProceduralSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private rumbleGain: GainNode | null = null;
  private airGain: GainNode | null = null;
  private padGain: GainNode | null = null;
  private padOsc1: OscillatorNode | null = null;
  private padOsc2: OscillatorNode | null = null;
  private muted = false;
  private started = false;
  private readonly cues: AudioCue[];
  private readonly isSpeakingFn: (timeSec: number) => boolean;

  constructor(
    cues: AudioCue[] = CANONICAL_AUDIO_CUES,
    isSpeakingFn: (timeSec: number) => boolean = isNarrationSpeakingAt,
  ) {
    this.cues = cues;
    this.isSpeakingFn = isSpeakingFn;
  }

  public initAndResume(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.85;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Pink-ish noise buffer shared by wind, rain, and stratospheric air channels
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
    windFilter.frequency.value = 440;
    windFilter.Q.value = 1.2;
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    noiseSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);

    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'highpass';
    airFilter.frequency.value = 720;
    const airGain = ctx.createGain();
    airGain.gain.value = 0;
    noiseSrc.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(master);

    noiseSrc.start();
    this.windGain = windGain;
    this.airGain = airGain;

    // Low volcanic/industrial rumble oscillator
    const rumbleOsc = ctx.createOscillator();
    rumbleOsc.type = 'triangle';
    rumbleOsc.frequency.value = 48;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0;
    rumbleOsc.connect(rumbleGain);
    rumbleGain.connect(master);
    rumbleOsc.start();
    this.rumbleGain = rumbleGain;

    // Emotional harmonic pad
    const padOsc1 = ctx.createOscillator();
    const padOsc2 = ctx.createOscillator();
    padOsc1.type = 'sine';
    padOsc2.type = 'triangle';
    padOsc1.frequency.value = 146.83;
    padOsc2.frequency.value = 220.0;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 540;
    const padGain = ctx.createGain();
    padGain.gain.value = 0;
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
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.85, this.ctx.currentTime, 0.05);
    }
  }

  public update(ev: Pick<TimelineEvaluation, 'timeSec'>, isPlaying: boolean): void {
    if (
      !this.ctx ||
      !this.windGain ||
      !this.rumbleGain ||
      !this.airGain ||
      !this.padGain ||
      !this.padOsc1 ||
      !this.padOsc2
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    if (!isPlaying) {
      this.windGain.gain.setTargetAtTime(0, now, 0.08);
      this.rumbleGain.gain.setTargetAtTime(0, now, 0.08);
      this.airGain.gain.setTargetAtTime(0, now, 0.08);
      this.padGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const speaking = this.isSpeakingFn(ev.timeSec);
    let windSum = 0;
    let rumbleSum = 0;
    let airSum = 0;
    let padSum = 0;
    let padMode: 'd_minor' | 'f_major' | 'c_minor' = 'd_minor';

    for (let i = 0; i < this.cues.length; i++) {
      const cue: AudioCue = this.cues[i];
      if (cue.sourceKind !== 'PROCEDURAL') continue;
      const env = computeCueEnvelope(cue, ev.timeSec);
      if (env <= 0) continue;
      const duck = speaking ? 1 - cue.duckUnderNarration : 1;
      const level = cue.gain * env * duck;

      if (
        cue.generator === 'meadow_breeze' ||
        cue.generator === 'seed_rustle' ||
        cue.generator === 'cold_wind' ||
        cue.generator === 'rain_patter' ||
        cue.generator === 'whoosh_sweep' ||
        cue.generator === 'harbor_winter_wind' ||
        cue.generator === 'cobble_street_ambience' ||
        cue.generator === 'wagon_wheels' ||
        cue.generator === 'viscous_struggle_foley' ||
        cue.generator === 'lighthouse_cabinet_creak' ||
        cue.generator === 'lighthouse_burner_ignite'
      ) {
        windSum += level;
      } else if (
        cue.generator === 'volcanic_rumble' ||
        cue.generator === 'eruption_boom' ||
        cue.generator === 'title_impact' ||
        cue.generator === 'tank_steel_groan' ||
        cue.generator === 'steel_rupture_blast' ||
        cue.generator === 'molasses_surge_roar' ||
        cue.generator === 'timber_steel_crash' ||
        cue.generator === 'verdict_gavel_impact' ||
        cue.generator === 'lighthouse_generator_fail' ||
        cue.generator === 'lighthouse_crank_ratchet' ||
        cue.generator === 'lighthouse_diesel_chug'
      ) {
        rumbleSum += level;
      } else if (cue.generator === 'stratospheric_air' || cue.generator === 'crystal_chime') {
        airSum += level;
      } else if (
        cue.generator === 'pad_d_minor' ||
        cue.generator === 'pad_f_major' ||
        cue.generator === 'somber_brass_drone' ||
        cue.generator === 'elegy_c_minor_pad'
      ) {
        padSum += level;
        if (cue.generator === 'pad_f_major') padMode = 'f_major';
        else if (cue.generator === 'somber_brass_drone' || cue.generator === 'elegy_c_minor_pad') {
          padMode = 'c_minor';
        }
      }
    }

    if (padMode === 'f_major') {
      this.padOsc1.frequency.setTargetAtTime(174.61, now, 0.35);
      this.padOsc2.frequency.setTargetAtTime(261.63, now, 0.35);
    } else if (padMode === 'c_minor') {
      this.padOsc1.frequency.setTargetAtTime(130.81, now, 0.35);
      this.padOsc2.frequency.setTargetAtTime(196.0, now, 0.35);
    } else {
      this.padOsc1.frequency.setTargetAtTime(146.83, now, 0.35);
      this.padOsc2.frequency.setTargetAtTime(220.0, now, 0.35);
    }

    this.windGain.gain.setTargetAtTime(Math.min(0.45, windSum), now, 0.12);
    this.rumbleGain.gain.setTargetAtTime(Math.min(0.45, rumbleSum), now, 0.1);
    this.airGain.gain.setTargetAtTime(Math.min(0.4, airSum), now, 0.12);
    this.padGain.gain.setTargetAtTime(Math.min(0.35, padSum), now, 0.18);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.started = false;
    }
  }
}
