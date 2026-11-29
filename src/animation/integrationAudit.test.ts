import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  AssetPipelineManager,
  EXTERNAL_ASSET_REGISTRY,
  applyTaleorbitPbrStyle,
  buildMinimalTestGlbBuffer,
  createStylizedPbrMaps,
} from './assetPipeline';
import {
  CAMERA_TRACKS,
  DEFAULT_CAMERA_COLLIDERS,
  auditCameraClipping,
  evaluateCameraChoreography,
} from './cameraChoreography';
import {
  DEFAULT_PHYSICS_SEED,
  EJECTA_BODY_COUNT,
  EJECTA_START_FRAME,
  PHYSICS_TIMESTEP,
  bakeVolcanicEjectaWithRapier,
  buildAnalyticalBallisticSimulation,
  sampleBakedEjecta,
} from './physicsSim';
import {
  DEFAULT_POSTPROCESSING_OVERRIDES,
  SHOT_POST_PRESETS,
  getShotPostConfig,
} from './postprocessingPipeline';
import {
  auditSceneTexturesAndMaterials,
  buildUnifiedQcChecklist,
  runPreflightQcAudit,
} from './qcChecks';
import { SCENES, TOTAL_FRAMES, evaluateTimeline } from './timeline';

test('Track C: camera choreography covers all 11 scenes deterministically and passes 2,193-frame clipping audit', () => {
  assert.equal(Object.keys(CAMERA_TRACKS).length, 11);

  for (const sc of SCENES) {
    const track = CAMERA_TRACKS[sc.id];
    assert.ok(track.narrativePurpose.length > 15, `Scene ${sc.id} missing narrativePurpose`);
    assert.ok(track.keyframes.length >= 2, `Scene ${sc.id} needs >= 2 keyframes`);
  }

  const posA = new THREE.Vector3();
  const tgtA = new THREE.Vector3();
  const posB = new THREE.Vector3();
  const tgtB = new THREE.Vector3();

  // Sample Scene 05 spline deterministically twice
  const ev = evaluateTimeline(910);
  const lensA = evaluateCameraChoreography(ev, posA, tgtA);
  const lensB = evaluateCameraChoreography(ev, posB, tgtB);
  assert.deepEqual(posA.toArray(), posB.toArray());
  assert.deepEqual(tgtA.toArray(), tgtB.toArray());
  assert.deepEqual(lensA, lensB);

  const report = auditCameraClipping(DEFAULT_CAMERA_COLLIDERS, 0.25);
  assert.equal(report.totalFramesChecked, TOTAL_FRAMES);
  assert.equal(report.ok, true, `Unexpected camera collision: ${JSON.stringify(report.collisions[0])}`);
  assert.ok(report.minClearanceMeters >= 0.25);

  // Verify audit flags an injected collider intersecting Scene 05 camera path
  const badReport = auditCameraClipping(
    [
      ...DEFAULT_CAMERA_COLLIDERS,
      {
        id: 'TEST-BLOCKER-ENV03',
        envId: 'ENV-03',
        kind: 'sphere',
        center: [posA.x, posA.y, posA.z],
        radius: 1.5,
      },
    ],
    0.25,
  );
  assert.equal(badReport.ok, false);
  assert.ok(badReport.collisions.some((c) => c.colliderId === 'TEST-BLOCKER-ENV03'));
});

test('Track E: Rapier 3D rigid-body volcanic ejecta bake is fixed-timestep, deterministic, and collides cleanly', async () => {
  const bake1 = await bakeVolcanicEjectaWithRapier(DEFAULT_PHYSICS_SEED);
  const bake2 = await bakeVolcanicEjectaWithRapier(DEFAULT_PHYSICS_SEED);

  assert.equal(bake1.engine, 'rapier3d-compat');
  assert.equal(bake1.timestepSec, PHYSICS_TIMESTEP);
  assert.equal(bake1.bodyCount, EJECTA_BODY_COUNT);
  assert.deepEqual(Array.from(bake1.transforms), Array.from(bake2.transforms));

  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  let activeCountMid = 0;
  let maxY = -Infinity;
  let minY = Infinity;

  for (let b = 0; b < EJECTA_BODY_COUNT; b++) {
    for (let f = EJECTA_START_FRAME; f < EJECTA_START_FRAME + bake1.frameCount; f++) {
      if (sampleBakedEjecta(bake1, b, f, pos, quat)) {
        if (f === EJECTA_START_FRAME + 70) activeCountMid++;
        maxY = Math.max(maxY, pos.y);
        minY = Math.min(minY, pos.y);
        assert.ok(pos.y >= 0, `Boulder ${b} fell below ocean plane at frame ${f}: y=${pos.y}`);
      }
    }
  }
  assert.ok(activeCountMid >= 8, `Expected >=8 active ejecta mid-eruption, got ${activeCountMid}`);
  assert.ok(maxY > 5.5, `Expected ejecta ballistic rise above caldera (y=${maxY})`);
  assert.ok(minY < 4.5, `Expected ejecta descent onto Tambora flanks/island (minY=${minY})`);

  const fallback = buildAnalyticalBallisticSimulation(DEFAULT_PHYSICS_SEED);
  assert.equal(fallback.engine, 'analytical_ballistic_fallback');
});

test('Track B: AssetPipelineManager parses GLB, applies #351f22 PBR styling, grounds to y=0, and builds procedural PBR maps', async () => {
  assert.ok(EXTERNAL_ASSET_REGISTRY.length >= 4);
  const basalt = createStylizedPbrMaps({ variant: 'volcanic_basalt', repeat: 3 });
  assert.ok(basalt.albedoMap instanceof THREE.DataTexture);
  assert.ok(basalt.roughnessMap instanceof THREE.DataTexture);
  assert.ok(basalt.bumpMap instanceof THREE.DataTexture);
  basalt.dispose();

  const manager = new AssetPipelineManager();
  try {
    const glbBuf = buildMinimalTestGlbBuffer();
    const { gltf, stats } = await manager.parseGlbBuffer(glbBuf, {
      minRoughness: 0.6,
      maxMetalness: 0.15,
      addOutlines: true,
      groundToZero: true,
      targetHeight: 2.0,
    });

    assert.equal(stats.meshCount, 1);
    assert.equal(stats.outlineSegmentsAdded, 1);
    assert.ok(Math.abs(stats.boundingSize[1] - 2.0) < 0.05);

    let inspectedMat: THREE.MeshStandardMaterial | null = null;
    gltf.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        inspectedMat = obj.material;
      }
    });
    assert.ok(inspectedMat, 'Expected MeshStandardMaterial on parsed GLB');
    assert.ok((inspectedMat as THREE.MeshStandardMaterial).roughness >= 0.6);
    assert.ok((inspectedMat as THREE.MeshStandardMaterial).metalness <= 0.15);

    // Re-running applyTaleorbitPbrStyle should be idempotent for outline helpers
    const secondStats = applyTaleorbitPbrStyle(gltf.scene, { addOutlines: true });
    assert.equal(secondStats.outlineSegmentsAdded, 0);
  } finally {
    manager.dispose();
  }
});

test('Track A: shot-justified postprocessing presets match scene narrative intent and respect global toggle', () => {
  assert.equal(Object.keys(SHOT_POST_PRESETS).length, 11);

  const s05 = getShotPostConfig(evaluateTimeline(910), DEFAULT_POSTPROCESSING_OVERRIDES);
  assert.equal(s05.bloomEnabled, true);
  assert.equal(s05.dofEnabled, false);

  const s07 = getShotPostConfig(evaluateTimeline(1225), DEFAULT_POSTPROCESSING_OVERRIDES);
  assert.equal(s07.bloomEnabled, true);
  assert.equal(s07.dofEnabled, true);
  assert.ok(s07.dofBokehScale > 1.5);

  const s01 = getShotPostConfig(evaluateTimeline(20), DEFAULT_POSTPROCESSING_OVERRIDES);
  assert.equal(s01.aoEnabled, true);
  assert.equal(s01.bloomEnabled, false);

  const disabled = getShotPostConfig(evaluateTimeline(910), {
    ...DEFAULT_POSTPROCESSING_OVERRIDES,
    enabled: false,
  });
  assert.equal(disabled.bloomEnabled, false);
  assert.equal(disabled.dofEnabled, false);
  assert.equal(disabled.aoEnabled, false);
  assert.equal(disabled.smaaEnabled, false);
});

test('Track F: QC checks detect missing textures/UVs and emit full 8-point checklist', () => {
  const cleanScene = new THREE.Scene();
  const pbr = createStylizedPbrMaps({ variant: 'weathered_stone' });
  const goodMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ map: pbr.albedoMap, roughnessMap: pbr.roughnessMap }),
  );
  goodMesh.name = 'GoodStone';
  cleanScene.add(goodMesh);

  const cleanReport = auditSceneTexturesAndMaterials(cleanScene);
  assert.equal(cleanReport.ok, true);
  assert.equal(cleanReport.defects.length, 0);
  assert.equal(cleanReport.inspectedTextures, 2);

  // Inject a broken texture (image: null) and a mesh without UV
  const brokenTex = new THREE.Texture();
  const noUvGeo = new THREE.BoxGeometry(1, 1, 1);
  noUvGeo.deleteAttribute('uv');
  const badMesh = new THREE.Mesh(
    noUvGeo,
    new THREE.MeshStandardMaterial({ map: brokenTex }),
  );
  badMesh.name = 'BrokenProp';
  cleanScene.add(badMesh);

  const badReport = auditSceneTexturesAndMaterials(cleanScene);
  assert.equal(badReport.ok, false);
  assert.ok(badReport.defects.some((d) => d.objectName === 'BrokenProp' && d.slot === 'map'));
  assert.ok(badReport.defects.some((d) => d.objectName === 'BrokenProp' && d.slot === 'geometry.uv'));

  pbr.dispose();
  brokenTex.dispose();

  const preflight = runPreflightQcAudit(null);
  assert.equal(preflight.ok, true);
  const rows = buildUnifiedQcChecklist({ preflight, exportResult: null });
  assert.equal(rows.length, 8);
  assert.equal(rows.find((r) => r.id === 'CONTINUITY')?.status, 'PASS');
  assert.equal(rows.find((r) => r.id === 'CAMERA_CLIPPING')?.status, 'PASS');
  assert.equal(rows.find((r) => r.id === 'BLACK_FRAMES')?.status, 'PENDING');
});
