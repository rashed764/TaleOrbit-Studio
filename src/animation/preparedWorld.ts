import * as THREE from 'three';
import { AssetPipelineManager } from './assetPipeline';
import {
  evaluateCameraChoreography,
  type CameraEvaluation,
} from './cameraChoreography';
import {
  preparedFileUrl,
  type PreparedAsset,
  type PreparedProjectDetail,
  type PreparedSceneLayoutInstance,
} from './preparedProject';
import type { BakedPhysicsSimulation } from './physicsSim';
import { LIGHTHOUSE_PROJECT_ID } from './lighthouseTimeline';
import { buildLighthouseWorld } from './lighthouseWorld';
import { FPS, type TimelineEvaluation } from './timeline';
import type { WorldHandles } from './worldBuilder';

const INK_COLOR = 0x351f22;

export interface PreparedWorldIssue {
  assetId: string;
  message: string;
}

export interface PreparedWorldReport {
  loadedAssetIds: string[];
  failed: PreparedWorldIssue[];
  blocked: PreparedWorldIssue[];
  skipped: PreparedWorldIssue[];
  instanceCount: number;
  warnings: string[];
}

export interface PreparedWorldHandles extends WorldHandles {
  prepared: PreparedProjectDetail;
  /** Resolves after every referenced GLB/GLTF has finished loading or failing. */
  assetsReady: Promise<PreparedWorldReport>;
  /** Mutable report; inspect after `assetsReady` for the final result. */
  report: PreparedWorldReport;
}

export interface BuildPreparedWorldOptions {
  assetManager?: AssetPipelineManager;
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function normalizedCategory(category: string): string {
  return category.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function assetIsForeground(category: string): boolean {
  return /prop|weapon|tool|furniture|hero/.test(category);
}

function defaultPlacement(asset: PreparedAsset): Required<Pick<PreparedSceneLayoutInstance, 'position' | 'rotationDeg' | 'scale'>> {
  const category = normalizedCategory(asset.category);
  const seed = hashString(asset.id);
  const spread = ((seed % 1000) / 1000) * 2 - 1;
  const depth = ((seed >>> 10) % 1000) / 1000;

  if (/environment|terrain|landscape/.test(category)) {
    return {
      position: [spread * 2.4, 0, -6.4 - depth * 1.6],
      rotationDeg: [0, spread * 8, 0],
      scale: 1,
    };
  }
  if (/building|architecture/.test(category)) {
    return {
      position: [spread * 3.2, 0, -4.2 - depth * 1.8],
      rotationDeg: [0, 180 + spread * 10, 0],
      scale: 1,
    };
  }
  if (/vehicle|machinery|machine/.test(category)) {
    return {
      position: [spread * 2.6, 0, -1.9 - depth * 1.1],
      rotationDeg: [0, -12 + spread * 22, 0],
      scale: 1,
    };
  }
  if (/nature|tree|vegetation|rock/.test(category)) {
    return {
      position: [spread * 4.2, 0, -3.4 - depth * 2.2],
      rotationDeg: [0, spread * 35, 0],
      scale: 1,
    };
  }
  if (/furniture/.test(category)) {
    return {
      position: [spread * 1.6, 0, 0.15 - depth * 0.7],
      rotationDeg: [0, spread * 18, 0],
      scale: 1,
    };
  }
  if (/weapon|tool/.test(category)) {
    return {
      position: [spread * 1.35, 0, 0.55 - depth * 0.4],
      rotationDeg: [0, spread * 24, 0],
      scale: 1,
    };
  }
  if (assetIsForeground(category)) {
    return {
      position: [spread * 1.7, 0, 0.45 - depth * 0.7],
      rotationDeg: [0, spread * 18, 0],
      scale: 1,
    };
  }
  return {
    position: [spread * 2.2, 0, -1.4 - depth * 1.6],
    rotationDeg: [0, spread * 14, 0],
    scale: 1,
  };
}

/**
 * Stable list of assets declared for a prepared scene. Used by continuity and
 * export verification, independent of whichever asset files happen to load.
 */
export function preparedSceneAssetIds(
  detail: PreparedProjectDetail,
  sceneId: string,
): string[] {
  const shots = detail.timeline.sceneShots[sceneId] ?? [];
  const ids = new Set<string>();
  for (const asset of detail.manifest.assets) {
    if (asset.target_shots.some((shot) => shots.includes(shot))) ids.add(asset.id);
  }
  for (const shot of shots) {
    for (const instance of detail.sceneLayout?.shots[shot] ?? []) ids.add(instance.assetId);
  }
  return Array.from(ids);
}

function layoutInstances(
  detail: PreparedProjectDetail,
  sceneId: string,
  assetId: string,
): PreparedSceneLayoutInstance[] {
  const shots = detail.timeline.sceneShots[sceneId] ?? [];
  const collected: PreparedSceneLayoutInstance[] = [];
  for (const shot of shots) {
    for (const instance of detail.sceneLayout?.shots[shot] ?? []) {
      if (instance.assetId === assetId) collected.push(instance);
    }
  }
  return collected;
}

function parseInstanceState(note: string | undefined): string {
  if (!note) return 'intact';
  const match = /state\s*[:=]\s*([a-zA-Z0-9_-]+)/.exec(note);
  return match?.[1]?.toLowerCase() ?? 'intact';
}

function createSoftShadowTexture(): THREE.DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5) / size - 0.5;
      const dy = (y + 0.5) / size - 0.5;
      const distance = Math.sqrt(dx * dx + dy * dy) * 2;
      const alpha = Math.max(0, 1 - distance) ** 1.7;
      const index = (y * size + x) * 4;
      data[index] = 12;
      data[index + 1] = 16;
      data[index + 2] = 12;
      data[index + 3] = Math.round(alpha * 165);
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.needsUpdate = true;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

function terrainHeight(x: number, z: number): number {
  const radius = Math.sqrt(x * x + z * z);
  if (radius < 9) return 0;
  const rise = THREE.MathUtils.smoothstep(radius, 9, 34);
  return rise * (
    Math.sin(x * 0.22) * 0.55 +
    Math.cos(z * 0.18) * 0.45 +
    Math.sin((x + z) * 0.11) * 0.9
  );
}

/**
 * Builds the production world for a prepared package without replacing the
 * existing TALEORBIT renderer, camera, 2D character, audio, timeline or export
 * architecture. Imported prepared GLBs are reused, cloned per shot instance,
 * and deterministically toggled by the canonical prepared timeline.
 */
export function buildPreparedWorld(
  renderer: THREE.WebGLRenderer,
  detail: PreparedProjectDetail,
  isSoftwareGl: boolean,
  options: BuildPreparedWorldOptions = {},
): PreparedWorldHandles {
  if (detail.projectId === LIGHTHOUSE_PROJECT_ID) {
    return buildLighthouseWorld(renderer, detail, isSoftwareGl, options);
  }
  const ownsAssetManager = !options.assetManager;
  const assetManager = options.assetManager ?? new AssetPipelineManager();
  const scene = new THREE.Scene();
  const sky = new THREE.Color(0x9fc6da);
  scene.background = sky.clone();
  const fog = new THREE.FogExp2(sky.getHex(), 0.021);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(54, 1080 / 1920, 0.1, 180);
  camera.position.set(-0.9, 2.35, 8.4);

  const hemiLight = new THREE.HemisphereLight(0xdff2ff, 0x4b5840, 1.05);
  scene.add(hemiLight);
  const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.9);
  keyLight.position.set(-8, 14, 9);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 14;
    keyLight.shadow.camera.bottom = -14;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 55;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
  }
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xc2dcff, 0.62);
  rimLight.position.set(8, 6, -10);
  scene.add(rimLight);

  // Faceted low-poly terrain and a clear working stage around the origin.
  const groundGeometry = new THREE.PlaneGeometry(80, 80, 42, 42);
  const position = groundGeometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = -position.getY(i);
    position.setZ(i, terrainHeight(x, z));
  }
  groundGeometry.computeVertexNormals();
  const groundMaterial = new THREE.MeshStandardMaterial({
    color: 0x718d55,
    roughness: 0.96,
    metalness: 0,
    flatShading: true,
  });
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const path = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.025, 17),
    new THREE.MeshStandardMaterial({ color: 0x9d8762, roughness: 0.98, flatShading: true }),
  );
  path.position.set(-0.2, 0.018, -2.4);
  path.receiveShadow = true;
  scene.add(path);

  const shadowTexture = createSoftShadowTexture();
  const charShadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 24),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
      toneMapped: false,
    }),
  );
  charShadow.rotation.x = -Math.PI / 2;
  charShadow.position.set(-0.6, 0.03, 2.05);
  scene.add(charShadow);

  // Instanced background vegetation and stones: reuse over per-tree meshes.
  const trunkGeometry = new THREE.CylinderGeometry(0.13, 0.2, 1.1, 5);
  const canopyGeometry = new THREE.ConeGeometry(0.85, 2.5, 6);
  const trunkMaterial = new THREE.MeshStandardMaterial({
    color: 0x6b4c35,
    roughness: 0.95,
    flatShading: true,
  });
  const canopyMaterial = new THREE.MeshStandardMaterial({
    color: 0x416a3d,
    roughness: 0.94,
    flatShading: true,
  });
  const treeCount = 34;
  const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, treeCount);
  const canopies = new THREE.InstancedMesh(canopyGeometry, canopyMaterial, treeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + (hashString(`tree-${i}`) % 100) * 0.0009;
    const radius = 10 + ((hashString(`radius-${i}`) >>> 4) % 1000) / 1000 * 15;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 3;
    const height = 0.85 + ((hashString(`height-${i}`) >>> 8) % 100) / 100;
    const y = terrainHeight(x, z);
    dummy.position.set(x, y + 0.55 * height, z);
    dummy.scale.setScalar(height);
    dummy.rotation.y = angle;
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.y = y + 1.55 * height;
    dummy.scale.set(height, height * (0.9 + (i % 5) * 0.05), height);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  canopies.castShadow = true;
  canopies.receiveShadow = true;
  scene.add(trunks, canopies);

  const stoneGeometry = new THREE.DodecahedronGeometry(0.52, 0);
  const stoneMaterial = new THREE.MeshStandardMaterial({
    color: 0x889185,
    roughness: 1,
    flatShading: true,
  });
  const stoneCount = 20;
  const stones = new THREE.InstancedMesh(stoneGeometry, stoneMaterial, stoneCount);
  for (let i = 0; i < stoneCount; i++) {
    const angle = (i / stoneCount) * Math.PI * 2 + 0.4;
    const radius = 5.2 + ((hashString(`stone-${i}`) >>> 6) % 1000) / 1000 * 13;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 2;
    dummy.position.set(x, terrainHeight(x, z) + 0.28, z);
    dummy.rotation.set(i * 0.31, i * 0.73, 0);
    dummy.scale.setScalar(0.55 + (i % 7) * 0.09);
    dummy.updateMatrix();
    stones.setMatrixAt(i, dummy.matrix);
  }
  stones.instanceMatrix.needsUpdate = true;
  stones.castShadow = true;
  stones.receiveShadow = true;
  scene.add(stones);

  const validationById = new Map(
    detail.validation.assets.map((entry) => [entry.asset.id, entry]),
  );
  const assetById = new Map(detail.manifest.assets.map((asset) => [asset.id, asset]));
  const usedAssetIds = new Set<string>();
  for (const sceneDef of detail.timeline.scenes) {
    for (const assetId of preparedSceneAssetIds(detail, sceneDef.id)) usedAssetIds.add(assetId);
  }

  const report: PreparedWorldReport = {
    loadedAssetIds: [],
    failed: [],
    blocked: [],
    skipped: [],
    instanceCount: 0,
    warnings: [],
  };
  const loadedRoots = new Map<string, THREE.Object3D>();
  const sceneGroups = new Map<string, THREE.Group>();
  for (const sceneDef of detail.timeline.scenes) {
    const group = new THREE.Group();
    group.name = `PREPARED-SCENE-${sceneDef.id}`;
    group.visible = false;
    group.userData.assetIds = preparedSceneAssetIds(detail, sceneDef.id);
    group.userData.assetStates = {};
    scene.add(group);
    sceneGroups.set(sceneDef.id, group);
  }

  const cameraLens: CameraEvaluation = {
    sceneId: detail.timeline.scenes[0]?.id ?? '01',
    fovDeg: 54,
    focusDistance: 8.6,
    focusRange: 6.5,
    bokehScale: 1.2,
    narrativePurpose: 'Prepared low-poly hybrid scene',
    mode: 'eased_keyframes',
  };

  const charAnchorWorld = new THREE.Vector3(-0.6, 0.04, 2.05);
  const dofTargetWorld = new THREE.Vector3(0, 1.1, -1.4);
  const activeProps: Record<string, { visible: boolean; state: string }> = {};
  const callouts: WorldHandles['callouts'] = [];
  let physicsSimulation = { engine: 'analytical_ballistic_fallback' } as BakedPhysicsSimulation;

  const handles: PreparedWorldHandles = {
    scene,
    camera,
    charAnchorWorld,
    charVisible: true,
    activeProps,
    bloomObjects: [],
    cameraLens,
    dofTargetWorld,
    physicsEngine: physicsSimulation.engine,
    setPhysicsSimulation(sim: BakedPhysicsSimulation) {
      physicsSimulation = sim;
      handles.physicsEngine = sim.engine;
    },
    callouts,
    prepared: detail,
    report,
    assetsReady: Promise.resolve(report),
    updateForEvaluation(ev: TimelineEvaluation) {
      for (const group of sceneGroups.values()) group.visible = false;
      const activeGroup = sceneGroups.get(ev.scene.id);
      if (activeGroup) {
        activeGroup.visible = true;
        for (const [assetId, state] of Object.entries(
          activeGroup.userData.assetStates as Record<string, string>,
        )) {
          activeProps[assetId] = { visible: true, state };
        }
      }
      for (const key of Object.keys(activeProps)) {
        if (!activeGroup?.userData.assetIds?.includes(key)) delete activeProps[key];
      }

      const camEval = evaluateCameraChoreography(ev, camera.position, dofTargetWorld);
      camera.lookAt(dofTargetWorld);
      if (Math.abs(camera.fov - camEval.fovDeg) > 0.001) {
        camera.fov = camEval.fovDeg;
        camera.updateProjectionMatrix();
      }
      handles.cameraLens = camEval;
      handles.charVisible = true;
      charAnchorWorld.set(
        -0.6 + (ev.sceneIndex % 3) * 0.18,
        0.04,
        2.05,
      );
      charShadow.position.set(charAnchorWorld.x, 0.03, charAnchorWorld.z);
      charShadow.visible = true;

      const palette = [0x9fc6da, 0x93b7c8, 0xa7c3c4, 0xb3bea5, 0xa9b6be, 0x9db3aa];
      const skyColor = new THREE.Color(palette[ev.sceneIndex % palette.length]);
      (scene.background as THREE.Color).copy(skyColor);
      fog.color.copy(skyColor);
      keyLight.color.setHex(ev.sceneIndex % 2 === 0 ? 0xfff1d6 : 0xe8e5d5);
      hemiLight.intensity = 0.95 + 0.08 * Math.sin((ev.frame / FPS) * 0.18);

      for (const callout of callouts) {
        callout.visible = Boolean(activeProps[callout.id.replace(/^prepared-/, '')]);
      }
    },
    dispose() {
      shadowTexture.dispose();
      if (ownsAssetManager) assetManager.dispose();
    },
  };

  const loadCandidates = Array.from(usedAssetIds)
    .map((assetId) => {
      const asset = assetById.get(assetId);
      const validation = validationById.get(assetId);
      if (!asset) {
        report.failed.push({ assetId, message: `Asset ${assetId} is declared in a scene but missing from the manifest.` });
        return null;
      }
      if (!validation) {
        report.failed.push({ assetId, message: `Asset ${assetId} has no validation record.` });
        return null;
      }
      if (!validation.license.allowedForProduction) {
        report.blocked.push({
          assetId,
          message: validation.license.reasons.join(' ') || 'License status does not permit production use.',
        });
        return null;
      }
      if (!validation.fileExists) {
        report.failed.push({ assetId, message: `Asset file is missing: ${asset.file}` });
        return null;
      }
      const format = (asset.format || asset.file.split('.').pop() || '').toLowerCase();
      if (format !== 'glb' && format !== 'gltf') {
        report.skipped.push({
          assetId,
          message: `Format .${format || 'unknown'} is not a prepared low-poly GLB/GLTF scene asset.`,
        });
        return null;
      }
      const url = detail.runtimeAssets.find((entry) => entry.asset.id === assetId)?.fileUrl
        ?? preparedFileUrl(detail.projectId, asset.file);
      return { assetId, asset, validation, url };
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));

  const loadOne = async (candidate: NonNullable<(typeof loadCandidates)[number]>) => {
    const { assetId, asset, validation, url } = candidate;
    const dimensions = asset.dimensions_m;
    const targetHeight = dimensions && dimensions[1] > 0.05 && dimensions[1] < 40
      ? dimensions[1]
      : undefined;
    try {
      const { gltf } = await assetManager.loadGlbFromUrl(url, {
        addOutlines: true,
        edgeThresholdAngle: 32,
        targetHeight,
        groundToZero: true,
      });
      gltf.scene.name = `PREPARED-${assetId}`;
      gltf.scene.userData.preparedAssetId = assetId;
      loadedRoots.set(assetId, gltf.scene);
      report.loadedAssetIds.push(assetId);
      if (!validation.fileExists) {
        report.warnings.push(`${assetId}: file presence was not confirmed during validation.`);
      }
    } catch (error) {
      report.failed.push({
        assetId,
        message: `Failed to load ${asset.file}: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
  };

  const assetsReady = (async () => {
    const concurrency = 4;
    for (let index = 0; index < loadCandidates.length; index += concurrency) {
      await Promise.all(loadCandidates.slice(index, index + concurrency).map(loadOne));
    }

    for (const sceneDef of detail.timeline.scenes) {
      const group = sceneGroups.get(sceneDef.id);
      if (!group) continue;
      const assetIds = preparedSceneAssetIds(detail, sceneDef.id);
      const states: Record<string, string> = {};
      for (const assetId of assetIds) {
        const asset = assetById.get(assetId);
        const root = loadedRoots.get(assetId);
        if (!asset || !root) continue;
        let instances = layoutInstances(detail, sceneDef.id, assetId);
        if (instances.length === 0) {
          const fallback = defaultPlacement(asset);
          instances = [{
            assetId,
            position: fallback.position,
            rotationDeg: fallback.rotationDeg,
            scale: fallback.scale,
          }];
        }
        let state = 'intact';
        for (const instance of instances) {
          const clone = root.clone(true);
          clone.name = `PREPARED-${assetId}-INSTANCE`;
          clone.userData.preparedAssetId = assetId;
          const [x, y, z] = instance.position ?? [0, 0, 0];
          clone.position.set(x, y, z);
          const [rx, ry, rz] = instance.rotationDeg ?? [0, 0, 0];
          clone.rotation.set(
            THREE.MathUtils.degToRad(rx),
            THREE.MathUtils.degToRad(ry),
            THREE.MathUtils.degToRad(rz),
          );
          const scale = instance.scale ?? 1;
          if (Array.isArray(scale)) clone.scale.multiply(new THREE.Vector3(scale[0], scale[1], scale[2]));
          else clone.scale.multiplyScalar(scale);
          clone.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
          });
          group.add(clone);
          report.instanceCount++;
          state = parseInstanceState(instance.note) || state;
        }
        states[assetId] = state;
        if (instances.length > 0) {
          const placement = instances[0];
          callouts.push({
            id: `prepared-${assetId}`,
            label: assetId,
            sublabel: asset.name,
            worldPos: new THREE.Vector3(
              placement.position?.[0] ?? 0,
              1.35,
              placement.position?.[2] ?? 0,
            ),
            visible: false,
          });
        }
      }
      group.userData.assetStates = states;
    }

    report.warnings = Array.from(new Set(report.warnings));
    return report;
  })();
  handles.assetsReady = assetsReady;

  // Apply the first scene immediately so a frame can render before loads finish.
  const firstScene = detail.timeline.scenes[0];
  if (firstScene) {
    const firstGroup = sceneGroups.get(firstScene.id);
    if (firstGroup) firstGroup.visible = true;
  }

  return handles;
}
