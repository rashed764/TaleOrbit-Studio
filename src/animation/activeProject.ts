import * as THREE from 'three';
import { CANONICAL_AUDIO_CUES, type AudioCue } from './audioPlan';
import {
  AUDIO_SRC,
  DURATION_SEC,
  FPS,
  SCENES,
  SUBTITLE_CUES,
  TOTAL_FRAMES,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  type SceneDefinition,
  type SubtitleCue,
} from './timeline';
import type { PreparedProjectDetail } from './preparedProject';
import { isPreparedProjectUrlId } from './preparedProject';
import type { WorldHandles } from './worldBuilder';

export type StudioProjectId =
  | 'empty_shell'
  | 'summer_1816'
  | `prepared_${string}`;

/**
 * Active Studio project slot. Currently unloaded into the neutral empty project shell.
 */
export const ACTIVE_PROJECT_ID: StudioProjectId = 'empty_shell';

export interface ActiveProjectDescriptor {
  id: StudioProjectId;
  isEmpty: boolean;
  title: string;
  fps: number;
  width: number;
  height: number;
  totalFrames: number;
  durationSec: number;
  scenes: SceneDefinition[];
  subtitleCues: SubtitleCue[];
  audioSrc: string | null;
  audioCues: AudioCue[];
  defaultFilename: string;
  /** Present only for packages imported from the Session 1 preparation workflow. */
  prepared?: PreparedProjectDetail;
}

export const EMPTY_PROJECT_SHELL: ActiveProjectDescriptor = {
  id: 'empty_shell',
  isEmpty: true,
  title: 'Empty Project Shell',
  fps: FPS,
  width: VIDEO_WIDTH,
  height: VIDEO_HEIGHT,
  totalFrames: 0,
  durationSec: 0,
  scenes: [],
  subtitleCues: [],
  audioSrc: null,
  audioCues: [],
  defaultFilename: 'taleorbit_untitled_project.mp4',
};

export function resolveActiveProjectIdFromUrl(): StudioProjectId {
  if (typeof window === 'undefined') return ACTIVE_PROJECT_ID;
  const param = new URLSearchParams(window.location.search).get('project');
  if (param === 'summer_1816' || param === 'empty_shell') {
    return param;
  }
  if (param && isPreparedProjectUrlId(param)) {
    return param as StudioProjectId;
  }
  return ACTIVE_PROJECT_ID;
}

export function getActiveProjectDescriptor(
  projectId: StudioProjectId = ACTIVE_PROJECT_ID,
): ActiveProjectDescriptor {
  if (projectId === 'summer_1816') {
    return {
      id: 'summer_1816',
      isEmpty: false,
      title: 'The Summer That Never Came',
      fps: FPS,
      width: VIDEO_WIDTH,
      height: VIDEO_HEIGHT,
      totalFrames: TOTAL_FRAMES,
      durationSec: DURATION_SEC,
      scenes: SCENES,
      subtitleCues: SUBTITLE_CUES,
      audioSrc: AUDIO_SRC,
      audioCues: CANONICAL_AUDIO_CUES,
      defaultFilename: 'The_Summer_That_Never_Came_TALEORBIT_v2.mp4',
    };
  }
  return EMPTY_PROJECT_SHELL;
}

function disposeMaterialAndTextures(mat: THREE.Material): void {
  const rec = mat as unknown as Record<string, unknown>;
  const textureSlots = [
    'map',
    'roughnessMap',
    'metalnessMap',
    'bumpMap',
    'normalMap',
    'emissiveMap',
    'alphaMap',
    'aoMap',
    'envMap',
    'lightMap',
  ];
  for (const slot of textureSlots) {
    const tex = rec[slot];
    if (tex instanceof THREE.Texture) {
      tex.dispose();
    }
  }
  mat.dispose();
}

/**
 * Thoroughly disposes geometries, materials, textures, and child nodes of a Three.js Scene.
 */
export function disposeThreeSceneGraph(scene: THREE.Object3D): void {
  scene.traverse((obj) => {
    const meshLike = obj as unknown as {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    if (meshLike.geometry && typeof meshLike.geometry.dispose === 'function') {
      meshLike.geometry.dispose();
    }
    if (Array.isArray(meshLike.material)) {
      for (const m of meshLike.material) {
        if (m) disposeMaterialAndTextures(m);
      }
    } else if (meshLike.material) {
      disposeMaterialAndTextures(meshLike.material);
    }
  });
  if (scene instanceof THREE.Scene && scene.environment instanceof THREE.Texture) {
    scene.environment.dispose();
    scene.environment = null;
  }
  scene.clear();
}

/**
 * Builds a genuinely empty 3D stage shell: neutral studio background and camera only,
 * with zero story objects, zero characters, zero props, and clean resource disposal.
 */
export function buildEmptyStageWorld(): WorldHandles {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0f14);

  const camera = new THREE.PerspectiveCamera(50, VIDEO_WIDTH / VIDEO_HEIGHT, 0.1, 100);
  camera.position.set(0, 1.5, 6);
  camera.lookAt(0, 1.5, 0);
  camera.updateMatrixWorld();

  const dofTargetWorld = new THREE.Vector3(0, 1.5, 0);
  const charAnchorWorld = new THREE.Vector3(0, 0, 0);

  return {
    scene,
    camera,
    charAnchorWorld,
    charVisible: false,
    activeProps: {},
    bloomObjects: [],
    physicsEngine: 'rapier3d-compat',
    dofTargetWorld,
    cameraLens: {
      sceneId: '01',
      fovDeg: 50,
      focusDistance: 6,
      focusRange: 3.5,
      bokehScale: 0,
      narrativePurpose: 'Empty studio shell neutral frame',
      mode: 'eased_keyframes',
    },
    callouts: [],
    setPhysicsSimulation() {
      // Empty shell: no story physics actors bound
    },
    updateForEvaluation() {
      // Empty shell: no story timeline updates
    },
    dispose() {
      disposeThreeSceneGraph(scene);
    },
  };
}

/**
 * Removes any stale project-specific cached preview/session state from Web Storage
 * so reloading the Studio never restores an old unloaded story.
 */
export function clearCachedProjectPreviewData(): void {
  if (typeof window === 'undefined') return;
  try {
    const stores: Storage[] = [window.localStorage, window.sessionStorage];
    for (const store of stores) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k && /taleorbit|summer_1816|tambora|molasses|exportResult/i.test(k)) {
          keysToRemove.push(k);
        }
      }
      for (const k of keysToRemove) {
        store.removeItem(k);
      }
    }
  } catch {
    // Storage may be unavailable in restricted contexts
  }
}
