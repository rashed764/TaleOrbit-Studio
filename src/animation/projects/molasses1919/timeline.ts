/**
 * TALEORBIT — The Day Boston Drowned in Molasses (January 15, 1919)
 * Independently Designed Story Timeline & Deterministic Frame Evaluator
 *
 * Audio Asset: ElevenLabs_2026-11-29T17_26_53_Mark_-_Natural_Conversations_pvc_s50_sim75_v4_0802db26.mp3
 * Measured Duration: 75.650563 seconds (44.1 kHz mono)
 * Target Spec: 1080 x 1920 (9:16), 30 FPS -> 2270 total frames
 */

import type { EnvironmentBibleEntry } from '../../continuity';
import type { SceneDefinition, SceneId, SubtitleCue } from '../../timeline';

export const MOLASSES_VIDEO_WIDTH = 1080;
export const MOLASSES_VIDEO_HEIGHT = 1920;
export const MOLASSES_FPS = 30;
export const MOLASSES_DURATION_SEC = 75.650563;
export const MOLASSES_TOTAL_FRAMES = Math.round(MOLASSES_DURATION_SEC * MOLASSES_FPS); // 2270
export const MOLASSES_AUDIO_SRC =
  '/assets/aistudio/ElevenLabs_2026-11-29T17_26_53_Mark_-_Natural_Conversations_pvc_s50_sim75_v4_0802db26.mp3';

export type MolassesEnvId = 'ENV-01' | 'ENV-02';

export interface MolassesSceneDefinition extends Omit<SceneDefinition, 'envId'> {
  envId: EnvironmentBibleEntry['id'];
  locationId: MolassesEnvId;
}

export const MOLASSES_SCENES: MolassesSceneDefinition[] = [
  {
    id: '01',
    title: 'Boston drowned in molasses',
    startSec: 0.0,
    endSec: 3.0,
    startFrame: 0,
    endFrame: 90,
    envId: 'ENV-01',
    locationId: 'ENV-01',
    eraLabel: 'JANUARY 15, 1919 · BOSTON',
    narrationSummary: 'The day Boston drowned in molasses.',
    visualAction:
      'Low cobblestone street-level opening skim toward the towering dark-brown storage tank silhouette at 529 Commercial Street as winter twilight reflects off damp stone.',
    audioCue: 'Cold harbor wind swell and muted Boston waterfront horn.',
    cameraIntent: 'Low cobble-skimming forward push framing the looming tank silhouette.',
  },
  {
    id: '02',
    title: 'When the street begins to move',
    startSec: 3.0,
    endSec: 10.2,
    startFrame: 90,
    endFrame: 306,
    envId: 'ENV-01',
    locationId: 'ENV-01',
    eraLabel: 'COMMERCIAL STREET · NORTH END',
    narrationSummary:
      'Imagine standing on a peaceful Boston street, when suddenly, the street itself begins to move.',
    visualAction:
      'Representative North End bystander CHAR-01 walks along Commercial Street beside horse wagon PROP-03 (CHAR-02) under the elevated railway; at 6.5s low structural tremor ripples street puddles and CHAR-01 freezes.',
    audioCue: 'Horse hooves & wooden cart wheels on cobbles interrupted by low steel sub-groan.',
    cameraIntent: 'Eye-level medium-wide push-in turning subtly as the ground tremor hits.',
  },
  {
    id: '03',
    title: 'The 50-foot steel tank',
    startSec: 10.2,
    endSec: 22.1,
    startFrame: 306,
    endFrame: 663,
    envId: 'ENV-01',
    locationId: 'ENV-01',
    eraLabel: '529 COMMERCIAL STREET · 1919',
    narrationSummary:
      'January 15th, 1919, Boston’s North End. A massive steel tank, nearly 50 feet tall, held over 2.3 million gallons of molasses.',
    visualAction:
      'Camera cranes up the full riveted steel height of PROP-01 beside Engine 31 firehouse and Boston Harbor, highlighting its 50-foot elevation and 2.3 million gallon capacity.',
    audioCue: 'Harbor wind rises against hollow steel tank resonance.',
    cameraIntent: 'Low heroic crane tilt-up from street curb to tank rim against winter sky.',
  },
  {
    id: '04',
    title: 'A leaking secret painted brown',
    startSec: 22.1,
    endSec: 29.4,
    startFrame: 663,
    endFrame: 882,
    envId: 'ENV-01',
    locationId: 'ENV-01',
    eraLabel: 'LOWER STEEL SEAM · WARNING SIGNS',
    narrationSummary:
      'But the tank had a secret. It had been leaking for years. The company even painted it brown to hide the stains.',
    visualAction:
      'Tight macro inspection along lower steel rings: dark glistening molasses drips ooze between strained rivets while fresh dark-brown camouflage paint strokes cover the weathered seams.',
    audioCue: 'Intimate metallic creaks, stressed rivet pops, and tense low brass drone.',
    cameraIntent: 'Tight lateral macro creep along lower riveted seam with shallow focus.',
  },
  {
    id: '05',
    title: 'The tank suddenly ruptured',
    startSec: 29.4,
    endSec: 34.3,
    startFrame: 882,
    endFrame: 1029,
    envId: 'ENV-01',
    locationId: 'ENV-01',
    eraLabel: 'MIDDAY RUPTURE · JAN 15, 1919',
    narrationSummary: 'Then, just after 1 p.m., the tank suddenly ruptured.',
    visualAction:
      'Brittle fracture tears open the lower steel seam; Rapier3D-baked steel hull plates and sheared rivets blast outward across Commercial Street as a dense dark surge erupts from the base.',
    audioCue: 'Thunderous steel-tearing blast, popping rivets, and explosive initial gush.',
    cameraIntent: 'Reactive snap pull-back from tank flank as steel plates fly past.',
  },
  {
    id: '06',
    title: 'The 35 mph molasses wave',
    startSec: 34.3,
    endSec: 43.0,
    startFrame: 1029,
    endFrame: 1290,
    envId: 'ENV-01',
    locationId: 'ENV-01',
    eraLabel: '35 MPH SURGE · NORTH END',
    narrationSummary:
      'A gigantic wave of dark, sticky molasses came crashing through the neighborhood, reaching an estimated speed of 35 miles per hour.',
    visualAction:
      'Towering dark-amber glossy wave front (~20–25 ft scale crest) races down Commercial Street beneath the Atlantic Avenue elevated railway, carrying churned timber debris.',
    audioCue: 'Deep viscous roaring surge and rushing air.',
    cameraIntent: 'Fast reverse street-level tracking shot pacing just ahead of the oncoming wave.',
  },
  {
    id: '07',
    title: 'Buildings, vehicles, and railway crushed',
    startSec: 43.0,
    endSec: 50.25,
    startFrame: 1290,
    endFrame: 1508,
    envId: 'ENV-01',
    locationId: 'ENV-01',
    eraLabel: 'COMMERCIAL STREET IMPACT ZONE',
    narrationSummary:
      'It smashed buildings, crushed vehicles, damaged railway tracks, and swept people and animals into its path.',
    visualAction:
      'Molasses torrent knocks Engine 31 firehouse off its foundation, crushes wagon PROP-03, bends an Elevated Railway steel support pier (PROP-04), and sweeps representative 2D silhouettes in non-graphic motion.',
    audioCue: 'Splintering timber, buckling steel girder groan, and heavy crash impacts.',
    cameraIntent: 'High oblique three-quarter arc sweeping across the full path of destruction.',
  },
  {
    id: '08',
    title: 'Rescuers trapped in thick syrup',
    startSec: 50.25,
    endSec: 55.9,
    startFrame: 1508,
    endFrame: 1677,
    envId: 'ENV-01',
    locationId: 'ENV-01',
    eraLabel: 'RESCUE EFFORT · COMMERCIAL STREET',
    narrationSummary:
      'Rescuers rushed in, but the thick molasses made every movement almost impossible.',
    visualAction:
      'Thick waist/knee-deep glossy molasses blankets the street; flat-2D rescuer CHAR-03 leans heavily forward, straining step by step with a timber rescue pole toward stranded CHAR-01.',
    audioCue: 'Heavy viscous squelch foley and somber minor strings.',
    cameraIntent: 'Slow intimate eye-level dolly-in emphasizing physical resistance in deep syrup.',
  },
  {
    id: '09',
    title: '21 dead, 150 injured',
    startSec: 55.9,
    endSec: 61.9,
    startFrame: 1677,
    endFrame: 1857,
    envId: 'ENV-01',
    locationId: 'ENV-01',
    eraLabel: 'HUMAN TOLL · JANUARY 15, 1919',
    narrationSummary:
      'When the disaster was over, 21 people were dead. Another 150 were injured.',
    visualAction:
      'Quiet elevated pullback over the dark molasses-coated ruins of Commercial Street and tilted Engine 31; dignified memorial title overlay reads "21 KILLED · 150 INJURED".',
    audioCue: 'Music strips back to low mournful sustained chord and winter wind.',
    cameraIntent: 'Solemn elevated pull-back revealing the quieted neighborhood footprint.',
  },
  {
    id: '10',
    title: 'Owners found negligent',
    startSec: 61.9,
    endSec: 66.4,
    startFrame: 1857,
    endFrame: 1992,
    envId: 'ENV-02',
    locationId: 'ENV-02',
    eraLabel: '1925 COURT INVESTIGATION · AUDITOR OGDEN',
    narrationSummary:
      'Investigations later found the tank’s owners responsible for negligence.',
    visualAction:
      'Forensic structural cutaway of the Purity Distilling tank highlights thin overstressed lower steel plates and failed rivet seam under hydrostatic load, stamped "NEGLIGENCE CONFIRMED".',
    audioCue: 'Resonant gavel/verdict impact over focused investigative tone.',
    cameraIntent: 'Controlled orbital inspection around the forensic structural cutaway.',
  },
  {
    id: '11',
    title: 'Boston drowned in molasses',
    startSec: 66.4,
    endSec: MOLASSES_DURATION_SEC,
    startFrame: 1992,
    endFrame: MOLASSES_TOTAL_FRAMES,
    envId: 'ENV-01',
    locationId: 'ENV-01',
    eraLabel: 'BOSTON NORTH END · HISTORICAL LEGACY',
    narrationSummary:
      'A disaster that sounds almost impossible, but on that January afternoon, Boston didn’t drown in water. It drowned in molasses.',
    visualAction:
      'Final twilight aerial crane pull-out rising over the dark molasses-covered North End waterfront, fractured tank ring, and calm Boston Harbor as pale winter mist settles.',
    audioCue: 'Somber elegy pad resolves and fades cleanly at 75.65s.',
    cameraIntent: 'High twilight aerial crane pull-out resolving cleanly over Boston Harbor.',
  },
];

export const MOLASSES_SUBTITLE_CUES: SubtitleCue[] = [
  { id: 1, startSec: 0.0, endSec: 2.65, text: 'The day Boston drowned in molasses.' },
  { id: 2, startSec: 3.35, endSec: 6.1, text: 'Imagine standing on a peaceful Boston street,' },
  { id: 3, startSec: 6.65, endSec: 7.55, text: 'when suddenly,' },
  { id: 4, startSec: 7.72, endSec: 9.85, text: 'the street itself begins to move.' },
  { id: 5, startSec: 10.6, endSec: 13.1, text: 'January 15th, 1919, Boston’s North End.' },
  { id: 6, startSec: 13.35, endSec: 17.15, text: 'A massive steel tank, nearly 50 feet tall,' },
  { id: 7, startSec: 17.22, endSec: 21.95, text: 'held over 2.3 million gallons of molasses.' },
  { id: 8, startSec: 22.4, endSec: 23.85, text: 'But the tank had a secret.' },
  { id: 9, startSec: 24.18, endSec: 26.0, text: 'It had been leaking for years.' },
  {
    id: 10,
    startSec: 26.28,
    endSec: 29.25,
    text: 'The company even painted it brown to hide the stains.',
  },
  { id: 11, startSec: 29.65, endSec: 34.2, text: 'Then, just after 1 p.m., the tank suddenly ruptured.' },
  {
    id: 12,
    startSec: 34.48,
    endSec: 39.25,
    text: 'A gigantic wave of dark, sticky molasses came crashing through the neighborhood,',
  },
  {
    id: 13,
    startSec: 39.42,
    endSec: 42.9,
    text: 'reaching an estimated speed of 35 miles per hour.',
  },
  {
    id: 14,
    startSec: 43.22,
    endSec: 46.05,
    text: 'It smashed buildings, crushed vehicles, damaged railway tracks,',
  },
  {
    id: 15,
    startSec: 47.2,
    endSec: 50.0,
    text: 'and swept people and animals into its path.',
  },
  {
    id: 16,
    startSec: 50.55,
    endSec: 55.7,
    text: 'Rescuers rushed in, but the thick molasses made every movement almost impossible.',
  },
  {
    id: 17,
    startSec: 56.15,
    endSec: 59.35,
    text: 'When the disaster was over, 21 people were dead.',
  },
  { id: 18, startSec: 59.55, endSec: 61.75, text: 'Another 150 were injured.' },
  {
    id: 19,
    startSec: 62.15,
    endSec: 66.15,
    text: 'Investigations later found the tank’s owners responsible for negligence.',
  },
  { id: 20, startSec: 66.65, endSec: 69.45, text: 'A disaster that sounds almost impossible,' },
  {
    id: 21,
    startSec: 69.65,
    endSec: 73.35,
    text: 'but on that January afternoon, Boston didn’t drown in water.',
  },
  { id: 22, startSec: 73.6, endSec: 75.55, text: 'It drowned in molasses.' },
];

export interface MolassesTimelineEvaluation {
  frame: number;
  timeSec: number;
  normalizedTotal: number;
  scene: MolassesSceneDefinition;
  sceneIndex: number;
  sceneProgress: number;
  subtitle: SubtitleCue | null;
  /** 0 = pre-rupture intact tank, 1 = post-rupture flooded street */
  disasterFactor: number;
  /** 0..1 flood surge intensity across street */
  waveProgress: number;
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

export function getMolassesSceneForFrame(frame: number): {
  scene: MolassesSceneDefinition;
  index: number;
} {
  const clamped = Math.max(0, Math.min(MOLASSES_TOTAL_FRAMES - 1, Math.floor(frame)));
  for (let i = 0; i < MOLASSES_SCENES.length; i++) {
    const s = MOLASSES_SCENES[i];
    if (clamped >= s.startFrame && clamped < s.endFrame) {
      return { scene: s, index: i };
    }
  }
  return {
    scene: MOLASSES_SCENES[MOLASSES_SCENES.length - 1],
    index: MOLASSES_SCENES.length - 1,
  };
}

export function getMolassesSubtitleForTime(timeSec: number): SubtitleCue | null {
  for (let i = 0; i < MOLASSES_SUBTITLE_CUES.length; i++) {
    const c = MOLASSES_SUBTITLE_CUES[i];
    if (timeSec >= c.startSec && timeSec <= c.endSec) {
      return c;
    }
  }
  return null;
}

export function evaluateMolassesTimeline(frameInput: number): MolassesTimelineEvaluation {
  const frame = Math.max(0, Math.min(MOLASSES_TOTAL_FRAMES - 1, Math.floor(frameInput)));
  const timeSec = frame / MOLASSES_FPS;
  const normalizedTotal = frame / Math.max(1, MOLASSES_TOTAL_FRAMES - 1);
  const { scene, index } = getMolassesSceneForFrame(frame);
  const span = Math.max(1, scene.endFrame - scene.startFrame);
  const sceneProgress = clamp01((frame - scene.startFrame) / span);
  const subtitle = getMolassesSubtitleForTime(timeSec);

  let disasterFactor = 0;
  let waveProgress = 0;
  if (scene.id === '05') {
    // Frame 882..899 (29.40..29.97s): intact pre-rupture strain only (disasterFactor = 0).
    // Frame 900 (30.00s): exact structural failure & molasses release onset.
    disasterFactor = frame >= 900 ? Math.max(0.08, smoothstep(0.122, 0.58, sceneProgress)) : 0;
    waveProgress = frame >= 900 ? smoothstep(0.122, 1.0, sceneProgress) * 0.25 : 0;
  } else if (scene.id === '06') {
    disasterFactor = 1;
    waveProgress = lerp(0.25, 0.85, sceneProgress);
  } else if (scene.id === '07') {
    disasterFactor = 1;
    waveProgress = lerp(0.85, 1.0, sceneProgress);
  } else if (scene.id === '08' || scene.id === '09' || scene.id === '11') {
    disasterFactor = 1;
    waveProgress = 1;
  } else if (scene.id === '10') {
    disasterFactor = 1;
    waveProgress = 0;
  }

  return {
    frame,
    timeSec,
    normalizedTotal,
    scene,
    sceneIndex: index,
    sceneProgress,
    subtitle,
    disasterFactor,
    waveProgress,
  };
}

export function formatMolassesTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const hundredths = Math.floor((safe % 1) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export function generateMolassesTimelineMarkdown(): string {
  const lines = [
    '# TALEORBIT — The Day Boston Drowned in Molasses (1919)',
    '',
    `Master Audio: \`${MOLASSES_AUDIO_SRC}\` (${MOLASSES_DURATION_SEC.toFixed(6)}s · ${MOLASSES_FPS} FPS · ${MOLASSES_TOTAL_FRAMES} frames)`,
    '',
    '| Scene | Window | Frames | Env | Title | Camera Intent |',
    '|---|---|---|---|---|---|',
  ];
  for (const sc of MOLASSES_SCENES) {
    lines.push(
      `| ${sc.id} | ${formatMolassesTimecode(sc.startSec)}–${formatMolassesTimecode(sc.endSec)} | ${sc.startFrame}–${sc.endFrame} | ${sc.envId} | ${sc.title} | ${sc.cameraIntent} |`,
    );
  }
  lines.push('');
  return lines.join('\n');
}
