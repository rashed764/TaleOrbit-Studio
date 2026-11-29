import * as THREE from 'three';
import {
  TOTAL_FRAMES,
  clamp01,
  evaluateTimeline,
  lerp,
  smoothstep,
  type SceneId,
  type TimelineEvaluation,
} from './timeline';

export type CameraEasing =
  | 'linear'
  | 'smoothstep'
  | 'easeInOutCubic'
  | 'easeOutCubic'
  | 'sinusoidalArc';

export interface CameraKeyframe {
  t: number; // normalized [0..1] within scene
  position: [number, number, number];
  lookAt: [number, number, number];
  fovDeg: number;
  focusDistance: number;
  focusRange: number;
  bokehScale: number;
}

export interface SceneCameraTrack {
  sceneId: SceneId;
  mode: 'catmull_rom_spline' | 'eased_keyframes';
  easing: CameraEasing;
  narrativePurpose: string;
  keyframes: CameraKeyframe[];
}

export function applyEasing(t: number, easing: CameraEasing): number {
  const x = clamp01(t);
  switch (easing) {
    case 'linear':
      return x;
    case 'smoothstep':
      return smoothstep(0, 1, x);
    case 'easeInOutCubic':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'easeOutCubic':
      return 1 - Math.pow(1 - x, 3);
    case 'sinusoidalArc':
      return 0.5 - 0.5 * Math.cos(Math.PI * x);
  }
}

export const CAMERA_TRACKS: Record<SceneId, SceneCameraTrack> = {
  '01': {
    sceneId: '01',
    mode: 'eased_keyframes',
    easing: 'easeInOutCubic',
    narrativePurpose:
      'Establish warm June planting with farmer CHAR-01, then tilt gently skyward as anomalous June snow arrives.',
    keyframes: [
      {
        t: 0,
        position: [-0.9, 2.35, 8.4],
        lookAt: [-0.1, 0.95, -1.4],
        fovDeg: 54,
        focusDistance: 8.6,
        focusRange: 6.5,
        bokehScale: 1.2,
      },
      {
        t: 0.55,
        position: [-0.55, 2.22, 7.75],
        lookAt: [-0.1, 1.15, -1.4],
        fovDeg: 53,
        focusDistance: 8.0,
        focusRange: 6.2,
        bokehScale: 1.35,
      },
      {
        t: 1,
        position: [-0.25, 2.05, 7.2],
        lookAt: [-0.1, 1.35, -1.4],
        fovDeg: 52,
        focusDistance: 7.5,
        focusRange: 6.0,
        bokehScale: 1.5,
      },
    ],
  },
  '02': {
    sceneId: '02',
    mode: 'eased_keyframes',
    easing: 'smoothstep',
    narrativePurpose:
      'Descend from high North Atlantic relief map into frosted rural cottage vignette to translate macro weather into lived cold.',
    keyframes: [
      {
        t: 0,
        position: [0, 11.6, 7.8],
        lookAt: [0, 0.4, 0.2],
        fovDeg: 54,
        focusDistance: 13.5,
        focusRange: 11.0,
        bokehScale: 0.8,
      },
      {
        t: 0.5,
        position: [0.15, 8.3, 8.6],
        lookAt: [0, 0.4, 0.2],
        fovDeg: 53,
        focusDistance: 11.5,
        focusRange: 9.5,
        bokehScale: 1.0,
      },
      {
        t: 1,
        position: [0.3, 5.4, 9.2],
        lookAt: [0, 0.4, 0.2],
        fovDeg: 51,
        focusDistance: 10.2,
        focusRange: 8.5,
        bokehScale: 1.2,
      },
    ],
  },
  '03': {
    sceneId: '03',
    mode: 'eased_keyframes',
    easing: 'linear',
    narrativePurpose:
      'Lateral tracking sweep across soggy crop rows past CHAR-01 and empty seed basket PROP-01 to sparse grain crate PROP-04.',
    keyframes: [
      {
        t: 0,
        position: [-2.1, 2.05, 7.4],
        lookAt: [-0.4, 1.0, -0.4],
        fovDeg: 54,
        focusDistance: 7.8,
        focusRange: 5.8,
        bokehScale: 1.4,
      },
      {
        t: 0.5,
        position: [-0.38, 2.12, 7.7],
        lookAt: [0.12, 1.0, -0.4],
        fovDeg: 53,
        focusDistance: 8.0,
        focusRange: 5.8,
        bokehScale: 1.5,
      },
      {
        t: 1,
        position: [1.35, 2.2, 8.0],
        lookAt: [0.65, 1.0, -0.4],
        fovDeg: 52,
        focusDistance: 8.2,
        focusRange: 6.0,
        bokehScale: 1.5,
      },
    ],
  },
  '04': {
    sceneId: '04',
    mode: 'catmull_rom_spline',
    easing: 'sinusoidalArc',
    narrativePurpose:
      'Sweep gracefully around the 3D Earth globe along the 10,000+ mile causal arc connecting New England to Sumbawa.',
    keyframes: [
      {
        t: 0,
        position: [0, 2.4, 11.4],
        lookAt: [0, 0, 0],
        fovDeg: 54,
        focusDistance: 11.6,
        focusRange: 12.0,
        bokehScale: 0.6,
      },
      {
        t: 0.5,
        position: [0.45, 1.0, 13.6],
        lookAt: [0, 0, 0],
        fovDeg: 52,
        focusDistance: 13.6,
        focusRange: 13.0,
        bokehScale: 0.6,
      },
      {
        t: 1,
        position: [0, -0.4, 11.4],
        lookAt: [0, 0, 0],
        fovDeg: 54,
        focusDistance: 11.4,
        focusRange: 12.0,
        bokehScale: 0.6,
      },
    ],
  },
  '05': {
    sceneId: '05',
    mode: 'catmull_rom_spline',
    easing: 'easeInOutCubic',
    narrativePurpose:
      'Heroic low-angle push-in and vertical tilt-up tracking Tambora caldera eruption column, tephra ejecta, and rising SO2 plume.',
    keyframes: [
      {
        t: 0,
        position: [1.35, 4.9, 22.8],
        lookAt: [0, 3.9, 0],
        fovDeg: 54,
        focusDistance: 22.8,
        focusRange: 18.0,
        bokehScale: 0.7,
      },
      {
        t: 0.48,
        position: [0.85, 5.95, 21.4],
        lookAt: [0, 5.2, 0],
        fovDeg: 52,
        focusDistance: 21.5,
        focusRange: 16.0,
        bokehScale: 0.85,
      },
      {
        t: 1,
        position: [0.3, 6.95, 20.4],
        lookAt: [0, 6.3, 0],
        fovDeg: 50,
        focusDistance: 20.5,
        focusRange: 16.0,
        bokehScale: 0.9,
      },
    ],
  },
  '06': {
    sceneId: '06',
    mode: 'eased_keyframes',
    easing: 'linear',
    narrativePurpose:
      'Vertical crane ascent following buoyant SO2 molecules upward past the tropopause into the stratosphere.',
    keyframes: [
      {
        t: 0,
        position: [0, 3.8, 11.4],
        lookAt: [0, 4.2, 0],
        fovDeg: 54,
        focusDistance: 11.4,
        focusRange: 9.0,
        bokehScale: 0.9,
      },
      {
        t: 1,
        position: [0, 9.6, 11.4],
        lookAt: [0, 9.8, 0],
        fovDeg: 53,
        focusDistance: 11.4,
        focusRange: 9.0,
        bokehScale: 0.9,
      },
    ],
  },
  '07': {
    sceneId: '07',
    mode: 'catmull_rom_spline',
    easing: 'linear',
    narrativePurpose:
      'Macro scientific orbit around crystalline sulfate aerosol droplets with shallow depth-of-field isolating the central cluster.',
    keyframes: [
      {
        t: 0,
        position: [0, 10.5, 7.4],
        lookAt: [0, 10.4, 0],
        fovDeg: 50,
        focusDistance: 7.4,
        focusRange: 3.1,
        bokehScale: 2.35,
      },
      {
        t: 0.5,
        position: [2.88, 10.5, 6.82],
        lookAt: [0, 10.4, 0],
        fovDeg: 48,
        focusDistance: 7.4,
        focusRange: 2.9,
        bokehScale: 2.55,
      },
      {
        t: 1,
        position: [5.31, 10.5, 5.15],
        lookAt: [0, 10.4, 0],
        fovDeg: 48,
        focusDistance: 7.4,
        focusRange: 3.0,
        bokehScale: 2.45,
      },
    ],
  },
  '08': {
    sceneId: '08',
    mode: 'eased_keyframes',
    easing: 'linear',
    narrativePurpose:
      'Steady schematic side-drift keeping Earth left-of-center so incoming & reflected solar rays read clearly on right.',
    keyframes: [
      {
        t: 0,
        position: [0.8, 1.5, 16.6],
        lookAt: [0.75, 0.1, 0],
        fovDeg: 54,
        focusDistance: 16.6,
        focusRange: 14.0,
        bokehScale: 0.5,
      },
      {
        t: 1,
        position: [1.4, 1.5, 18.0],
        lookAt: [0.75, 0.1, 0],
        fovDeg: 54,
        focusDistance: 18.0,
        focusRange: 15.0,
        bokehScale: 0.5,
      },
    ],
  },
  '09': {
    sceneId: '09',
    mode: 'eased_keyframes',
    easing: 'easeOutCubic',
    narrativePurpose:
      'Intimate dolly-in toward shivering CHAR-01 and wilted crops to deliver the emotional consequence on the exact same farm.',
    keyframes: [
      {
        t: 0,
        position: [0.8, 2.2, 8.2],
        lookAt: [-0.2, 1.05, -0.8],
        fovDeg: 54,
        focusDistance: 8.6,
        focusRange: 5.5,
        bokehScale: 1.5,
      },
      {
        t: 1,
        position: [0.15, 1.95, 6.9],
        lookAt: [-0.2, 1.05, -0.8],
        fovDeg: 50,
        focusDistance: 7.4,
        focusRange: 4.8,
        bokehScale: 1.8,
      },
    ],
  },
  '10': {
    sceneId: '10',
    mode: 'catmull_rom_spline',
    easing: 'easeInOutCubic',
    narrativePurpose:
      'Wide ascending aerial retreat revealing frosted New England valley and clearing upper-center space for the historical title card.',
    keyframes: [
      {
        t: 0,
        position: [0.6, 3.4, 9.2],
        lookAt: [0, 0.9, -3.5],
        fovDeg: 54,
        focusDistance: 13.0,
        focusRange: 12.0,
        bokehScale: 0.7,
      },
      {
        t: 0.5,
        position: [2.1, 6.7, 14.1],
        lookAt: [0, 0.9, -3.5],
        fovDeg: 55,
        focusDistance: 18.0,
        focusRange: 16.0,
        bokehScale: 0.6,
      },
      {
        t: 1,
        position: [3.6, 10.4, 18.6],
        lookAt: [0, 0.9, -3.5],
        fovDeg: 56,
        focusDistance: 24.0,
        focusRange: 20.0,
        bokehScale: 0.5,
      },
    ],
  },
  '11': {
    sceneId: '11',
    mode: 'catmull_rom_spline',
    easing: 'easeOutCubic',
    narrativePurpose:
      'Serene orbital pull-out showing living green continents connected across oceans by atmospheric cooling arcs.',
    keyframes: [
      {
        t: 0,
        position: [0, 1.1, 12.6],
        lookAt: [0, -0.1, 0],
        fovDeg: 54,
        focusDistance: 12.6,
        focusRange: 12.0,
        bokehScale: 0.5,
      },
      {
        t: 0.5,
        position: [0.25, 1.55, 14.0],
        lookAt: [0, -0.1, 0],
        fovDeg: 53,
        focusDistance: 14.1,
        focusRange: 13.5,
        bokehScale: 0.5,
      },
      {
        t: 1,
        position: [0, 2.0, 15.2],
        lookAt: [0, -0.1, 0],
        fovDeg: 52,
        focusDistance: 15.3,
        focusRange: 15.0,
        bokehScale: 0.5,
      },
    ],
  },
};

const splineCache = new Map<
  SceneId,
  { posSpline: THREE.CatmullRomCurve3; lookSpline: THREE.CatmullRomCurve3 }
>();

function getSceneSplines(track: SceneCameraTrack) {
  let cached = splineCache.get(track.sceneId);
  if (!cached) {
    cached = {
      posSpline: new THREE.CatmullRomCurve3(
        track.keyframes.map((k) => new THREE.Vector3(...k.position)),
        false,
        'catmullrom',
        0.5,
      ),
      lookSpline: new THREE.CatmullRomCurve3(
        track.keyframes.map((k) => new THREE.Vector3(...k.lookAt)),
        false,
        'catmullrom',
        0.5,
      ),
    };
    splineCache.set(track.sceneId, cached);
  }
  return cached;
}

export interface CameraEvaluation {
  sceneId: SceneId;
  fovDeg: number;
  focusDistance: number;
  focusRange: number;
  bokehScale: number;
  narrativePurpose: string;
  mode: SceneCameraTrack['mode'];
}

export function evaluateCameraChoreography(
  ev: TimelineEvaluation,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
): CameraEvaluation {
  const track = CAMERA_TRACKS[ev.scene.id];
  const u = applyEasing(ev.sceneProgress, track.easing);
  const kfs = track.keyframes;

  // Find bounding keyframes for scalar lens parameters
  let segIdx = 0;
  for (let i = 0; i < kfs.length - 1; i++) {
    if (u >= kfs[i].t && u <= kfs[i + 1].t) {
      segIdx = i;
      break;
    }
    if (u > kfs[i + 1].t) segIdx = i + 1;
  }
  const a = kfs[Math.min(segIdx, kfs.length - 1)];
  const b = kfs[Math.min(segIdx + 1, kfs.length - 1)];
  const span = Math.max(1e-5, b.t - a.t);
  const localT = a === b ? 0 : clamp01((u - a.t) / span);

  if (track.mode === 'catmull_rom_spline' && kfs.length >= 3) {
    const splines = getSceneSplines(track);
    splines.posSpline.getPointAt(u, outPos);
    splines.lookSpline.getPointAt(u, outTarget);
  } else {
    outPos.set(
      lerp(a.position[0], b.position[0], localT),
      lerp(a.position[1], b.position[1], localT),
      lerp(a.position[2], b.position[2], localT),
    );
    outTarget.set(
      lerp(a.lookAt[0], b.lookAt[0], localT),
      lerp(a.lookAt[1], b.lookAt[1], localT),
      lerp(a.lookAt[2], b.lookAt[2], localT),
    );
  }

  return {
    sceneId: track.sceneId,
    fovDeg: lerp(a.fovDeg, b.fovDeg, localT),
    focusDistance: lerp(a.focusDistance, b.focusDistance, localT),
    focusRange: lerp(a.focusRange, b.focusRange, localT),
    bokehScale: lerp(a.bokehScale, b.bokehScale, localT),
    narrativePurpose: track.narrativePurpose,
    mode: track.mode,
  };
}

export interface CameraColliderVolume {
  id: string;
  envId: 'ENV-01' | 'ENV-02' | 'ENV-03' | 'ENV-04' | 'ENV-05';
  kind: 'box' | 'sphere' | 'ground_y';
  min?: [number, number, number];
  max?: [number, number, number];
  center?: [number, number, number];
  radius?: number;
  groundY?: number;
}

/** Canonical bounding colliders matching worldBuilder.ts geometry */
export const DEFAULT_CAMERA_COLLIDERS: CameraColliderVolume[] = [
  { id: 'ENV01-GROUND', envId: 'ENV-01', kind: 'ground_y', groundY: 0.05 },
  {
    id: 'ENV01-FARMHOUSE',
    envId: 'ENV-01',
    kind: 'box',
    min: [-5.6, 0, -6.6],
    max: [-1.6, 4.1, -3.4],
  },
  {
    id: 'ENV01-BARN',
    envId: 'ENV-01',
    kind: 'box',
    min: [2.0, 0, -8.3],
    max: [6.4, 4.4, -4.7],
  },
  {
    id: 'ENV01-FENCE',
    envId: 'ENV-01',
    kind: 'box',
    min: [-6.0, 0, -2.0],
    max: [6.0, 1.0, -1.6],
  },
  { id: 'ENV02-OCEAN', envId: 'ENV-02', kind: 'ground_y', groundY: 0.0 },
  {
    id: 'ENV03-TAMBORA-CONE',
    envId: 'ENV-03',
    kind: 'box',
    min: [-5.5, 0, -5.5],
    max: [5.5, 5.2, 5.5],
  },
  { id: 'ENV03-OCEAN', envId: 'ENV-03', kind: 'ground_y', groundY: 0.0 },
  {
    id: 'ENV05-EARTH',
    envId: 'ENV-05',
    kind: 'sphere',
    center: [0, 0, 0],
    radius: 3.45,
  },
];

export function distanceToCollider(pos: THREE.Vector3, col: CameraColliderVolume): number {
  if (col.kind === 'ground_y') {
    return pos.y - (col.groundY ?? 0);
  }
  if (col.kind === 'sphere' && col.center && col.radius !== undefined) {
    const dx = pos.x - col.center[0];
    const dy = pos.y - col.center[1];
    const dz = pos.z - col.center[2];
    return Math.hypot(dx, dy, dz) - col.radius;
  }
  if (col.kind === 'box' && col.min && col.max) {
    const cx = Math.max(col.min[0], Math.min(pos.x, col.max[0]));
    const cy = Math.max(col.min[1], Math.min(pos.y, col.max[1]));
    const cz = Math.max(col.min[2], Math.min(pos.z, col.max[2]));
    const outside = Math.hypot(pos.x - cx, pos.y - cy, pos.z - cz);
    if (outside > 0) return outside;
    // Inside AABB: negative distance to nearest face
    const dMin = Math.min(
      pos.x - col.min[0],
      col.max[0] - pos.x,
      pos.y - col.min[1],
      col.max[1] - pos.y,
      pos.z - col.min[2],
      col.max[2] - pos.z,
    );
    return -dMin;
  }
  return Infinity;
}

export interface CameraCollisionIncident {
  frame: number;
  sceneId: SceneId;
  colliderId: string;
  clearanceMeters: number;
}

export interface CameraClippingAuditReport {
  ok: boolean;
  totalFramesChecked: number;
  minClearanceMeters: number;
  worstFrame: number;
  worstSceneId: SceneId;
  collisions: CameraCollisionIncident[];
}

export function auditCameraClipping(
  colliders: CameraColliderVolume[] = DEFAULT_CAMERA_COLLIDERS,
  minSafeClearance = 0.25,
): CameraClippingAuditReport {
  const pos = new THREE.Vector3();
  const target = new THREE.Vector3();
  let minClearanceMeters = Infinity;
  let worstFrame = 0;
  let worstSceneId: SceneId = '01';
  const collisions: CameraCollisionIncident[] = [];

  for (let f = 0; f < TOTAL_FRAMES; f++) {
    const ev = evaluateTimeline(f);
    evaluateCameraChoreography(ev, pos, target);

    for (const col of colliders) {
      if (col.envId !== ev.scene.envId) continue;
      const clearance = distanceToCollider(pos, col);
      if (clearance < minClearanceMeters) {
        minClearanceMeters = clearance;
        worstFrame = f;
        worstSceneId = ev.scene.id;
      }
      if (clearance < minSafeClearance) {
        collisions.push({
          frame: f,
          sceneId: ev.scene.id,
          colliderId: col.id,
          clearanceMeters: Number(clearance.toFixed(3)),
        });
      }
    }
  }

  return {
    ok: collisions.length === 0,
    totalFramesChecked: TOTAL_FRAMES,
    minClearanceMeters: Number(
      (Number.isFinite(minClearanceMeters) ? minClearanceMeters : 0).toFixed(3),
    ),
    worstFrame,
    worstSceneId,
    collisions,
  };
}
