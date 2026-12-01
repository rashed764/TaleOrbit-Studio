import { AUDIO_SRC, DURATION_SEC, FPS, SCENES, SUBTITLE_CUES, type SceneId } from './timeline';

export type AudioTrackType = 'NARRATION' | 'MUSIC' | 'AMBIENCE' | 'FOLEY' | 'SFX';

export type ProceduralGeneratorId =
  | 'meadow_breeze'
  | 'seed_rustle'
  | 'cold_wind'
  | 'rain_patter'
  | 'volcanic_rumble'
  | 'eruption_boom'
  | 'stratospheric_air'
  | 'crystal_chime'
  | 'whoosh_sweep'
  | 'title_impact'
  | 'pad_d_minor'
  | 'pad_f_major'
  // 1919 Boston North End Molasses Flood generators
  | 'harbor_winter_wind'
  | 'cobble_street_ambience'
  | 'wagon_wheels'
  | 'tank_steel_groan'
  | 'steel_rupture_blast'
  | 'molasses_surge_roar'
  | 'timber_steel_crash'
  | 'viscous_struggle_foley'
  | 'verdict_gavel_impact'
  | 'somber_brass_drone'
  | 'elegy_c_minor_pad'
  // The Lighthouse Keeper Nobody Respected generators
  | 'lighthouse_generator_fail'
  | 'lighthouse_cabinet_creak'
  | 'lighthouse_burner_ignite'
  | 'lighthouse_crank_ratchet'
  | 'lighthouse_diesel_chug';

export interface AudioCue {
  id: string;
  trackType: AudioTrackType;
  label: string;
  sceneIds: SceneId[];
  startSec: number;
  endSec: number;
  startFrame: number;
  endFrame: number;
  sourceKind: 'FILE' | 'PROCEDURAL';
  assetPath?: string;
  generator?: ProceduralGeneratorId;
  gain: number;
  fadeInSec: number;
  fadeOutSec: number;
  pan: number; // -1 (left) .. 0 (center) .. +1 (right)
  duckUnderNarration: number; // 0 = no ducking, 0.5 = halve gain while narration speaks
  notes: string;
}

export interface AudioMixCueReportEntry {
  id: string;
  trackType: AudioTrackType;
  label: string;
  sourceKind: 'FILE' | 'PROCEDURAL';
  windowStartSec: number;
  windowEndSec: number;
  effectiveDurationSec: number;
  gain: number;
  duckUnderNarration: number;
  included: boolean;
  reason: string;
}

export interface AudioMixReport {
  generatedAt: string;
  sampleRate: number;
  channels: number;
  rangeStartSec: number;
  rangeDurationSec: number;
  narrationIncluded: boolean;
  narrationSourcePath: string;
  proceduralBedIncluded: boolean;
  peakProtectionLimiterDb: number;
  plannedCueCount: number;
  includedCueCount: number;
  excludedCueCount: number;
  plannedTracks: AudioTrackType[];
  includedTracks: AudioTrackType[];
  missingPlannedTracks: AudioTrackType[];
  peakSampleBeforeLimiter: number;
  rmsDbBed: number;
  cues: AudioMixCueReportEntry[];
}

function secToFrame(sec: number): number {
  return Math.max(0, Math.round(sec * FPS));
}

function makeCue(
  partial: Omit<AudioCue, 'startFrame' | 'endFrame'>,
): AudioCue {
  return {
    ...partial,
    startFrame: secToFrame(partial.startSec),
    endFrame: secToFrame(partial.endSec),
  };
}

/**
 * Single canonical audio cue manifest consumed identically by live Studio preview
 * (ProceduralSoundEngine) and offline server-side FFmpeg export.
 */
export const CANONICAL_AUDIO_CUES: AudioCue[] = [
  makeCue({
    id: 'NAR-01',
    trackType: 'NARRATION',
    label: 'Mark Narration Master Recording',
    sceneIds: SCENES.map((s) => s.id),
    startSec: 0.0,
    endSec: DURATION_SEC,
    sourceKind: 'FILE',
    assetPath: AUDIO_SRC,
    gain: 1.0,
    fadeInSec: 0.02,
    fadeOutSec: 0.15,
    pan: 0,
    duckUnderNarration: 0,
    notes: 'Master ElevenLabs voice recording (73.090563s, 44.1 kHz mono).',
  }),
  makeCue({
    id: 'AMB-01',
    trackType: 'AMBIENCE',
    label: 'Warm June Farm Breeze',
    sceneIds: ['01'],
    startSec: 0.0,
    endSec: 5.5,
    sourceKind: 'PROCEDURAL',
    generator: 'meadow_breeze',
    gain: 0.11,
    fadeInSec: 0.3,
    fadeOutSec: 0.9,
    pan: -0.15,
    duckUnderNarration: 0.45,
    notes: 'Gentle warm open-field breeze during Scene 01 planting.',
  }),
  makeCue({
    id: 'FOL-01',
    trackType: 'FOLEY',
    label: 'Seed Sowing & Soil Rustle',
    sceneIds: ['01'],
    startSec: 1.8,
    endSec: 4.8,
    sourceKind: 'PROCEDURAL',
    generator: 'seed_rustle',
    gain: 0.14,
    fadeInSec: 0.2,
    fadeOutSec: 0.4,
    pan: 0.12,
    duckUnderNarration: 0.45,
    notes: 'Dedicated organic seed-scattering & soil-footstep rustle synchronized to CHAR-01 sowing.',
  }),
  makeCue({
    id: 'AMB-02',
    trackType: 'AMBIENCE',
    label: 'June Frost & Cold Wind Bed',
    sceneIds: ['01', '02', '03'],
    startSec: 4.8,
    endSec: 23.95,
    sourceKind: 'PROCEDURAL',
    generator: 'cold_wind',
    gain: 0.18,
    fadeInSec: 0.8,
    fadeOutSec: 0.6,
    pan: 0.0,
    duckUnderNarration: 0.5,
    notes: 'Rising winter-like wind as June snow enters and spreads across North Atlantic & New England.',
  }),
  makeCue({
    id: 'SFX-01',
    trackType: 'SFX',
    label: 'Map Reveal Air Sweep',
    sceneIds: ['02'],
    startSec: 8.85,
    endSec: 9.85,
    sourceKind: 'PROCEDURAL',
    generator: 'whoosh_sweep',
    gain: 0.15,
    fadeInSec: 0.12,
    fadeOutSec: 0.45,
    pan: -0.2,
    duckUnderNarration: 0.35,
    notes: 'Motivated transition sweep into North Atlantic regional relief.',
  }),
  makeCue({
    id: 'FOL-02',
    trackType: 'FOLEY',
    label: 'Cold Rain on Crop Rows',
    sceneIds: ['03'],
    startSec: 14.7,
    endSec: 21.6,
    sourceKind: 'PROCEDURAL',
    generator: 'rain_patter',
    gain: 0.14,
    fadeInSec: 0.45,
    fadeOutSec: 0.75,
    pan: 0.15,
    duckUnderNarration: 0.52,
    notes: 'Rain streak foley beneath "Cold rains soaked fields".',
  }),
  makeCue({
    id: 'SFX-02',
    trackType: 'SFX',
    label: 'Orbital Ocean Transit Sweep',
    sceneIds: ['04'],
    startSec: 23.95,
    endSec: 26.8,
    sourceKind: 'PROCEDURAL',
    generator: 'whoosh_sweep',
    gain: 0.19,
    fadeInSec: 0.35,
    fadeOutSec: 0.55,
    pan: 0.25,
    duckUnderNarration: 0.4,
    notes: 'Sweeping globe arc from New England to Sumbawa.',
  }),
  makeCue({
    id: 'MUS-01',
    trackType: 'MUSIC',
    label: 'Low Tension Minor Drone (D3/A3)',
    sceneIds: ['03', '04', '05', '06', '07', '08', '09'],
    startSec: 18.0,
    endSec: 57.05,
    sourceKind: 'PROCEDURAL',
    generator: 'pad_d_minor',
    gain: 0.11,
    fadeInSec: 1.5,
    fadeOutSec: 0.8,
    pan: 0.0,
    duckUnderNarration: 0.58,
    notes: 'Restrained harmonic bed sustaining historical suspense across cause & explanation.',
  }),
  makeCue({
    id: 'FOL-03',
    trackType: 'FOLEY',
    label: 'Mount Tambora Volcanic Rumble',
    sceneIds: ['05'],
    startSec: 26.9,
    endSec: 33.75,
    sourceKind: 'PROCEDURAL',
    generator: 'volcanic_rumble',
    gain: 0.24,
    fadeInSec: 0.6,
    fadeOutSec: 0.9,
    pan: 0.0,
    duckUnderNarration: 0.48,
    notes: 'Sub-bass seismic rumble as Tambora builds its April 1815 eruption column.',
  }),
  makeCue({
    id: 'SFX-03',
    trackType: 'SFX',
    label: 'Tambora Caldera Eruption Burst',
    sceneIds: ['05'],
    startSec: 28.4,
    endSec: 30.6,
    sourceKind: 'PROCEDURAL',
    generator: 'eruption_boom',
    gain: 0.26,
    fadeInSec: 0.08,
    fadeOutSec: 1.4,
    pan: 0.0,
    duckUnderNarration: 0.45,
    notes: 'Controlled low-frequency eruption burst synchronized with plume ascent.',
  }),
  makeCue({
    id: 'AMB-03',
    trackType: 'AMBIENCE',
    label: 'Stratospheric Upper-Air Flow',
    sceneIds: ['06', '07', '08'],
    startSec: 33.75,
    endSec: 49.65,
    sourceKind: 'PROCEDURAL',
    generator: 'stratospheric_air',
    gain: 0.14,
    fadeInSec: 0.6,
    fadeOutSec: 0.7,
    pan: -0.1,
    duckUnderNarration: 0.52,
    notes: 'Crisp high-altitude airflow as SO2 climbs above ash and spreads globally.',
  }),
  makeCue({
    id: 'SFX-04',
    trackType: 'SFX',
    label: 'Sulfate Aerosol Crystalline Shimmer',
    sceneIds: ['07'],
    startSec: 39.2,
    endSec: 42.3,
    sourceKind: 'PROCEDURAL',
    generator: 'crystal_chime',
    gain: 0.15,
    fadeInSec: 0.18,
    fadeOutSec: 1.2,
    pan: 0.2,
    duckUnderNarration: 0.42,
    notes: 'Harmonic crystalline chime marking SO2 -> sulfate aerosol transformation.',
  }),
  makeCue({
    id: 'AMB-04',
    trackType: 'AMBIENCE',
    label: '1816 Cold Harvest Return Wind',
    sceneIds: ['09', '10'],
    startSec: 49.65,
    endSec: 60.45,
    sourceKind: 'PROCEDURAL',
    generator: 'cold_wind',
    gain: 0.17,
    fadeInSec: 0.5,
    fadeOutSec: 0.9,
    pan: 0.0,
    duckUnderNarration: 0.52,
    notes: 'Cold gusting farm wind under shivering CHAR-01 and aerial pullback.',
  }),
  makeCue({
    id: 'SFX-05',
    trackType: 'SFX',
    label: 'Title Card Restrained Impact',
    sceneIds: ['10'],
    startSec: 57.1,
    endSec: 59.3,
    sourceKind: 'PROCEDURAL',
    generator: 'title_impact',
    gain: 0.22,
    fadeInSec: 0.03,
    fadeOutSec: 1.6,
    pan: 0.0,
    duckUnderNarration: 0.4,
    notes: 'Single restrained impact on "THE YEAR WITHOUT A SUMMER — 1816" reveal.',
  }),
  makeCue({
    id: 'MUS-02',
    trackType: 'MUSIC',
    label: 'Resolution Orchestral Pad (F3/C4)',
    sceneIds: ['10', '11'],
    startSec: 57.05,
    endSec: DURATION_SEC,
    sourceKind: 'PROCEDURAL',
    generator: 'pad_f_major',
    gain: 0.13,
    fadeInSec: 0.8,
    fadeOutSec: 1.65,
    pan: 0.0,
    duckUnderNarration: 0.55,
    notes: 'Balanced major fifth resolution fading cleanly at 73.09s.',
  }),
];

/** Compute whether narration is actively speaking at timeSec based on measured subtitle speech spans */
export function isNarrationSpeakingAt(timeSec: number): boolean {
  for (let i = 0; i < SUBTITLE_CUES.length; i++) {
    const cue = SUBTITLE_CUES[i];
    if (timeSec >= cue.startSec && timeSec <= cue.endSec) {
      return true;
    }
  }
  return false;
}

/** Smooth deterministic fade envelope (0..1) inside a cue */
export function computeCueEnvelope(cue: AudioCue, timeSec: number): number {
  if (timeSec < cue.startSec || timeSec > cue.endSec) return 0;
  const elapsed = timeSec - cue.startSec;
  const remaining = cue.endSec - timeSec;
  const fadeIn = cue.fadeInSec > 0 ? Math.min(1, elapsed / cue.fadeInSec) : 1;
  const fadeOut = cue.fadeOutSec > 0 ? Math.min(1, remaining / cue.fadeOutSec) : 1;
  return Math.max(0, Math.min(1, fadeIn * fadeOut));
}

/** Deterministic PRNG (Mulberry32) so offline WAV rendering is 100% reproducible */
function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface RenderedProceduralAudio {
  sampleRate: number;
  channels: number;
  samplesLeft: Float32Array;
  samplesRight: Float32Array;
  peakBeforeLimiter: number;
  rmsDb: number;
  includedCueIds: string[];
}

/**
 * Deterministically synthesizes all PROCEDURAL cues in [startSec, startSec + durationSec]
 * to stereo PCM float buffers with smooth narration ducking and lookahead-free soft peak protection.
 */
export function renderProceduralMixToPcm(
  cues: AudioCue[],
  startSec: number,
  durationSec: number,
  sampleRate = 44100,
  isSpeakingFn: (timeSec: number) => boolean = isNarrationSpeakingAt,
): RenderedProceduralAudio {
  const frameCount = Math.max(1, Math.round(durationSec * sampleRate));
  const samplesLeft = new Float32Array(frameCount);
  const samplesRight = new Float32Array(frameCount);

  const proceduralCues = cues.filter(
    (c) =>
      c.sourceKind === 'PROCEDURAL' &&
      c.endSec > startSec &&
      c.startSec < startSec + durationSec,
  );

  // Precompute smoothed narration ducking envelope (1.0 when silent, 0.0 when speaking -> interpolated by cue duck factor)
  const speechGate = new Float32Array(frameCount);
  let smoothedSpeech = 0;
  const attackCoeff = Math.exp(-1 / (0.04 * sampleRate));
  const releaseCoeff = Math.exp(-1 / (0.22 * sampleRate));
  for (let i = 0; i < frameCount; i++) {
    const absTime = startSec + i / sampleRate;
    const target = isSpeakingFn(absTime) ? 1 : 0;
    const coeff = target > smoothedSpeech ? attackCoeff : releaseCoeff;
    smoothedSpeech = target + (smoothedSpeech - target) * coeff;
    speechGate[i] = smoothedSpeech;
  }

  // Deterministic pink-ish noise buffer (4 seconds looped) for wind/rain/whoosh synthesis
  const noiseLen = sampleRate * 4;
  const noiseBuf = new Float32Array(noiseLen);
  const rand = createSeededRandom(18151816);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < noiseLen; i++) {
    const white = rand() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    noiseBuf[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16;
  }

  for (const cue of proceduralCues) {
    const firstIdx = Math.max(0, Math.floor((cue.startSec - startSec) * sampleRate));
    const lastIdx = Math.min(frameCount - 1, Math.ceil((cue.endSec - startSec) * sampleRate));
    const panAngle = ((cue.pan + 1) * 0.5) * (Math.PI * 0.5);
    const panL = Math.cos(panAngle);
    const panR = Math.sin(panAngle);

    // Filter state per cue
    let lpState = 0;
    let bpPrevIn = 0;
    let bpState = 0;

    for (let i = firstIdx; i <= lastIdx; i++) {
      const absTime = startSec + i / sampleRate;
      const env = computeCueEnvelope(cue, absTime);
      if (env <= 0) continue;

      const duckMult = 1 - speechGate[i] * cue.duckUnderNarration;
      const noiseSample = noiseBuf[(i + cue.startFrame * 131) % noiseLen];
      let sample = 0;

      switch (cue.generator) {
        case 'meadow_breeze': {
          lpState += 0.035 * (noiseSample - lpState);
          const flutter = 0.72 + 0.28 * Math.sin(absTime * 1.4);
          sample = lpState * flutter * 1.35;
          break;
        }
        case 'seed_rustle': {
          // Crisp dry organic grain/soil swishes synced to sowing hand motion (~1.6 Hz)
          const hp = noiseSample - lpState;
          lpState += 0.24 * (noiseSample - lpState);
          bpState += 0.42 * (hp - bpState);
          const swish = Math.pow(0.5 + 0.5 * Math.sin(absTime * 2 * Math.PI * 1.55), 2.2);
          const seedGrain = ((i * 5113) % 433) < 6 ? 0.42 : 0;
          sample = (bpState * 1.4 + seedGrain * noiseSample) * (0.25 + 0.75 * swish);
          break;
        }
        case 'cold_wind': {
          lpState += 0.055 * (noiseSample - lpState);
          const gust = 0.7 + 0.3 * Math.sin(absTime * 0.9 + 0.8);
          const whistle = Math.sin(absTime * 2 * Math.PI * (290 + Math.sin(absTime * 0.7) * 28)) * 0.06;
          sample = lpState * gust * 1.45 + whistle;
          break;
        }
        case 'rain_patter': {
          const hp = noiseSample - lpState;
          lpState += 0.18 * (noiseSample - lpState);
          bpState += 0.35 * (hp - bpState);
          const dropPulse = ((i * 7919) % 997) < 5 ? 0.42 : 0;
          sample = bpState * 1.35 + dropPulse * (noiseSample * 0.65);
          break;
        }
        case 'volcanic_rumble': {
          lpState += 0.015 * (noiseSample - lpState);
          const sub1 = Math.sin(absTime * 2 * Math.PI * 44);
          const sub2 = Math.sin(absTime * 2 * Math.PI * 66) * 0.55;
          const crackle = ((i * 3571) % 787) < 3 ? 0.32 : 0;
          sample = (sub1 * 0.55 + sub2 * 0.35 + lpState * 1.7 + crackle * noiseSample) * 0.72;
          break;
        }
        case 'eruption_boom': {
          const dt = Math.max(0, absTime - cue.startSec);
          const sweepFreq = 95 * Math.exp(-dt * 1.8) + 34;
          const boomOsc = Math.sin(dt * 2 * Math.PI * sweepFreq);
          lpState += 0.04 * (noiseSample - lpState);
          sample = (boomOsc * 0.75 + lpState * 1.3) * Math.exp(-dt * 1.1);
          break;
        }
        case 'stratospheric_air': {
          bpState += 0.09 * (noiseSample - bpPrevIn - bpState);
          bpPrevIn = noiseSample * 0.85;
          const shimmer = Math.sin(absTime * 2 * Math.PI * 440) * 0.04;
          sample = bpState * 1.25 + shimmer;
          break;
        }
        case 'crystal_chime': {
          const dt = Math.max(0, absTime - cue.startSec);
          const decay = Math.exp(-dt * 1.15);
          const f1 = Math.sin(dt * 2 * Math.PI * 880);
          const f2 = Math.sin(dt * 2 * Math.PI * 1318.5) * 0.6;
          const f3 = Math.sin(dt * 2 * Math.PI * 1760) * 0.35;
          sample = (f1 + f2 + f3) * 0.36 * decay;
          break;
        }
        case 'whoosh_sweep': {
          const dt = Math.max(0, absTime - cue.startSec);
          const dur = Math.max(0.1, cue.endSec - cue.startSec);
          const arc = Math.sin((dt / dur) * Math.PI);
          lpState += (0.04 + arc * 0.16) * (noiseSample - lpState);
          sample = lpState * arc * 1.8;
          break;
        }
        case 'title_impact': {
          const dt = Math.max(0, absTime - cue.startSec);
          const thud = Math.sin(dt * 2 * Math.PI * 65) * Math.exp(-dt * 2.2);
          const bell = Math.sin(dt * 2 * Math.PI * 261.63) * 0.28 * Math.exp(-dt * 1.4);
          sample = thud * 0.72 + bell;
          break;
        }
        case 'pad_d_minor': {
          const s1 = Math.sin(absTime * 2 * Math.PI * 146.83); // D3
          const s1b = Math.sin(absTime * 2 * Math.PI * 147.2) * 0.45; // warm chorus detune
          const s2 = Math.sin(absTime * 2 * Math.PI * 220.0) * 0.65; // A3
          const s3 = Math.sin(absTime * 2 * Math.PI * 174.61) * 0.32; // F3
          const s4 = Math.sin(absTime * 2 * Math.PI * 73.42) * 0.35; // D2 sub anchor
          sample = (s1 + s1b + s2 + s3 + s4) * 0.22;
          break;
        }
        case 'pad_f_major': {
          const s1 = Math.sin(absTime * 2 * Math.PI * 174.61); // F3
          const s1b = Math.sin(absTime * 2 * Math.PI * 175.05) * 0.45; // warm chorus detune
          const s2 = Math.sin(absTime * 2 * Math.PI * 261.63) * 0.7; // C4
          const s3 = Math.sin(absTime * 2 * Math.PI * 220.0) * 0.38; // A3
          const s4 = Math.sin(absTime * 2 * Math.PI * 87.31) * 0.34; // F2 sub anchor
          sample = (s1 + s1b + s2 + s3 + s4) * 0.22;
          break;
        }
        case 'harbor_winter_wind': {
          lpState += 0.048 * (noiseSample - lpState);
          const gust = 0.68 + 0.32 * Math.sin(absTime * 0.75 + 0.4);
          const harborHorn =
            absTime < 2.2
              ? Math.sin(absTime * 2 * Math.PI * 110.0) * 0.09 * Math.sin((absTime / 2.2) * Math.PI)
              : 0;
          sample = lpState * gust * 1.38 + harborHorn;
          break;
        }
        case 'cobble_street_ambience': {
          lpState += 0.08 * (noiseSample - lpState);
          const rumble = Math.sin(absTime * 2 * Math.PI * 58) * 0.07;
          sample = lpState * 1.15 + rumble;
          break;
        }
        case 'wagon_wheels': {
          const hp = noiseSample - lpState;
          lpState += 0.2 * (noiseSample - lpState);
          bpState += 0.38 * (hp - bpState);
          // Rhythmic wooden wheel clatter & hoof cadence on cobblestones (~3.6 Hz)
          const cadence = Math.pow(0.5 + 0.5 * Math.sin(absTime * 2 * Math.PI * 3.6), 3.0);
          const clack = ((i * 6131) % 521) < 6 ? 0.48 : 0;
          sample = (bpState * 1.3 + clack * noiseSample) * (0.35 + 0.65 * cadence);
          break;
        }
        case 'tank_steel_groan': {
          lpState += 0.025 * (noiseSample - lpState);
          const strain = Math.sin(absTime * 2 * Math.PI * 78) * 0.45;
          const overtone = Math.sin(absTime * 2 * Math.PI * 156.8) * 0.22;
          const rivetTick = ((i * 8291) % 3407) < 4 ? 0.55 : 0;
          sample = (strain + overtone + lpState * 0.9 + rivetTick * noiseSample) * 0.72;
          break;
        }
        case 'steel_rupture_blast': {
          const dt = Math.max(0, absTime - cue.startSec);
          const sweep = 135 * Math.exp(-dt * 3.2) + 38;
          const boom = Math.sin(dt * 2 * Math.PI * sweep);
          const metallicSnap = Math.sin(dt * 2 * Math.PI * 420) * Math.exp(-dt * 9.5) * 0.5;
          lpState += 0.09 * (noiseSample - lpState);
          sample = (boom * 0.75 + metallicSnap + lpState * 1.45) * Math.exp(-dt * 0.95);
          break;
        }
        case 'molasses_surge_roar': {
          lpState += 0.032 * (noiseSample - lpState);
          const churn = Math.sin(absTime * 2 * Math.PI * 52) * 0.42;
          const swell = 0.78 + 0.22 * Math.sin(absTime * 2.4);
          sample = (lpState * 1.65 + churn) * swell * 0.85;
          break;
        }
        case 'timber_steel_crash': {
          const dt = Math.max(0, absTime - cue.startSec);
          const burstWindow = Math.abs(Math.sin(dt * 2 * Math.PI * 0.55));
          const hp = noiseSample - lpState;
          lpState += 0.16 * (noiseSample - lpState);
          bpState += 0.34 * (hp - bpState);
          const girderPing = Math.sin(dt * 2 * Math.PI * 215) * Math.exp(-(dt % 1.8) * 3.5) * 0.35;
          sample = (bpState * 1.55 + lpState * 0.9 + girderPing) * (0.45 + 0.55 * burstWindow);
          break;
        }
        case 'viscous_struggle_foley': {
          lpState += 0.065 * (noiseSample - lpState);
          // Slow heavy wading steps every ~1.25s
          const stepPhase = (absTime * 0.82) % 1;
          const squelch = Math.exp(-stepPhase * 5.2);
          const lowSquish = Math.sin(stepPhase * 2 * Math.PI * 95) * squelch * 0.38;
          sample = (lpState * 1.35 * squelch + lowSquish) * 0.85;
          break;
        }
        case 'verdict_gavel_impact': {
          const dt = Math.max(0, absTime - cue.startSec);
          const knock = Math.sin(dt * 2 * Math.PI * 112) * Math.exp(-dt * 6.5) * 0.85;
          const woodRes = Math.sin(dt * 2 * Math.PI * 330) * Math.exp(-dt * 8.0) * 0.45;
          sample = knock + woodRes;
          break;
        }
        case 'somber_brass_drone': {
          const s1 = Math.sin(absTime * 2 * Math.PI * 130.81); // C3
          const s2 = Math.sin(absTime * 2 * Math.PI * 196.0) * 0.58; // G3
          const s3 = Math.sin(absTime * 2 * Math.PI * 155.56) * 0.32; // Eb3
          const s4 = Math.sin(absTime * 2 * Math.PI * 65.41) * 0.4; // C2
          sample = (s1 + s2 + s3 + s4) * 0.24;
          break;
        }
        case 'elegy_c_minor_pad': {
          const s1 = Math.sin(absTime * 2 * Math.PI * 130.81); // C3
          const s1b = Math.sin(absTime * 2 * Math.PI * 131.2) * 0.4;
          const s2 = Math.sin(absTime * 2 * Math.PI * 196.0) * 0.62; // G3
          const s3 = Math.sin(absTime * 2 * Math.PI * 261.63) * 0.34; // C4
          sample = (s1 + s1b + s2 + s3) * 0.22;
          break;
        }
        case 'lighthouse_generator_fail': {
          const dt = Math.max(0, absTime - cue.startSec);
          const breakerClunk = dt < 0.16 ? Math.sin(dt * 2 * Math.PI * 145) * Math.exp(-dt * 18) * 0.85 : 0;
          const spinFreq = 165 * Math.exp(-dt * 1.9) + 28;
          const motorWhine = Math.sin(dt * 2 * Math.PI * spinFreq) * Math.exp(-dt * 1.15) * 0.55;
          lpState += 0.08 * (noiseSample - lpState);
          sample = breakerClunk + motorWhine + lpState * Math.exp(-dt * 1.4) * 0.65;
          break;
        }
        case 'lighthouse_cabinet_creak': {
          const dt = Math.max(0, absTime - cue.startSec);
          const creakSweep = 210 + Math.sin(dt * 5.2) * 55 + dt * 32;
          const woodStick = Math.sin(dt * 2 * Math.PI * creakSweep) * (0.5 + 0.5 * Math.sin(dt * 24));
          lpState += 0.14 * (noiseSample - lpState);
          sample = (woodStick * 0.42 + lpState * 0.55) * Math.exp(-dt * 0.65);
          break;
        }
        case 'lighthouse_burner_ignite': {
          const dt = Math.max(0, absTime - cue.startSec);
          const hissEnv = dt < 0.45 ? 1.0 : Math.exp(-(dt - 0.45) * 2.2);
          const whooshIgnite = dt > 0.38 ? Math.exp(-(dt - 0.38) * 1.8) * Math.sin((dt - 0.38) * 2 * Math.PI * 78) * 0.65 : 0;
          const hp = noiseSample - lpState;
          lpState += 0.22 * (noiseSample - lpState);
          sample = hp * 1.35 * hissEnv + whooshIgnite + lpState * 0.8 * hissEnv;
          break;
        }
        case 'lighthouse_crank_ratchet': {
          const dt = Math.max(0, absTime - cue.startSec);
          const rate = 3.2 + Math.min(4.0, dt * 1.1);
          const toothPhase = (dt * rate) % 1;
          const click = Math.exp(-toothPhase * 22) * Math.sin(toothPhase * 2 * Math.PI * 640);
          const gearHum = Math.sin(dt * 2 * Math.PI * 110) * 0.22;
          lpState += 0.12 * (noiseSample - lpState);
          sample = click * 0.68 + gearHum + lpState * 0.45;
          break;
        }
        case 'lighthouse_diesel_chug': {
          const pulse = Math.pow(0.5 + 0.5 * Math.sin(absTime * 2 * Math.PI * 7.5), 2.5);
          const piston = Math.sin(absTime * 2 * Math.PI * 56) * (0.45 + 0.55 * pulse);
          lpState += 0.05 * (noiseSample - lpState);
          sample = (piston * 0.68 + lpState * 0.9) * 0.72;
          break;
        }
        default:
          sample = 0;
      }

      const g = sample * cue.gain * env * duckMult;
      samplesLeft[i] += g * panL;
      samplesRight[i] += g * panR;
    }
  }

  let peakBeforeLimiter = 0;
  let sumSq = 0;
  const ceiling = 0.89125; // -1.0 dBFS peak protection
  for (let i = 0; i < frameCount; i++) {
    const l = samplesLeft[i];
    const r = samplesRight[i];
    const absMax = Math.max(Math.abs(l), Math.abs(r));
    if (absMax > peakBeforeLimiter) peakBeforeLimiter = absMax;
    // Soft knee peak protection so procedural bed never clips
    samplesLeft[i] = Math.abs(l) > ceiling ? Math.sign(l) * ceiling : l;
    samplesRight[i] = Math.abs(r) > ceiling ? Math.sign(r) * ceiling : r;
    sumSq += samplesLeft[i] * samplesLeft[i] + samplesRight[i] * samplesRight[i];
  }

  const rms = Math.sqrt(sumSq / (frameCount * 2));
  const rmsDb = rms > 1e-6 ? 20 * Math.log10(rms) : -96;

  return {
    sampleRate,
    channels: 2,
    samplesLeft,
    samplesRight,
    peakBeforeLimiter,
    rmsDb,
    includedCueIds: proceduralCues.map((c) => c.id),
  };
}

/** Encodes stereo Float32Array PCM buffers into a standard 16-bit PCM RIFF WAV Uint8Array */
export function encodeStereoWav(rendered: RenderedProceduralAudio): Uint8Array {
  const { sampleRate, channels, samplesLeft, samplesRight } = rendered;
  const numFrames = samplesLeft.length;
  const dataBytes = numFrames * channels * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buf);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * 2, true); // byte rate
  view.setUint16(32, channels * 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  let ptr = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, samplesLeft[i]));
    const r = Math.max(-1, Math.min(1, samplesRight[i]));
    view.setInt16(ptr, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(ptr + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    ptr += 4;
  }

  return new Uint8Array(buf);
}

/** Builds the persisted audio_mix_report.json payload for a given export window */
export function buildAudioMixReport(
  cues: AudioCue[],
  options: {
    startSec: number;
    durationSec: number;
    includeAudio: boolean;
    narrationFileExists: boolean;
    renderedBed: RenderedProceduralAudio | null;
    narrationSourcePath?: string;
    includedFileCueIds?: string[];
  },
): AudioMixReport {
  const endSec = options.startSec + options.durationSec;
  const activeCues = cues.filter((c) => c.endSec > options.startSec && c.startSec < endSec);

  const reportEntries: AudioMixCueReportEntry[] = activeCues.map((cue) => {
    const winStart = Math.max(options.startSec, cue.startSec);
    const winEnd = Math.min(endSec, cue.endSec);
    const effDur = Math.max(0, winEnd - winStart);

    let included = false;
    let reason = 'Excluded because includeAudio=false';

    if (options.includeAudio) {
      if (cue.sourceKind === 'FILE') {
        if (cue.trackType === 'NARRATION') {
          included = options.narrationFileExists;
          reason = included
            ? 'Included as primary narration stem'
            : 'ERROR: Narration source asset missing on disk';
        } else {
          included = Boolean(options.includedFileCueIds?.includes(cue.id));
          reason = included
            ? 'Mixed from license-cleared prepared audio asset via FFmpeg'
            : 'ERROR: Prepared SFX/ambience asset not found or omitted from mix';
        }
      } else {
        included = Boolean(options.renderedBed && options.renderedBed.includedCueIds.includes(cue.id));
        reason = included
          ? 'Synthesized into deterministic procedural stereo WAV bed'
          : 'Not present in synthesized procedural bed';
      }
    }

    return {
      id: cue.id,
      trackType: cue.trackType,
      label: cue.label,
      sourceKind: cue.sourceKind,
      windowStartSec: Number(winStart.toFixed(3)),
      windowEndSec: Number(winEnd.toFixed(3)),
      effectiveDurationSec: Number(effDur.toFixed(3)),
      gain: cue.gain,
      duckUnderNarration: cue.duckUnderNarration,
      included,
      reason,
    };
  });

  const plannedTracks = Array.from(new Set(activeCues.map((c) => c.trackType)));
  const includedTracks = Array.from(
    new Set(reportEntries.filter((e) => e.included).map((e) => e.trackType)),
  );
  const missingPlannedTracks = options.includeAudio
    ? plannedTracks.filter((t) => !includedTracks.includes(t))
    : [];

  return {
    generatedAt: new Date().toISOString(),
    sampleRate: options.renderedBed?.sampleRate ?? 44100,
    channels: options.renderedBed?.channels ?? 2,
    rangeStartSec: Number(options.startSec.toFixed(3)),
    rangeDurationSec: Number(options.durationSec.toFixed(3)),
    narrationIncluded: options.includeAudio && options.narrationFileExists,
    narrationSourcePath: options.narrationSourcePath ?? AUDIO_SRC,
    proceduralBedIncluded: options.includeAudio && Boolean(options.renderedBed),
    peakProtectionLimiterDb: -1.0,
    plannedCueCount: reportEntries.length,
    includedCueCount: reportEntries.filter((e) => e.included).length,
    excludedCueCount: reportEntries.filter((e) => !e.included).length,
    plannedTracks,
    includedTracks,
    missingPlannedTracks,
    peakSampleBeforeLimiter: Number((options.renderedBed?.peakBeforeLimiter ?? 0).toFixed(4)),
    rmsDbBed: Number((options.renderedBed?.rmsDb ?? -96).toFixed(2)),
    cues: reportEntries,
  };
}
