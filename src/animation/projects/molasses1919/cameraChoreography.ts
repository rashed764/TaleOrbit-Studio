import * as THREE from 'three';
import {
  applyEasing,
  distanceToCollider,
  type CameraClippingAuditReport,
  type CameraCollisionIncident,
  type CameraColliderVolume,
  type CameraEvaluation,
  type SceneCameraTrack,
} from '../../cameraChoreography';
import type { SceneId } from '../../timeline';
import {
  MOLASSES_TOTAL_FRAMES,
  clamp01,
  evaluateMolassesTimeline,
  lerp,
  type MolassesTimelineEvaluation,
} from './timeline';

export const MOLASSES_CAMERA_TRACKS: Record<SceneId, SceneCameraTrack> = {
  '01': {
    sceneId: '01',
    mode: 'eased_keyframes',
    easing: 'easeOutCubic',
    narrativePurpose:
      'Low cobble-skimming opening push along Commercial Street framing the looming 50-ft molasses tank silhouette.',
    keyframes: [
      {
        t: 0,
        position: [2.4, 1.35, 11.2],
        lookAt: [-1.4, 2.4, -8.5],
        fovDeg: 54,
        focusDistance: 13.5,
        focusRange: 11.0,
        bokehScale: 0.9,
      },
      {
        t: 1,
        position: [2.0, 1.55, 6.4],
        lookAt: [-1.4, 2.4, -8.5],
        fovDeg: 53,
        focusDistance: 11.5,
        focusRange: 9.5,
        bokehScale: 1.0,
      },
    ],
  },
  '02': {
    sceneId: '02',
    mode: 'eased_keyframes',
    easing: 'easeInOutCubic',
    narrativePurpose:
      'Eye-level Commercial Street establishing shot past CHAR-01 pedestrian and horse wagon PROP-03, holding as the street tremor begins.',
    keyframes: [
      {
        t: 0,
        position: [1.3, 1.85, 10.6],
        lookAt: [-0.8, 1.65, -2.5],
        fovDeg: 54,
        focusDistance: 10.5,
        focusRange: 8.5,
        bokehScale: 0.9,
      },
      {
        t: 0.65,
        position: [1.0, 1.9, 9.3],
        lookAt: [-0.8, 1.65, -2.5],
        fovDeg: 53,
        focusDistance: 9.8,
        focusRange: 8.0,
        bokehScale: 1.0,
      },
      {
        t: 1,
        position: [0.85, 1.95, 8.6],
        lookAt: [-1.1, 1.75, -3.5],
        fovDeg: 52,
        focusDistance: 9.2,
        focusRange: 7.5,
        bokehScale: 1.1,
      },
    ],
  },
  '03': {
    sceneId: '03',
    mode: 'catmull_rom_spline',
    easing: 'smoothstep',
    narrativePurpose:
      'Low heroic crane tilt-up along the 50-ft riveted steel tank at 529 Commercial Street, conveying 2.3 million gallon scale.',
    keyframes: [
      {
        t: 0,
        position: [1.6, 1.35, -3.2],
        lookAt: [-4.4, 1.6, -10.2],
        fovDeg: 54,
        focusDistance: 9.5,
        focusRange: 8.0,
        bokehScale: 0.7,
      },
      {
        t: 0.5,
        position: [2.05, 2.9, -2.65],
        lookAt: [-4.5, 2.45, -10.35],
        fovDeg: 52,
        focusDistance: 10.2,
        focusRange: 9.0,
        bokehScale: 0.7,
      },
      {
        t: 1,
        position: [2.4, 4.4, -2.2],
        lookAt: [-4.6, 3.2, -10.5],
        fovDeg: 51,
        focusDistance: 10.8,
        focusRange: 9.5,
        bokehScale: 0.7,
      },
    ],
  },
  '04': {
    sceneId: '04',
    mode: 'eased_keyframes',
    easing: 'linear',
    narrativePurpose:
      'Tight macro lateral creep along the leaking lower tank seam disguised by brown camouflage paint (shallow DOF).',
    keyframes: [
      {
        t: 0,
        position: [1.15, 1.25, -8.2],
        lookAt: [-1.15, 1.25, -9.8],
        fovDeg: 44,
        focusDistance: 2.8,
        focusRange: 1.8,
        bokehScale: 2.2,
      },
      {
        t: 1,
        position: [1.05, 1.35, -11.4],
        lookAt: [-1.15, 1.35, -10.8],
        fovDeg: 44,
        focusDistance: 2.3,
        focusRange: 1.7,
        bokehScale: 2.3,
      },
    ],
  },
  '05': {
    sceneId: '05',
    mode: 'catmull_rom_spline',
    easing: 'easeOutCubic',
    narrativePurpose:
      'Dramatic high 3/4 wide crane angle above Commercial Street revealing the entire 50-ft steel tank tearing open and unleashing a dark-brown molasses surge.',
    keyframes: [
      {
        t: 0,
        position: [3.1, 6.75, -0.8],
        lookAt: [-3.9, 2.35, -9.8],
        fovDeg: 55,
        focusDistance: 11.8,
        focusRange: 10.5,
        bokehScale: 0.55,
      },
      {
        t: 0.45,
        position: [3.25, 7.05, 1.6],
        lookAt: [-2.6, 2.0, -7.8],
        fovDeg: 55,
        focusDistance: 12.2,
        focusRange: 11.0,
        bokehScale: 0.55,
      },
      {
        t: 1,
        position: [3.35, 7.35, 4.4],
        lookAt: [-1.2, 1.8, -5.8],
        fovDeg: 56,
        focusDistance: 12.6,
        focusRange: 11.5,
        bokehScale: 0.55,
      },
    ],
  },
  '06': {
    sceneId: '06',
    mode: 'catmull_rom_spline',
    easing: 'linear',
    narrativePurpose:
      'Separate low ground-level reverse tracking shot racing south along Commercial Street ahead of the towering 35 mph molasses wave rushing toward the camera.',
    keyframes: [
      {
        t: 0,
        position: [0.9, 2.75, 5.4],
        lookAt: [0.5, 1.8, -5.2],
        fovDeg: 60,
        focusDistance: 10.6,
        focusRange: 10.5,
        bokehScale: 0.55,
      },
      {
        t: 0.5,
        position: [1.05, 2.95, 11.2],
        lookAt: [0.6, 1.85, 0.4],
        fovDeg: 60,
        focusDistance: 11.2,
        focusRange: 11.0,
        bokehScale: 0.55,
      },
      {
        t: 1,
        position: [1.2, 3.15, 17.0],
        lookAt: [0.7, 1.9, 5.8],
        fovDeg: 60,
        focusDistance: 11.6,
        focusRange: 11.5,
        bokehScale: 0.55,
      },
    ],
  },
  '07': {
    sceneId: '07',
    mode: 'catmull_rom_spline',
    easing: 'sinusoidalArc',
    narrativePurpose:
      'High oblique sweeping arc capturing Engine 31 shifting off its foundation, the crushed freight wagon, street-level wave engulfment of CHAR-02, and buckled Elevated Railway pier.',
    keyframes: [
      {
        t: 0,
        position: [2.4, 7.3, 15.8],
        lookAt: [0.2, 1.7, 1.2],
        fovDeg: 58,
        focusDistance: 16.0,
        focusRange: 15.0,
        bokehScale: 0.5,
      },
      {
        t: 0.5,
        position: [0.6, 7.1, 16.4],
        lookAt: [0.4, 1.7, 1.6],
        fovDeg: 58,
        focusDistance: 16.2,
        focusRange: 15.0,
        bokehScale: 0.5,
      },
      {
        t: 1,
        position: [-1.2, 6.9, 16.8],
        lookAt: [0.6, 1.7, 2.2],
        fovDeg: 57,
        focusDistance: 16.2,
        focusRange: 15.0,
        bokehScale: 0.5,
      },
    ],
  },
  '08': {
    sceneId: '08',
    mode: 'eased_keyframes',
    easing: 'easeInOutCubic',
    narrativePurpose:
      'Slow intimate dolly-in across deep dark syrup framing 2D rescuer CHAR-03 straining forward with a timber pole.',
    keyframes: [
      {
        t: 0,
        position: [0.9, 1.85, 11.4],
        lookAt: [-0.3, 1.35, 4.2],
        fovDeg: 48,
        focusDistance: 7.3,
        focusRange: 4.5,
        bokehScale: 1.4,
      },
      {
        t: 1,
        position: [0.65, 1.75, 8.6],
        lookAt: [-0.3, 1.35, 4.2],
        fovDeg: 47,
        focusDistance: 4.5,
        focusRange: 3.4,
        bokehScale: 1.6,
      },
    ],
  },
  '09': {
    sceneId: '09',
    mode: 'catmull_rom_spline',
    easing: 'smoothstep',
    narrativePurpose:
      'Solemn elevated pullback along the flooded North End Commercial Street urban canyon framed by west/east brick blocks, tilted Engine 31, torn tank steel ring, and damaged viaduct.',
    keyframes: [
      {
        t: 0,
        position: [0.5, 4.8, 12.0],
        lookAt: [-0.6, 2.0, -2.5],
        fovDeg: 55,
        focusDistance: 15.0,
        focusRange: 15.0,
        bokehScale: 0.45,
      },
      {
        t: 0.5,
        position: [0.7, 6.2, 14.6],
        lookAt: [-0.6, 2.0, -2.5],
        fovDeg: 55,
        focusDistance: 18.0,
        focusRange: 16.5,
        bokehScale: 0.4,
      },
      {
        t: 1,
        position: [0.9, 7.6, 17.2],
        lookAt: [-0.6, 2.0, -2.5],
        fovDeg: 55,
        focusDistance: 21.0,
        focusRange: 18.5,
        bokehScale: 0.4,
      },
    ],
  },
  '10': {
    sceneId: '10',
    mode: 'catmull_rom_spline',
    easing: 'sinusoidalArc',
    narrativePurpose:
      'Orbital cutaway inspection of the 1925 forensic structural steel-plate model demonstrating overstressed thin walls and rivet failure.',
    keyframes: [
      {
        t: 0,
        position: [0.0, 3.2, 9.8],
        lookAt: [0, 2.1, 0],
        fovDeg: 50,
        focusDistance: 9.8,
        focusRange: 6.5,
        bokehScale: 0.9,
      },
      {
        t: 0.5,
        position: [3.2, 3.55, 9.2],
        lookAt: [0, 2.1, 0],
        fovDeg: 49,
        focusDistance: 9.8,
        focusRange: 6.5,
        bokehScale: 0.9,
      },
      {
        t: 1,
        position: [5.8, 3.8, 8.2],
        lookAt: [0, 2.1, 0],
        fovDeg: 48,
        focusDistance: 10.1,
        focusRange: 6.5,
        bokehScale: 0.9,
      },
    ],
  },
  '11': {
    sceneId: '11',
    mode: 'catmull_rom_spline',
    easing: 'easeOutCubic',
    narrativePurpose:
      'High twilight aerial crane pull-out revealing the cohesive flooded North End blocks, ruined tank, bent Elevated Railway, harbor wharves, and moored vessels.',
    keyframes: [
      {
        t: 0,
        position: [2.4, 9.8, 15.6],
        lookAt: [-2.2, 1.8, -6.0],
        fovDeg: 54,
        focusDistance: 23.5,
        focusRange: 22.0,
        bokehScale: 0.4,
      },
      {
        t: 0.5,
        position: [3.7, 12.3, 19.7],
        lookAt: [-2.2, 1.8, -6.0],
        fovDeg: 54,
        focusDistance: 28.5,
        focusRange: 24.0,
        bokehScale: 0.4,
      },
      {
        t: 1,
        position: [5.0, 14.8, 23.8],
        lookAt: [-2.2, 1.8, -6.0],
        fovDeg: 54,
        focusDistance: 33.0,
        focusRange: 28.0,
        bokehScale: 0.3,
      },
    ],
  },
};

const molassesSplineCache = new Map<
  SceneId,
  { posSpline: THREE.CatmullRomCurve3; lookSpline: THREE.CatmullRomCurve3 }
>();

function getMolassesSplines(track: SceneCameraTrack) {
  let cached = molassesSplineCache.get(track.sceneId);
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
    molassesSplineCache.set(track.sceneId, cached);
  }
  return cached;
}

export function evaluateMolassesCameraChoreography(
  ev: MolassesTimelineEvaluation,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
): CameraEvaluation {
  const track = MOLASSES_CAMERA_TRACKS[ev.scene.id];
  const u = applyEasing(ev.sceneProgress, track.easing);
  const kfs = track.keyframes;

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
    const splines = getMolassesSplines(track);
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

  // Deterministic subtle structural tremor during Scene 02 ("suddenly, the street itself begins to move")
  if (ev.scene.id === '02' && ev.timeSec > 6.45) {
    const intensity = Math.min(1, (ev.timeSec - 6.45) / 1.4) * 0.045;
    outPos.x += Math.sin(ev.frame * 1.9) * intensity;
    outPos.y += Math.cos(ev.frame * 2.7) * intensity * 0.65;
  }

  // Brief impact shudder right as tank seam ruptures at frame 900 (30.00s) in Scene 05
  if (ev.scene.id === '05' && ev.frame >= 900 && ev.sceneProgress < 0.68) {
    const burst = Math.sin(((ev.sceneProgress - 0.12) / 0.56) * Math.PI);
    outPos.x += Math.sin(ev.frame * 2.4) * 0.09 * Math.max(0, burst);
    outPos.y += Math.cos(ev.frame * 3.1) * 0.07 * Math.max(0, burst);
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

export const MOLASSES_CAMERA_COLLIDERS: CameraColliderVolume[] = [
  { id: 'ENV01-GROUND', envId: 'ENV-01', kind: 'ground_y', groundY: 0.05 },
  {
    id: 'ENV01-TANK-CYLINDER',
    envId: 'ENV-01',
    kind: 'box',
    min: [-8.6, 0, -14.3],
    max: [-1.0, 5.2, -6.7],
  },
  {
    id: 'ENV01-ENGINE31',
    envId: 'ENV-01',
    kind: 'box',
    min: [-8.8, 0, -4.5],
    max: [-4.8, 3.9, -0.5],
  },
  {
    id: 'ENV01-ELEVATED-RAILWAY-DECK',
    envId: 'ENV-01',
    kind: 'box',
    min: [3.6, 4.9, -22.0],
    max: [5.6, 6.0, 32.0],
  },
  {
    id: 'ENV01-EAST-TENEMENTS',
    envId: 'ENV-01',
    kind: 'box',
    min: [7.8, 0, -24.0],
    max: [22.0, 9.5, 36.0],
  },
  {
    id: 'ENV01-WEST-NORTH-END-BLOCKS',
    envId: 'ENV-01',
    kind: 'box',
    min: [-26.0, 0, -16.0],
    max: [-11.2, 9.5, 34.0],
  },
  {
    id: 'ENV02-CUTAWAY-CORE',
    envId: 'ENV-02',
    kind: 'sphere',
    center: [0, 2.1, 0],
    radius: 3.1,
  },
];

export function auditMolassesCameraClipping(
  colliders: CameraColliderVolume[] = MOLASSES_CAMERA_COLLIDERS,
  minSafeClearance = 0.25,
): CameraClippingAuditReport {
  const pos = new THREE.Vector3();
  const target = new THREE.Vector3();
  let minClearanceMeters = Infinity;
  let worstFrame = 0;
  let worstSceneId: SceneId = '01';
  const collisions: CameraCollisionIncident[] = [];

  for (let f = 0; f < MOLASSES_TOTAL_FRAMES; f++) {
    const ev = evaluateMolassesTimeline(f);
    evaluateMolassesCameraChoreography(ev, pos, target);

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
    totalFramesChecked: MOLASSES_TOTAL_FRAMES,
    minClearanceMeters: Number(
      (Number.isFinite(minClearanceMeters) ? minClearanceMeters : 0).toFixed(3),
    ),
    worstFrame,
    worstSceneId,
    collisions,
  };
}
