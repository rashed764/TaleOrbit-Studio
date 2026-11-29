/**
 * TALEORBIT — The Summer That Never Came
 * Master Audio-Synced Timeline & Deterministic Frame Evaluator
 *
 * Audio Asset: ElevenLabs_2026-11-29T14_26_16_Mark - Natural Conversations_pvc_s50_sim75_v4.mp3
 * Measured Duration: 73.090563 seconds (44.1 kHz mono)
 * Target Spec: 1080 x 1920 (9:16), 30 FPS -> 2193 total frames
 */

import type { EnvironmentBibleEntry } from './continuity';

export const VIDEO_WIDTH = 1080;
export const VIDEO_HEIGHT = 1920;
export const FPS = 30;
export const DURATION_SEC = 73.090563;
export const TOTAL_FRAMES = Math.round(DURATION_SEC * FPS); // 2193
export const AUDIO_SRC =
  '/assets/aistudio/ElevenLabs_2026-11-29T14_26_16_Mark_-_Natural_Conversations_pvc_s50_sim75_v4_46c72851.mp3';

export type SceneId =
  | '01'
  | '02'
  | '03'
  | '04'
  | '05'
  | '06'
  | '07'
  | '08'
  | '09'
  | '10'
  | '11';

export interface SceneDefinition {
  id: SceneId;
  title: string;
  startSec: number;
  endSec: number;
  startFrame: number;
  endFrame: number;
  envId: EnvironmentBibleEntry['id'];
  eraLabel: string;
  narrationSummary: string;
  visualAction: string;
  audioCue: string;
  cameraIntent: string;
}

/**
 * Cut windows refined directly to the measured ffmpeg silencedetect pauses
 * of the supplied ElevenLabs narration recording (master clock).
 */
export const SCENES: SceneDefinition[] = [
  {
    id: '01',
    title: 'The impossible summer',
    startSec: 0.0,
    endSec: 8.95,
    startFrame: 0,
    endFrame: 269,
    envId: 'ENV-01',
    eraLabel: 'JUNE 1816 · NEW ENGLAND',
    narrationSummary:
      'What if summer arrived, but the world stayed frozen? Imagine planting your crops for summer, then watching snow fall in June.',
    visualAction:
      'CHAR-01 plants seeds in a bright green field; sky cools as June snow begins falling.',
    audioCue: 'Birds & light farm ambience; cold wind enters as snow begins.',
    cameraIntent: 'Gentle push-in on farmer planting, tilting slightly upward into snowfall.',
  },
  {
    id: '02',
    title: 'A broken season',
    startSec: 8.95,
    endSec: 14.7,
    startFrame: 269,
    endFrame: 441,
    envId: 'ENV-02',
    eraLabel: 'SUMMER 1816 · NORTH ATLANTIC',
    narrationSummary:
      'In 1816, parts of Europe and North America faced a season that seemed broken.',
    visualAction:
      'North Atlantic map reveal highlighting regional cold fronts over Europe and North America, then frosted rural vignettes.',
    audioCue: 'Light map whoosh; rain/wind bed rises under regional weather.',
    cameraIntent: 'Map push-in gliding into split regional frost diorama.',
  },
  {
    id: '03',
    title: 'Crops fail',
    startSec: 14.7,
    endSec: 23.95,
    startFrame: 441,
    endFrame: 719,
    envId: 'ENV-01',
    eraLabel: 'JUNE 1816 · NEW ENGLAND',
    narrationSummary:
      'Frost returned. Cold rains soaked fields. In New England, snow fell in June. Crops failed, and food became scarce.',
    visualAction:
      'Same ENV-01 farm under cold rain and June snow; CHAR-01 examines damaged stalks beside sparse grain crates.',
    audioCue: 'Rain on leaves/roof, muddy ambience, subdued emotional strings.',
    cameraIntent: 'Medium tracking pan across wet crop rows to CHAR-01 and sparse grain crate.',
  },
  {
    id: '04',
    title: 'The distant cause',
    startSec: 23.95,
    endSec: 26.9,
    startFrame: 719,
    endFrame: 807,
    envId: 'ENV-05',
    eraLabel: 'GLOBAL TRANSIT',
    narrationSummary: 'But the cause was thousands of miles away.',
    visualAction:
      'Rapid orbital pull-out from North America across oceans toward the Indonesian archipelago, with brief comprehension hold.',
    audioCue: 'Farm ambience drops; transition whoosh & low suspense swell.',
    cameraIntent: 'Sweeping globe arc from New England (42°N, 71°W) to Sumbawa (8°S, 118°E).',
  },
  {
    id: '05',
    title: 'Tambora erupts',
    startSec: 26.9,
    endSec: 33.75,
    startFrame: 807,
    endFrame: 1013,
    envId: 'ENV-03',
    eraLabel: 'APRIL 1815 · SUMBAWA, INDONESIA',
    narrationSummary:
      'The year before, Mount Tambora erupted on Indonesia’s Sumbawa Island. In April 1815, the volcano sent enormous amounts of…',
    visualAction:
      'Reveal Sumbawa Island and Mount Tambora; April 1815 eruption builds a towering ash plume and glowing caldera.',
    audioCue: 'Deep volcanic rumble, eruption blast, rock and ash surge.',
    cameraIntent: 'Low heroic tilt-up along Tambora slopes as the eruption column explodes skyward.',
  },
  {
    id: '06',
    title: 'Sulfur dioxide rises',
    startSec: 33.75,
    endSec: 38.55,
    startFrame: 1013,
    endFrame: 1157,
    envId: 'ENV-04',
    eraLabel: 'STRATOSPHERE · 20–40 KM ALTITUDE',
    narrationSummary: '…sulfur dioxide high into the atmosphere.',
    visualAction:
      'Camera ascends past heavy ash through atmospheric layers, isolating translucent SO₂ gas molecules rising into the stratosphere.',
    audioCue: 'Rising airy tone; deep rumble fades into crisp upper-atmosphere wind.',
    cameraIntent: 'Vertical crane ascent tracking SO₂ molecules past the tropopause line.',
  },
  {
    id: '07',
    title: 'Aerosol formation',
    startSec: 38.55,
    endSec: 42.6,
    startFrame: 1157,
    endFrame: 1278,
    envId: 'ENV-04',
    eraLabel: 'CHEMICAL TRANSFORMATION',
    narrationSummary: 'There, the gas transformed into tiny sulfate aerosols.',
    visualAction:
      'Stylized macro scientific view: SO₂ molecules react and crystallize into shimmering sulfate aerosol droplets; brief hold.',
    audioCue: 'Soft crystalline transformation chime, clean airy bed.',
    cameraIntent: 'Macro slow orbit around stylized transforming molecular cluster.',
  },
  {
    id: '08',
    title: 'Sunlight is scattered',
    startSec: 42.6,
    endSec: 49.65,
    startFrame: 1278,
    endFrame: 1490,
    envId: 'ENV-05',
    eraLabel: 'RADIATIVE SCATTERING',
    narrationSummary:
      'Winds spread them around the world. These particles scattered some incoming sunlight, helping cool Earth’s surface.',
    visualAction:
      'Stratospheric winds carry the aerosol veil around the globe, then a clean cross-section diagram shows partial sunlight scattering.',
    audioCue: 'Wind sweep, restrained shimmer & tonal swell.',
    cameraIntent: 'Globe drift transitioning to clean side-angle solar scattering schematic.',
  },
  {
    id: '09',
    title: 'The cold summer returns',
    startSec: 49.65,
    endSec: 57.05,
    startFrame: 1490,
    endFrame: 1712,
    envId: 'ENV-01',
    eraLabel: 'SUMMER 1816 · NEW ENGLAND',
    narrationSummary:
      'So when summer came in 1816, many communities were still shivering, and farmers were watching their harvests fail.',
    visualAction:
      'Return to the exact ENV-01 farmstead and CHAR-01 farmer—now shivering in sleet/frost beside stunted, ruined crop rows.',
    audioCue: 'Cold wind, soft rain, emotional strings rise gently.',
    cameraIntent: 'Slow dolly-in toward shivering CHAR-01 looking over wilted rows.',
  },
  {
    id: '10',
    title: 'The name',
    startSec: 57.05,
    endSec: 60.45,
    startFrame: 1712,
    endFrame: 1814,
    envId: 'ENV-01',
    eraLabel: '1816 · HISTORICAL TITLE',
    narrationSummary: 'The year became known as the year without a summer.',
    visualAction:
      'Wide aerial retreat over the cold New England countryside; post-production title card reads “THE YEAR WITHOUT A SUMMER — 1816”.',
    audioCue: 'One restrained cinematic impact; music briefly resolves.',
    cameraIntent: 'High aerial pull-back revealing the full frosted valley.',
  },
  {
    id: '11',
    title: 'Final scientific perspective',
    startSec: 60.45,
    endSec: DURATION_SEC,
    startFrame: 1814,
    endFrame: TOTAL_FRAMES,
    envId: 'ENV-05',
    eraLabel: 'CLIMATE PERSPECTIVE · 1815–1816',
    narrationSummary:
      'Tambora was the main trigger, though natural climate patterns also shaped regional weather. It did not freeze the whole planet, but its eruption sent a cooling shock across oceans, changing lives far from the island.',
    visualAction:
      'Balanced Earth globe with Sumbawa subtly connected by oceanic & atmospheric waves to distant regional weather zones—never globally frozen.',
    audioCue: 'Orchestral resolution and gentle atmospheric swell fading cleanly at 73.09s.',
    cameraIntent: 'Slow majestic orbital pull-out into serene atmospheric twilight.',
  },
];

export interface SubtitleCue {
  id: number;
  startSec: number;
  endSec: number;
  text: string;
}

/**
 * Word/phrase-level captions aligned directly to the measured waveform pauses
 * of the supplied ElevenLabs narration recording.
 */
export const SUBTITLE_CUES: SubtitleCue[] = [
  { id: 1, startSec: 0.0, endSec: 1.65, text: 'What if summer arrived,' },
  { id: 2, startSec: 1.75, endSec: 3.7, text: 'but the world stayed frozen?' },
  { id: 3, startSec: 4.05, endSec: 6.18, text: 'Imagine planting your crops for summer,' },
  { id: 4, startSec: 6.3, endSec: 8.75, text: 'then watching snow fall in June.' },
  { id: 5, startSec: 9.25, endSec: 10.65, text: 'In 1816,' },
  { id: 6, startSec: 10.72, endSec: 14.55, text: 'parts of Europe and North America faced a season that seemed broken.' },
  { id: 7, startSec: 14.9, endSec: 16.05, text: 'Frost returned.' },
  { id: 8, startSec: 16.25, endSec: 18.25, text: 'Cold rains soaked fields.' },
  { id: 9, startSec: 18.45, endSec: 21.0, text: 'In New England, snow fell in June.' },
  { id: 10, startSec: 21.22, endSec: 23.8, text: 'Crops failed, and food became scarce.' },
  { id: 11, startSec: 24.15, endSec: 26.75, text: 'But the cause was thousands of miles away.' },
  { id: 12, startSec: 27.1, endSec: 31.75, text: 'The year before, Mount Tambora erupted on Indonesia’s Sumbawa Island.' },
  { id: 13, startSec: 32.0, endSec: 33.72, text: 'In April 1815,' },
  { id: 14, startSec: 33.8, endSec: 38.4, text: 'the volcano sent enormous amounts of sulfur dioxide high into the atmosphere.' },
  { id: 15, startSec: 38.68, endSec: 42.5, text: 'There, the gas transformed into tiny sulfate aerosols.' },
  { id: 16, startSec: 42.75, endSec: 44.85, text: 'Winds spread them around the world.' },
  { id: 17, startSec: 45.15, endSec: 49.5, text: 'These particles scattered some incoming sunlight, helping cool Earth’s surface.' },
  { id: 18, startSec: 49.85, endSec: 54.35, text: 'So when summer came in 1816, many communities were still shivering,' },
  { id: 19, startSec: 54.48, endSec: 56.9, text: 'and farmers were watching their harvests fail.' },
  { id: 20, startSec: 57.25, endSec: 60.1, text: 'The year became known as the “Year Without a Summer.”' },
  { id: 21, startSec: 60.6, endSec: 65.5, text: 'Tambora was the main trigger, though natural climate patterns also shaped regional weather.' },
  { id: 22, startSec: 65.8, endSec: 70.75, text: 'It did not freeze the whole planet, but its eruption sent a cooling shock across oceans,' },
  { id: 23, startSec: 70.85, endSec: 73.05, text: 'changing lives far from the island.' },
];

export interface TimelineEvaluation {
  frame: number;
  timeSec: number;
  normalizedTotal: number;
  scene: SceneDefinition;
  sceneIndex: number;
  sceneProgress: number; // 0..1 inside active scene
  subtitle: SubtitleCue | null;
  /** 0 = bright warm June, 1 = deep frozen/storm chill */
  coldFactor: number;
}

export function clamp01(v: number): number {
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0 || 1));
  return t * t * (3 - 2 * t);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function getSceneForFrame(frame: number): { scene: SceneDefinition; index: number } {
  const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.floor(frame)));
  for (let i = 0; i < SCENES.length; i++) {
    const s = SCENES[i];
    if (clamped >= s.startFrame && clamped < s.endFrame) {
      return { scene: s, index: i };
    }
  }
  return { scene: SCENES[SCENES.length - 1], index: SCENES.length - 1 };
}

export function getSubtitleForTime(timeSec: number): SubtitleCue | null {
  for (let i = 0; i < SUBTITLE_CUES.length; i++) {
    const c = SUBTITLE_CUES[i];
    if (timeSec >= c.startSec && timeSec <= c.endSec) {
      return c;
    }
  }
  return null;
}

export function evaluateTimeline(frameInput: number): TimelineEvaluation {
  const frame = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.floor(frameInput)));
  const timeSec = frame / FPS;
  const normalizedTotal = frame / Math.max(1, TOTAL_FRAMES - 1);
  const { scene, index } = getSceneForFrame(frame);
  const span = Math.max(1, scene.endFrame - scene.startFrame);
  const sceneProgress = clamp01((frame - scene.startFrame) / span);
  const subtitle = getSubtitleForTime(timeSec);

  let coldFactor = 0;
  if (scene.id === '01') {
    // Begins warm June morning, cools sharply once "watching snow fall in June" starts (~5.5s)
    coldFactor = smoothstep(0.45, 0.92, sceneProgress);
  } else if (scene.id === '02' || scene.id === '03' || scene.id === '09' || scene.id === '10') {
    coldFactor = 1;
  } else if (scene.id === '04') {
    coldFactor = 1 - smoothstep(0.1, 0.7, sceneProgress) * 0.6;
  } else if (scene.id === '05') {
    coldFactor = 0.05;
  } else if (scene.id === '06' || scene.id === '07') {
    coldFactor = 0.5;
  } else if (scene.id === '08' || scene.id === '11') {
    coldFactor = 0.55;
  }

  return {
    frame,
    timeSec,
    normalizedTotal,
    scene,
    sceneIndex: index,
    sceneProgress,
    subtitle,
    coldFactor,
  };
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const hundredths = Math.floor((safe % 1) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

/**
 * Generates canonical Markdown timing table directly from SCENES (single source of truth).
 */
export function generateTimelineMarkdown(): string {
  const lines = [
    '# TALEORBIT — Canonical Audio-Synced Timeline',
    '',
    `Master Audio: \`${AUDIO_SRC}\` (${DURATION_SEC.toFixed(6)}s · ${FPS} FPS · ${TOTAL_FRAMES} frames)`,
    '',
    '| Scene | Window | Frames | Env | Title | Camera Intent |',
    '|---|---|---|---|---|---|',
  ];
  for (const sc of SCENES) {
    lines.push(
      `| ${sc.id} | ${formatTimecode(sc.startSec)}–${formatTimecode(sc.endSec)} | ${sc.startFrame}–${sc.endFrame} | ${sc.envId} | ${sc.title} | ${sc.cameraIntent} |`,
    );
  }
  lines.push('');
  return lines.join('\n');
}
