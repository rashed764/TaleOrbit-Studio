import * as THREE from 'three';
import type { AudioCue } from './audioPlan';
import type {
  CameraClippingAuditReport,
  CameraCollisionIncident,
  CameraEvaluation,
} from './cameraChoreography';
import type { ShotPostConfig } from './postprocessingPipeline';
import type { SceneId, TimelineEvaluation } from './timeline';

export const LIGHTHOUSE_PROJECT_ID = 'LIGHTHOUSE-KEEPER-NOBODY-RESPECTED';
export const LIGHTHOUSE_DURATION_SEC = 81.084082;
export const LIGHTHOUSE_FPS = 30;
export const LIGHTHOUSE_TOTAL_FRAMES = 2433;

export interface LighthouseSentenceTiming {
  id: number;
  beat: string;
  text: string;
  startSec: number;
  endSec: number;
  speaker?: 'NARRATOR' | 'CHAR-02';
}

/**
 * Immutable sentence-level timings from Session 1 `narration/sentence_times.json`.
 * Narration is the master clock for all cuts, motion, subtitles, and audio ducking.
 */
export const LIGHTHOUSE_SENTENCE_TIMINGS: readonly LighthouseSentenceTiming[] = [
  { id: 1, beat: 'BEAT-01', text: 'They called him the most useless man in town.', startSec: 0.0, endSec: 2.578 },
  {
    id: 2,
    beat: 'BEAT-01',
    text: 'Every night, while the harbor slept, the old lighthouse keeper climbed hundreds of stone steps to clean a giant glass lens and wind its ancient gears.',
    startSec: 3.197,
    endSec: 12.379,
  },
  { id: 3, beat: 'BEAT-02', text: 'The fishermen laughed.', startSec: 12.957, endSec: 14.048 },
  {
    id: 4,
    beat: 'BEAT-02',
    text: '"Ships have engines and radios! Who needs a lighthouse?"',
    startSec: 14.534,
    endSec: 17.791,
    speaker: 'CHAR-02',
  },
  { id: 5, beat: 'BEAT-02', text: 'He never argued.', startSec: 18.414, endSec: 19.157 },
  { id: 6, beat: 'BEAT-02', text: 'He just kept the light ready.', startSec: 19.728, endSec: 21.135 },
  { id: 7, beat: 'BEAT-03', text: 'Then, one night, a brutal storm swallowed the coast.', startSec: 21.768, endSec: 25.558 },
  { id: 8, beat: 'BEAT-03', text: 'Waves smashed against the harbor wall.', startSec: 26.029, endSec: 28.242 },
  { id: 9, beat: 'BEAT-03', text: 'Three fishing boats were still trapped at sea.', startSec: 28.814, endSec: 31.044 },
  { id: 10, beat: 'BEAT-04', text: 'A bolt of lightning struck the lighthouse.', startSec: 31.661, endSec: 33.706 },
  { id: 11, beat: 'BEAT-04', text: 'The generator died.', startSec: 34.178, endSec: 35.172 },
  { id: 12, beat: 'BEAT-04', text: 'The entire town went dark.', startSec: 35.696, endSec: 37.411 },
  {
    id: 13,
    beat: 'BEAT-04',
    text: 'People rushed to the shore, but there was nothing to guide the boats home.',
    startSec: 38.036,
    endSec: 41.411,
  },
  { id: 14, beat: 'BEAT-05', text: 'The keeper opened a dusty emergency cabinet.', startSec: 42.023, endSec: 44.314 },
  {
    id: 15,
    beat: 'BEAT-05',
    text: 'Inside was an old oil burner and a hand-wound mechanism, equipment everyone had called useless.',
    startSec: 44.899,
    endSec: 50.591,
  },
  {
    id: 16,
    beat: 'BEAT-05',
    text: 'His hands trembled as he lit the flame and forced the gears to turn.',
    startSec: 51.169,
    endSec: 54.732,
  },
  {
    id: 17,
    beat: 'BEAT-06',
    text: 'Then, through the rain, one enormous golden beam swept across the ocean.',
    startSec: 55.379,
    endSec: 60.56,
  },
  { id: 18, beat: 'BEAT-06', text: 'The boats saw it.', startSec: 61.157, endSec: 61.94 },
  {
    id: 19,
    beat: 'BEAT-07',
    text: 'One by one, they followed the light through the dangerous rocks and into the safe harbor.',
    startSec: 62.458,
    endSec: 67.006,
  },
  { id: 20, beat: 'BEAT-08', text: 'At sunrise, the town fell silent.', startSec: 67.628, endSec: 69.967 },
  {
    id: 21,
    beat: 'BEAT-08',
    text: 'The man they had mocked had saved every boat, and every life aboard.',
    startSec: 70.582,
    endSec: 74.856,
  },
  { id: 22, beat: 'BEAT-08', text: 'Because the lighthouse was never just a lamp.', startSec: 75.453, endSec: 77.557 },
  {
    id: 23,
    beat: 'BEAT-08',
    text: 'It was a promise that someone was still watching.',
    startSec: 78.017,
    endSec: 80.845,
  },
];

export function isLighthouseNarrationSpeakingAt(timeSec: number): boolean {
  for (let i = 0; i < LIGHTHOUSE_SENTENCE_TIMINGS.length; i++) {
    const s = LIGHTHOUSE_SENTENCE_TIMINGS[i];
    if (timeSec >= s.startSec && timeSec <= s.endSec) return true;
  }
  return false;
}

export function isCharacterQuoteActiveAt(timeSec: number): boolean {
  // Sentence 4: "Ships have engines and radios! Who needs a lighthouse?" (14.534..17.791s)
  return timeSec >= 14.534 && timeSec <= 17.791;
}

export type LighthouseSubShotId =
  | '01A_ESTABLISH_NIGHT'
  | '01B_SPIRAL_CLIMB'
  | '01C_LENS_AND_GEARS'
  | '02A_HARBOR_MOCKERY'
  | '02B_TOWER_STOIC'
  | '03A_STORM_SURGE'
  | '03B_TRAPPED_BOATS'
  | '04A_LIGHTNING_STRIKE'
  | '04B_GEN_AND_BLACKOUT'
  | '04C_SHORE_PANIC'
  | '05A_CABINET_REVEAL'
  | '05B_BURNER_AND_CRANK_STILL'
  | '05C_IGNITION_AND_CRANK'
  | '06A_BEAM_IGNITION'
  | '06B_BEAM_WIDE_SWEEP'
  | '06C_BOAT_SPOTTING_BEAM'
  | '07_ROCKS_CHANNEL_RESCUE'
  | '08A_SUNRISE_HARBOR'
  | '08B_SUNRISE_KEEPER_PROMISE';

export interface LighthouseSubShotSpec {
  id: LighthouseSubShotId;
  sceneId: SceneId;
  startSec: number;
  endSec: number;
  narrativePurpose: string;
  hdri: 'moonless_golf' | 'abandoned_slipway' | 'belfast_sunset';
  isInterior: boolean;
  startPos: [number, number, number];
  endPos: [number, number, number];
  startTarget: [number, number, number];
  endTarget: [number, number, number];
  fovStart: number;
  fovEnd: number;
  focusRange: number;
  bokehScale: number;
  shakeAmp?: number;
  rollDeg?: number;
}

/**
 * 19 sub-shots spanning all 8 Beats (0.00s -> 81.084s), aligned to exact sentence boundaries
 * with varied framing, zero consecutive duplicate framing, and verified collider clearance.
 */
export const LIGHTHOUSE_SUBSHOTS: readonly LighthouseSubShotSpec[] = [
  // BEAT 1 (0.0 - 12.6s)
  {
    id: '01A_ESTABLISH_NIGHT',
    sceneId: '01',
    startSec: 0.0,
    endSec: 3.15,
    narrativePurpose: 'Calm moonless harbor establish: glowing tower over sleeping cottages.',
    hdri: 'moonless_golf',
    isInterior: false,
    startPos: [-7.4, 3.6, 5.2],
    endPos: [-5.2, 4.1, 2.2],
    startTarget: [-1.2, 5.2, -13.2],
    endTarget: [-0.4, 6.4, -14.0],
    fovStart: 50,
    fovEnd: 46,
    focusRange: 18,
    bokehScale: 0.6,
  },
  {
    id: '01B_SPIRAL_CLIMB',
    sceneId: '01',
    startSec: 3.15,
    endSec: 8.2,
    narrativePurpose: 'Interior spiral masonry climb: keeper ascends with brass hand lantern.',
    hdri: 'moonless_golf',
    isInterior: true,
    startPos: [0.35, 1.5, 4.35],
    endPos: [0.05, 5.2, 3.95],
    startTarget: [0.0, 1.25, 0.0],
    endTarget: [0.0, 5.1, 0.0],
    fovStart: 44,
    fovEnd: 42,
    focusRange: 4.5,
    bokehScale: 1.2,
  },
  {
    id: '01C_LENS_AND_GEARS',
    sceneId: '01',
    startSec: 8.2,
    endSec: 12.6,
    narrativePurpose: 'Watch-room polish & gear winding: giant Fresnel glass lens, brass gears & keeper framed together.',
    hdri: 'moonless_golf',
    isInterior: true,
    startPos: [-2.05, 1.9, 4.95],
    endPos: [1.65, 1.78, 4.75],
    startTarget: [-0.1, 1.28, -0.65],
    endTarget: [0.35, 1.18, -0.65],
    fovStart: 46,
    fovEnd: 44,
    focusRange: 5.0,
    bokehScale: 1.2,
  },

  // BEAT 2 (12.6 - 21.4s)
  {
    id: '02A_HARBOR_MOCKERY',
    sceneId: '02',
    startSec: 12.6,
    endSec: 18.25,
    narrativePurpose: 'Daylight pier mockery beside diesel trawler; quote lip-sync at 14.53-17.79s.',
    hdri: 'abandoned_slipway',
    isInterior: false,
    startPos: [-3.1, 2.05, 4.7],
    endPos: [-1.4, 2.0, 4.15],
    startTarget: [-0.2, 1.6, -0.6],
    endTarget: [0.55, 1.65, -0.75],
    fovStart: 46,
    fovEnd: 43,
    focusRange: 6.5,
    bokehScale: 1.0,
  },
  {
    id: '02B_TOWER_STOIC',
    sceneId: '02',
    startSec: 18.25,
    endSec: 21.4,
    narrativePurpose: 'Stoic keeper alone on lighthouse gallery as sky cools toward storm.',
    hdri: 'abandoned_slipway',
    isInterior: false,
    startPos: [-2.6, 9.8, -8.5],
    endPos: [-1.5, 11.4, -9.6],
    startTarget: [0.4, 11.7, -14.0],
    endTarget: [0.5, 12.2, -14.0],
    fovStart: 42,
    fovEnd: 38,
    focusRange: 6.0,
    bokehScale: 1.1,
  },

  // BEAT 3 (21.4 - 31.3s)
  {
    id: '03A_STORM_SURGE',
    sceneId: '03',
    startSec: 21.4,
    endSec: 27.9,
    narrativePurpose: 'Brutal storm engulfs coast; waves slam breakwater under dark clouds.',
    hdri: 'moonless_golf',
    isInterior: false,
    startPos: [-8.2, 2.9, 3.8],
    endPos: [-3.8, 2.3, 1.8],
    startTarget: [-2.5, 1.8, -9.0],
    endTarget: [-0.6, 3.4, -12.8],
    fovStart: 54,
    fovEnd: 50,
    focusRange: 14,
    bokehScale: 0.4,
    shakeAmp: 0.04,
  },
  {
    id: '03B_TRAPPED_BOATS',
    sceneId: '03',
    startSec: 27.9,
    endSec: 31.3,
    narrativePurpose: 'Three fishing boats trapped in open storm swells outside the harbor channel.',
    hdri: 'moonless_golf',
    isInterior: false,
    startPos: [9.6, 2.45, 3.4],
    endPos: [7.6, 2.75, 2.7],
    startTarget: [5.4, 0.95, -2.4],
    endTarget: [3.8, 1.65, -5.2],
    fovStart: 50,
    fovEnd: 46,
    focusRange: 9.5,
    bokehScale: 0.8,
    shakeAmp: 0.06,
    rollDeg: 2.0,
  },

  // BEAT 4 (31.3 - 41.7s)
  {
    id: '04A_LIGHTNING_STRIKE',
    sceneId: '04',
    startSec: 31.3,
    endSec: 33.95,
    narrativePurpose: 'Lightning strikes the lighthouse arrestor rod cleanly in rain.',
    hdri: 'moonless_golf',
    isInterior: false,
    startPos: [-5.4, 6.4, -1.6],
    endPos: [-4.5, 7.0, -2.4],
    startTarget: [-0.3, 12.1, -14.1],
    endTarget: [-0.3, 12.4, -14.1],
    fovStart: 52,
    fovEnd: 54,
    focusRange: 16,
    bokehScale: 0.4,
    shakeAmp: 0.1,
  },
  {
    id: '04B_GEN_AND_BLACKOUT',
    sceneId: '04',
    startSec: 33.95,
    endSec: 37.85,
    narrativePurpose: 'Generator breaker snaps & flywheel dies, plunging harbor village into blackout.',
    hdri: 'moonless_golf',
    isInterior: false,
    startPos: [2.8, 1.55, 3.1],
    endPos: [-1.4, 2.55, 2.2],
    startTarget: [0.7, 0.85, -0.2],
    endTarget: [-3.8, 1.6, -6.5],
    fovStart: 40,
    fovEnd: 50,
    focusRange: 6.5,
    bokehScale: 1.0,
    shakeAmp: 0.03,
  },
  {
    id: '04C_SHORE_PANIC',
    sceneId: '04',
    startSec: 37.85,
    endSec: 41.7,
    narrativePurpose: 'Townspeople rush onto pitch-dark shore with zero beacon to guide boats.',
    hdri: 'moonless_golf',
    isInterior: false,
    startPos: [-1.4, 1.9, 4.4],
    endPos: [-3.1, 2.35, 3.6],
    startTarget: [-2.0, 1.7, -2.8],
    endTarget: [-0.4, 4.8, -13.5],
    fovStart: 48,
    fovEnd: 46,
    focusRange: 7.5,
    bokehScale: 0.9,
    shakeAmp: 0.03,
  },

  // BEAT 5 (41.7 - 55.0s)
  {
    id: '05A_CABINET_REVEAL',
    sceneId: '05',
    startSec: 41.7,
    endSec: 45.2,
    narrativePurpose: 'Keeper swings open dusty emergency cabinet revealing backup oil lamp & burner.',
    hdri: 'moonless_golf',
    isInterior: true,
    startPos: [-1.95, 1.58, 3.95],
    endPos: [-0.85, 1.48, 3.3],
    startTarget: [-0.85, 1.15, -0.45],
    endTarget: [-0.85, 1.12, -0.45],
    fovStart: 45,
    fovEnd: 42,
    focusRange: 4.5,
    bokehScale: 1.4,
  },
  {
    id: '05B_BURNER_AND_CRANK_STILL',
    sceneId: '05',
    startSec: 45.2,
    endSec: 50.9,
    narrativePurpose: 'Inspect old pressurized oil burner & hand-wound brass gears mocked as useless.',
    hdri: 'moonless_golf',
    isInterior: true,
    startPos: [-0.75, 1.35, 2.85],
    endPos: [2.05, 1.45, 2.95],
    startTarget: [-0.05, 0.72, 0.4],
    endTarget: [1.05, 0.95, -0.35],
    fovStart: 38,
    fovEnd: 40,
    focusRange: 3.4,
    bokehScale: 1.7,
  },
  {
    id: '05C_IGNITION_AND_CRANK',
    sceneId: '05',
    startSec: 50.9,
    endSec: 55.0,
    narrativePurpose: 'Trembling match lights burner flame; keeper forces crank & clockwork gears to spin.',
    hdri: 'moonless_golf',
    isInterior: true,
    startPos: [-0.9, 1.25, 3.15],
    endPos: [2.05, 1.45, 3.45],
    startTarget: [-0.05, 0.9, 0.15],
    endTarget: [0.6, 1.05, -0.45],
    fovStart: 42,
    fovEnd: 44,
    focusRange: 3.6,
    bokehScale: 1.5,
    shakeAmp: 0.025,
  },

  // BEAT 6 (55.0 - 62.2s) — THE BIG PAYOFF
  {
    id: '06A_BEAM_IGNITION',
    sceneId: '06',
    startSec: 55.0,
    endSec: 56.85,
    narrativePurpose: 'Lantern room bursts ablaze with golden fire inside spinning Fresnel lens.',
    hdri: 'moonless_golf',
    isInterior: false,
    startPos: [-2.2, 11.9, -9.2],
    endPos: [-3.4, 12.2, -7.8],
    startTarget: [-0.2, 12.75, -14.0],
    endTarget: [-0.2, 12.6, -14.0],
    fovStart: 36,
    fovEnd: 44,
    focusRange: 6.5,
    bokehScale: 1.2,
  },
  {
    id: '06B_BEAM_WIDE_SWEEP',
    sceneId: '06',
    startSec: 56.85,
    endSec: 60.65,
    narrativePurpose: 'Enormous volumetric golden beam sweeps across storm rain, ocean & awestruck quay.',
    hdri: 'moonless_golf',
    isInterior: false,
    startPos: [-6.4, 3.8, 5.4],
    endPos: [4.8, 4.8, 4.8],
    startTarget: [-0.4, 8.6, -12.5],
    endTarget: [-0.2, 7.6, -11.5],
    fovStart: 56,
    fovEnd: 54,
    focusRange: 18,
    bokehScale: 0.5,
  },
  {
    id: '06C_BOAT_SPOTTING_BEAM',
    sceneId: '06',
    startSec: 60.65,
    endSec: 62.2,
    narrativePurpose: 'Fishermen on lead trawler deck spot the golden lighthouse beam through the rain.',
    hdri: 'moonless_golf',
    isInterior: false,
    startPos: [8.6, 2.35, -0.6],
    endPos: [7.6, 2.55, -0.8],
    startTarget: [5.4, 1.5, -3.2],
    endTarget: [3.8, 3.6, -7.4],
    fovStart: 50,
    fovEnd: 52,
    focusRange: 7.5,
    bokehScale: 1.0,
    shakeAmp: 0.035,
  },

  // BEAT 7 (62.2 - 67.3s)
  {
    id: '07_ROCKS_CHANNEL_RESCUE',
    sceneId: '07',
    startSec: 62.2,
    endSec: 67.3,
    narrativePurpose: 'Elevated channel guide: 3 boats weave past jagged DangerRock_1..6 into harbor.',
    hdri: 'moonless_golf',
    isInterior: false,
    startPos: [9.6, 5.2, 2.4],
    endPos: [1.6, 4.6, 5.2],
    startTarget: [4.2, 1.0, -5.8],
    endTarget: [2.8, 1.2, -4.0],
    fovStart: 54,
    fovEnd: 50,
    focusRange: 14,
    bokehScale: 0.6,
  },

  // BEAT 8 (67.3 - 81.084s)
  {
    id: '08A_SUNRISE_HARBOR',
    sceneId: '08',
    startSec: 67.3,
    endSec: 75.05,
    narrativePurpose: 'Warm sunrise harbor silence: boats safely moored & humbled villagers watching.',
    hdri: 'belfast_sunset',
    isInterior: false,
    startPos: [-4.8, 2.4, 5.4],
    endPos: [1.2, 2.55, 5.2],
    startTarget: [-0.2, 1.5, -1.6],
    endTarget: [0.8, 1.6, -2.5],
    fovStart: 48,
    fovEnd: 46,
    focusRange: 9.0,
    bokehScale: 0.8,
  },
  {
    id: '08B_SUNRISE_KEEPER_PROMISE',
    sceneId: '08',
    startSec: 75.05,
    endSec: LIGHTHOUSE_DURATION_SEC,
    narrativePurpose: 'Serene upward crane: keeper watches from tower gallery as promise glows on.',
    hdri: 'belfast_sunset',
    isInterior: false,
    startPos: [4.2, 4.8, 2.2],
    endPos: [-3.2, 9.6, -5.6],
    startTarget: [-0.2, 8.8, -14.0],
    endTarget: [-0.2, 11.8, -14.0],
    fovStart: 46,
    fovEnd: 42,
    focusRange: 16,
    bokehScale: 0.6,
  },
];

export function evaluateLighthouseSubShot(timeSec: number): {
  spec: LighthouseSubShotSpec;
  subProgress: number;
} {
  for (let i = 0; i < LIGHTHOUSE_SUBSHOTS.length; i++) {
    const s = LIGHTHOUSE_SUBSHOTS[i];
    if (timeSec < s.endSec || i === LIGHTHOUSE_SUBSHOTS.length - 1) {
      const span = Math.max(0.001, s.endSec - s.startSec);
      const u = THREE.MathUtils.clamp((timeSec - s.startSec) / span, 0, 1);
      // Smoothstep easing for natural damped cinema crane/dolly curves
      const eased = u * u * (3 - 2 * u);
      return { spec: s, subProgress: eased };
    }
  }
  const last = LIGHTHOUSE_SUBSHOTS[LIGHTHOUSE_SUBSHOTS.length - 1];
  return { spec: last, subProgress: 1 };
}

export interface LighthouseCameraCollider {
  id: string;
  envId: string;
  kind: 'cylinder' | 'box';
  center: [number, number, number];
  radius?: number;
  halfHeight?: number;
  halfExtents?: [number, number, number];
}

export function evaluateLighthouseCamera(
  ev: TimelineEvaluation,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
): CameraEvaluation {
  const { spec, subProgress } = evaluateLighthouseSubShot(ev.timeSec);
  outPos.set(
    THREE.MathUtils.lerp(spec.startPos[0], spec.endPos[0], subProgress),
    THREE.MathUtils.lerp(spec.startPos[1], spec.endPos[1], subProgress),
    THREE.MathUtils.lerp(spec.startPos[2], spec.endPos[2], subProgress),
  );
  outTarget.set(
    THREE.MathUtils.lerp(spec.startTarget[0], spec.endTarget[0], subProgress),
    THREE.MathUtils.lerp(spec.startTarget[1], spec.endTarget[1], subProgress),
    THREE.MathUtils.lerp(spec.startTarget[2], spec.endTarget[2], subProgress),
  );

  if (spec.shakeAmp && spec.shakeAmp > 0) {
    const t = ev.timeSec;
    outPos.x += Math.sin(t * 17.3) * spec.shakeAmp;
    outPos.y += Math.cos(t * 21.7) * spec.shakeAmp * 0.7;
  }

  return {
    sceneId: spec.sceneId,
    fovDeg: THREE.MathUtils.lerp(spec.fovStart, spec.fovEnd, subProgress),
    focusDistance: outPos.distanceTo(outTarget),
    focusRange: spec.focusRange,
    bokehScale: spec.bokehScale,
    narrativePurpose: spec.narrativePurpose,
    mode: 'eased_keyframes',
  };
}

export const LIGHTHOUSE_CAMERA_COLLIDERS: LighthouseCameraCollider[] = [
  // Coastal headland & lighthouse plinth (world center roughly [-0.43, 0..3.9, -14.39])
  { id: 'LH-CLIFF-CORE', envId: 'ENV-01', kind: 'cylinder', center: [-0.43, 2.0, -14.4], radius: 4.5, halfHeight: 2.1 },
  // Lighthouse shaft cylinder
  { id: 'LH-TOWER-SHAFT', envId: 'BLDG-01', kind: 'cylinder', center: [-0.43, 8.8, -14.4], radius: 1.55, halfHeight: 5.5 },
  // Breakwater wall
  { id: 'LH-BREAKWATER', envId: 'ENV-02', kind: 'box', center: [-3.9, 0.7, -6.15], halfExtents: [4.2, 0.9, 0.7] },
];

export function auditLighthouseCameraClipping(minClearance = 0.2): CameraClippingAuditReport {
  const pos = new THREE.Vector3();
  const target = new THREE.Vector3();
  let minDist = Infinity;
  let worstFrame = 0;
  let worstSceneId: SceneId = '01';
  const collisions: CameraCollisionIncident[] = [];

  for (let f = 0; f < LIGHTHOUSE_TOTAL_FRAMES; f++) {
    const timeSec = f / LIGHTHOUSE_FPS;
    const { spec } = evaluateLighthouseSubShot(timeSec);
    evaluateLighthouseCamera(
      { timeSec, frame: f, scene: { id: spec.sceneId } } as TimelineEvaluation,
      pos,
      target,
    );
    for (const c of LIGHTHOUSE_CAMERA_COLLIDERS) {
      let d = Infinity;
      if (c.kind === 'cylinder') {
        const dx = pos.x - c.center[0];
        const dz = pos.z - c.center[2];
        const radial = Math.sqrt(dx * dx + dz * dz) - (c.radius ?? 1);
        const vertical = Math.abs(pos.y - c.center[1]) - (c.halfHeight ?? 1);
        d = Math.max(radial, vertical);
      } else if (c.kind === 'box' && c.halfExtents) {
        const dx = Math.abs(pos.x - c.center[0]) - c.halfExtents[0];
        const dy = Math.abs(pos.y - c.center[1]) - c.halfExtents[1];
        const dz = Math.abs(pos.z - c.center[2]) - c.halfExtents[2];
        d = Math.max(dx, dy, dz);
      }
      if (d < minDist) {
        minDist = d;
        worstFrame = f;
        worstSceneId = spec.sceneId;
      }
      if (d < minClearance) {
        collisions.push({
          frame: f,
          sceneId: spec.sceneId,
          colliderId: c.id,
          clearanceMeters: Number(d.toFixed(3)),
        });
      }
    }
  }
  return {
    ok: collisions.length === 0,
    totalFramesChecked: LIGHTHOUSE_TOTAL_FRAMES,
    minClearanceMeters: Number((Number.isFinite(minDist) ? minDist : 0).toFixed(3)),
    worstFrame,
    worstSceneId,
    collisions,
  };
}

/**
 * Postprocessing presets specifically tuned for Lighthouse Keeper beats:
 * - Beats 1-3: clean AO + night/storm/day contrast
 * - Beat 4: selective bloom for lightning strike & generator failure spark
 * - Beat 5: crisp interior shadow AO + warm oil burner flame bloom
 * - Beats 6-7: high selective golden bloom on volumetric beam & Fresnel beacon
 * - Beat 8: warm golden sunrise atmosphere
 */
export const LIGHTHOUSE_POST_PRESETS: Record<SceneId, ShotPostConfig> = {
  '01': {
    sceneId: '01',
    justification: 'Moonless coastal night + warm brass lantern AO and subtle beacon bloom.',
    bloomEnabled: true,
    bloomIntensity: 0.72,
    bloomThreshold: 0.72,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: true,
    aoIntensity: 0.65,
    vignetteDarkness: 0.36,
    brightness: -0.01,
    contrast: 0.06,
    saturation: 0.04,
    smaaEnabled: true,
  },
  '02': {
    sceneId: '02',
    justification: 'Bright overcast coastal day along harbor pier with grounded contact AO.',
    bloomEnabled: false,
    bloomIntensity: 0,
    bloomThreshold: 0.9,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: true,
    aoIntensity: 0.72,
    vignetteDarkness: 0.28,
    brightness: 0.01,
    contrast: 0.05,
    saturation: -0.02,
    smaaEnabled: true,
  },
  '03': {
    sceneId: '03',
    justification: 'Cool slate storm contrast keeping ocean wave crests and wheelhouse lamps readable.',
    bloomEnabled: true,
    bloomIntensity: 0.55,
    bloomThreshold: 0.78,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: false,
    aoIntensity: 0,
    vignetteDarkness: 0.4,
    brightness: -0.02,
    contrast: 0.09,
    saturation: -0.08,
    smaaEnabled: true,
  },
  '04': {
    sceneId: '04',
    justification: 'Lightning strike selective bloom followed by stark town blackout contrast.',
    bloomEnabled: true,
    bloomIntensity: 1.15,
    bloomThreshold: 0.68,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: false,
    aoIntensity: 0,
    vignetteDarkness: 0.44,
    brightness: -0.025,
    contrast: 0.1,
    saturation: -0.14,
    smaaEnabled: true,
  },
  '05': {
    sceneId: '05',
    justification: 'Interior watch-room AO + shallow DoF on trembling oil burner flame bloom.',
    bloomEnabled: true,
    bloomIntensity: 0.95,
    bloomThreshold: 0.64,
    dofEnabled: true,
    dofBokehScale: 1.4,
    aoEnabled: true,
    aoIntensity: 0.78,
    vignetteDarkness: 0.42,
    brightness: -0.01,
    contrast: 0.09,
    saturation: 0.06,
    smaaEnabled: true,
  },
  '06': {
    sceneId: '06',
    justification: 'HERO PAYOFF: High selective golden bloom on volumetric beam & Fresnel lantern core.',
    bloomEnabled: true,
    bloomIntensity: 1.45,
    bloomThreshold: 0.55,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: false,
    aoIntensity: 0,
    vignetteDarkness: 0.36,
    brightness: 0.01,
    contrast: 0.11,
    saturation: 0.12,
    smaaEnabled: true,
  },
  '07': {
    sceneId: '07',
    justification: 'Channel rescue maintains sweeping golden beam bloom & high rock silhouette contrast.',
    bloomEnabled: true,
    bloomIntensity: 1.15,
    bloomThreshold: 0.62,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: false,
    aoIntensity: 0,
    vignetteDarkness: 0.34,
    brightness: 0.005,
    contrast: 0.09,
    saturation: 0.08,
    smaaEnabled: true,
  },
  '08': {
    sceneId: '08',
    justification: 'Golden sunrise harbor warmth with soft AO grounding moored trawlers and dock.',
    bloomEnabled: true,
    bloomIntensity: 0.58,
    bloomThreshold: 0.76,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: true,
    aoIntensity: 0.62,
    vignetteDarkness: 0.28,
    brightness: 0.02,
    contrast: 0.05,
    saturation: 0.09,
    smaaEnabled: true,
  },
  // Satisfy Record<SceneId, ShotPostConfig> for shared SceneId union ('09'..'11' unused here)
  '09': {
    sceneId: '09',
    justification: 'Unused slot fallback.',
    bloomEnabled: false,
    bloomIntensity: 0,
    bloomThreshold: 0.9,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: true,
    aoIntensity: 0.6,
    vignetteDarkness: 0.3,
    brightness: 0,
    contrast: 0.05,
    saturation: 0,
    smaaEnabled: true,
  },
  '10': {
    sceneId: '10',
    justification: 'Unused slot fallback.',
    bloomEnabled: false,
    bloomIntensity: 0,
    bloomThreshold: 0.9,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: true,
    aoIntensity: 0.6,
    vignetteDarkness: 0.3,
    brightness: 0,
    contrast: 0.05,
    saturation: 0,
    smaaEnabled: true,
  },
  '11': {
    sceneId: '11',
    justification: 'Unused slot fallback.',
    bloomEnabled: false,
    bloomIntensity: 0,
    bloomThreshold: 0.9,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: true,
    aoIntensity: 0.6,
    vignetteDarkness: 0.3,
    brightness: 0,
    contrast: 0.05,
    saturation: 0,
    smaaEnabled: true,
  },
};

function secToLhFrame(sec: number): number {
  return Math.max(0, Math.round(sec * LIGHTHOUSE_FPS));
}

function makeLhCue(partial: Omit<AudioCue, 'startFrame' | 'endFrame'>): AudioCue {
  return {
    ...partial,
    startFrame: secToLhFrame(partial.startSec),
    endFrame: secToLhFrame(partial.endSec),
  };
}

/**
 * Canonical audio cues for LIGHTHOUSE-KEEPER-NOBODY-RESPECTED.
 * Combines immutable original narration (`narration/voiceover.wav`), all 6
 * prepared SFX assets in `assets/audio/`, and deterministic procedural foley/score.
 */
export const LIGHTHOUSE_AUDIO_CUES: AudioCue[] = [
  makeLhCue({
    id: 'NAR-LH-01',
    trackType: 'NARRATION',
    label: 'Original Approved Voiceover (81.08s)',
    sceneIds: ['01', '02', '03', '04', '05', '06', '07', '08'],
    startSec: 0.0,
    endSec: LIGHTHOUSE_DURATION_SEC,
    sourceKind: 'FILE',
    assetPath: 'narration/voiceover.wav',
    gain: 1.0,
    fadeInSec: 0.01,
    fadeOutSec: 0.1,
    pan: 0,
    duckUnderNarration: 0,
    notes: 'Immutable Session 1 narration master (81.084082s).',
  }),
  // Prepared FILE SFX assets (license-cleared in Session 1)
  makeLhCue({
    id: 'AMB-LH-WAVES',
    trackType: 'AMBIENCE',
    label: 'Coastal Ocean Waves (CC BY 3.0 Luftrum)',
    sceneIds: ['01', '02', '03', '04', '06', '07', '08'],
    startSec: 0.0,
    endSec: LIGHTHOUSE_DURATION_SEC,
    sourceKind: 'FILE',
    assetPath: 'assets/audio/sfx_ocean_waves_crushing_ccby3.ogg',
    gain: 0.16,
    fadeInSec: 0.4,
    fadeOutSec: 1.5,
    pan: 0.0,
    duckUnderNarration: 0.48,
    notes: 'Continuous coastal surf, boosted during Beat 3 breakwater crash.',
  }),
  makeLhCue({
    id: 'AMB-LH-WIND',
    trackType: 'AMBIENCE',
    label: 'Killiney Storm Wind (CC0)',
    sceneIds: ['03', '04', '05', '06', '07'],
    startSec: 21.3,
    endSec: 67.3,
    sourceKind: 'FILE',
    assetPath: 'assets/audio/sfx_storm_wind_killiney_cc0.ogg',
    gain: 0.22,
    fadeInSec: 0.9,
    fadeOutSec: 1.2,
    pan: -0.1,
    duckUnderNarration: 0.52,
    notes: 'Howling Atlantic gale throughout storm and rescue beats.',
  }),
  makeLhCue({
    id: 'AMB-LH-RAIN',
    trackType: 'AMBIENCE',
    label: 'Heavy Coastal Rain (Public Domain)',
    sceneIds: ['03', '04', '06'],
    startSec: 22.0,
    endSec: 62.5,
    sourceKind: 'FILE',
    assetPath: 'assets/audio/sfx_rain_thunder_veranda_pd.ogg',
    gain: 0.17,
    fadeInSec: 0.8,
    fadeOutSec: 1.0,
    pan: 0.12,
    duckUnderNarration: 0.52,
    notes: 'Heavy storm downpour under trapped boats & beam reveal.',
  }),
  makeLhCue({
    id: 'SFX-LH-THUNDER',
    trackType: 'SFX',
    label: 'Lightning Strike Thunderclap (CC BY 4.0 Richard Humphries)',
    sceneIds: ['04'],
    startSec: 31.6,
    endSec: 36.2,
    sourceKind: 'FILE',
    assetPath: 'assets/audio/sfx_thunderclap_ccby4.wav',
    gain: 0.42,
    fadeInSec: 0.02,
    fadeOutSec: 1.4,
    pan: 0.0,
    duckUnderNarration: 0.35,
    notes: 'Synced directly to LightningFlashPivot strike at 31.66s.',
  }),
  makeLhCue({
    id: 'SFX-LH-FOGHORN',
    trackType: 'SFX',
    label: 'Lighthouse Foghorn Signal (CC0)',
    sceneIds: ['06', '08'],
    startSec: 55.3,
    endSec: 60.2,
    sourceKind: 'FILE',
    assetPath: 'assets/audio/sfx_lighthouse_foghorn_cc0.ogg',
    gain: 0.24,
    fadeInSec: 0.25,
    fadeOutSec: 1.1,
    pan: -0.15,
    duckUnderNarration: 0.45,
    notes: 'Deep majestic foghorn blast heralding the golden beam payoff.',
  }),
  makeLhCue({
    id: 'SFX-LH-HARBOR-SIGNAL',
    trackType: 'SFX',
    label: 'Distant Harbor Fog Bell/Signal (CC0)',
    sceneIds: ['02', '07', '08'],
    startSec: 62.4,
    endSec: 71.0,
    sourceKind: 'FILE',
    assetPath: 'assets/audio/sfx_harbor_fog_signal_cc0.ogg',
    gain: 0.15,
    fadeInSec: 0.5,
    fadeOutSec: 1.2,
    pan: 0.2,
    duckUnderNarration: 0.5,
    notes: 'Harbor channel guidance tone during Beat 7 boat entry into sunrise.',
  }),

  // Procedural Score + Maritime Mechanical Foley
  makeLhCue({
    id: 'MUS-LH-NIGHT',
    trackType: 'MUSIC',
    label: 'Quiet Keeper Watch Pad (C minor)',
    sceneIds: ['01', '02'],
    startSec: 0.0,
    endSec: 21.4,
    sourceKind: 'PROCEDURAL',
    generator: 'elegy_c_minor_pad',
    gain: 0.09,
    fadeInSec: 0.6,
    fadeOutSec: 0.9,
    pan: 0,
    duckUnderNarration: 0.56,
    notes: 'Understated reflective motif during Beat 1-2.',
  }),
  makeLhCue({
    id: 'MUS-LH-STORM',
    trackType: 'MUSIC',
    label: 'Storm & Blackout Tension Drone (D minor)',
    sceneIds: ['03', '04', '05'],
    startSec: 21.4,
    endSec: 55.2,
    sourceKind: 'PROCEDURAL',
    generator: 'pad_d_minor',
    gain: 0.12,
    fadeInSec: 0.9,
    fadeOutSec: 0.7,
    pan: 0,
    duckUnderNarration: 0.58,
    notes: 'Low harmonic suspense building through storm, blackout, and cabinet effort.',
  }),
  makeLhCue({
    id: 'MUS-LH-BEAM-DAWN',
    trackType: 'MUSIC',
    label: 'Heroic Beacon & Sunrise Resolution (F major)',
    sceneIds: ['06', '07', '08'],
    startSec: 55.1,
    endSec: LIGHTHOUSE_DURATION_SEC,
    sourceKind: 'PROCEDURAL',
    generator: 'pad_f_major',
    gain: 0.14,
    fadeInSec: 0.7,
    fadeOutSec: 1.8,
    pan: 0,
    duckUnderNarration: 0.55,
    notes: 'Warm hopeful harmonic swell from Beat 6 golden beam through sunrise.',
  }),
  makeLhCue({
    id: 'FOL-LH-GEARS',
    trackType: 'FOLEY',
    label: 'Clockwork Mechanism Winding (Beat 1)',
    sceneIds: ['01'],
    startSec: 8.5,
    endSec: 12.4,
    sourceKind: 'PROCEDURAL',
    generator: 'lighthouse_crank_ratchet',
    gain: 0.14,
    fadeInSec: 0.25,
    fadeOutSec: 0.4,
    pan: 0.15,
    duckUnderNarration: 0.5,
    notes: 'Mechanical pawl clicks as keeper winds ancient gears nightly.',
  }),
  makeLhCue({
    id: 'FOL-LH-GEN-DIE',
    trackType: 'FOLEY',
    label: 'Diesel Generator Powerdown & Breaker Snap',
    sceneIds: ['04'],
    startSec: 34.0,
    endSec: 35.6,
    sourceKind: 'PROCEDURAL',
    generator: 'lighthouse_generator_fail',
    gain: 0.25,
    fadeInSec: 0.04,
    fadeOutSec: 0.45,
    pan: 0.1,
    duckUnderNarration: 0.42,
    notes: 'Breaker clunk + spinning-down generator whine at 34.18s.',
  }),
  makeLhCue({
    id: 'FOL-LH-CABINET',
    trackType: 'FOLEY',
    label: 'Emergency Cabinet Wooden Hinge Creak',
    sceneIds: ['05'],
    startSec: 42.0,
    endSec: 44.0,
    sourceKind: 'PROCEDURAL',
    generator: 'lighthouse_cabinet_creak',
    gain: 0.16,
    fadeInSec: 0.1,
    fadeOutSec: 0.4,
    pan: -0.2,
    duckUnderNarration: 0.45,
    notes: 'Dusty timber cabinet door swing on Beat 5.',
  }),
  makeLhCue({
    id: 'FOL-LH-IGNITE',
    trackType: 'FOLEY',
    label: 'Oil Vapor Burner Match Strike & Ignition',
    sceneIds: ['05'],
    startSec: 51.1,
    endSec: 53.3,
    sourceKind: 'PROCEDURAL',
    generator: 'lighthouse_burner_ignite',
    gain: 0.2,
    fadeInSec: 0.04,
    fadeOutSec: 0.5,
    pan: 0.0,
    duckUnderNarration: 0.42,
    notes: 'Brass valve hiss + warm kerosene mantle ignition roar.',
  }),
  makeLhCue({
    id: 'FOL-LH-CRANK-EFFORT',
    trackType: 'FOLEY',
    label: 'Heavy Hand-Wound Gear Train Ratchet',
    sceneIds: ['05', '06'],
    startSec: 53.0,
    endSec: 56.4,
    sourceKind: 'PROCEDURAL',
    generator: 'lighthouse_crank_ratchet',
    gain: 0.21,
    fadeInSec: 0.15,
    fadeOutSec: 0.55,
    pan: 0.18,
    duckUnderNarration: 0.42,
    notes: 'Straining iron clockwork acceleration into Beat 6 beam ignition.',
  }),
  makeLhCue({
    id: 'FOL-LH-BOAT-DIESEL',
    trackType: 'FOLEY',
    label: 'Fishing Trawler Diesel Engine Chug',
    sceneIds: ['03', '07'],
    startSec: 28.0,
    endSec: 31.2,
    sourceKind: 'PROCEDURAL',
    generator: 'lighthouse_diesel_chug',
    gain: 0.14,
    fadeInSec: 0.3,
    fadeOutSec: 0.45,
    pan: 0.1,
    duckUnderNarration: 0.5,
    notes: 'Low trawler diesel pulse fighting storm waves.',
  }),
];
