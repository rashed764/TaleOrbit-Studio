import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  buildAudioMixReport,
  encodeStereoWav,
  renderProceduralMixToPcm,
} from '../../audioPlan';
import { buildExportFilename, buildExportRange } from '../../exportSpec';
import {
  MOLASSES_DEBRIS_COUNT,
  MOLASSES_DEBRIS_END_FRAME,
  MOLASSES_DEBRIS_START_FRAME,
  MOLASSES_PHYSICS_SEED,
  PHYSICS_TIMESTEP,
  bakeMolassesRuptureWithRapier,
  buildAnalyticalMolassesDebris,
  sampleBakedEjecta,
} from '../../physicsSim';
import { validateProvenanceCompleteness } from '../../provenance';
import {
  MOLASSES_AUDIO_CUES,
  isMolassesNarrationSpeakingAt,
} from './audioPlan';
import {
  MOLASSES_CAMERA_COLLIDERS,
  MOLASSES_CAMERA_TRACKS,
  auditMolassesCameraClipping,
  evaluateMolassesCameraChoreography,
} from './cameraChoreography';
import { computeActorScreenPlacement } from './compositor2d';
import {
  MOLASSES_CHARACTER_BIBLE,
  MOLASSES_PROP_BIBLE,
  resolveMolassesRuntimeState,
  runMolassesContinuityAudit,
} from './continuity';
import { MOLASSES_POST_PRESETS } from './postprocessing';
import {
  MOLASSES_ASSET_MANIFEST,
  MOLASSES_FACT_MAP,
  formatMolassesFactMapMarkdown,
} from './provenance';
import {
  MOLASSES_SHOT_DESIGN_PLAN,
  auditMolassesShotVariety,
} from './shotDesign';
import {
  MOLASSES_DURATION_SEC,
  MOLASSES_FPS,
  MOLASSES_SCENES,
  MOLASSES_SUBTITLE_CUES,
  MOLASSES_TOTAL_FRAMES,
  evaluateMolassesTimeline,
  generateMolassesTimelineMarkdown,
} from './timeline';

test('molasses1919 timeline covers 2,270 contiguous frames matching 75.650563s audio', () => {
  assert.equal(MOLASSES_FPS, 30);
  assert.equal(MOLASSES_TOTAL_FRAMES, 2270);
  assert.equal(MOLASSES_SCENES.length, 11);
  assert.equal(MOLASSES_SCENES[0].startFrame, 0);
  assert.equal(MOLASSES_SCENES[MOLASSES_SCENES.length - 1].endFrame, MOLASSES_TOTAL_FRAMES);

  for (let i = 1; i < MOLASSES_SCENES.length; i++) {
    assert.equal(
      MOLASSES_SCENES[i].startFrame,
      MOLASSES_SCENES[i - 1].endFrame,
      `Gap/overlap between scenes ${MOLASSES_SCENES[i - 1].id} and ${MOLASSES_SCENES[i].id}`,
    );
  }

  assert.equal(MOLASSES_SUBTITLE_CUES.length, 22);
  for (let i = 1; i < MOLASSES_SUBTITLE_CUES.length; i++) {
    assert.ok(
      MOLASSES_SUBTITLE_CUES[i].startSec >= MOLASSES_SUBTITLE_CUES[i - 1].endSec,
      `Overlapping subtitle cues ${MOLASSES_SUBTITLE_CUES[i - 1].id} -> ${MOLASSES_SUBTITLE_CUES[i].id}`,
    );
  }

  const md = generateMolassesTimelineMarkdown();
  assert.ok(md.includes('2270 frames'));
  assert.ok(md.includes('75.650563s'));
});

test('molasses1919 continuity, provenance, and shot variety pass all checks', () => {
  const cont = runMolassesContinuityAudit(MOLASSES_SCENES, resolveMolassesRuntimeState);
  assert.equal(cont.ok, true, `Continuity errors: ${cont.errors.join('; ')}`);

  assert.equal(Object.keys(MOLASSES_CHARACTER_BIBLE).length, 3);
  for (const ch of Object.values(MOLASSES_CHARACTER_BIBLE)) {
    assert.equal(ch.outlineColor, '#351f22');
    assert.equal(ch.lipSyncMode, 'NONE');
  }
  assert.equal(MOLASSES_PROP_BIBLE.length, 5);

  const prov = validateProvenanceCompleteness(
    MOLASSES_SCENES,
    MOLASSES_SUBTITLE_CUES,
    MOLASSES_FACT_MAP,
  );
  assert.equal(prov.ok, true, `Provenance gaps: ${JSON.stringify(prov)}`);
  assert.ok(formatMolassesFactMapMarkdown().includes('Hugh W. Ogden'));
  assert.ok(MOLASSES_ASSET_MANIFEST.some((a) => a.origin === 'USER_PROVIDED'));

  const variety = auditMolassesShotVariety(MOLASSES_SHOT_DESIGN_PLAN);
  assert.equal(variety.ok, true, `Shot warnings: ${variety.consecutiveFramingWarnings.join('; ')}`);
  assert.equal(Object.keys(MOLASSES_POST_PRESETS).length, 11);
});

test('molasses1919 camera choreography passes 2,270-frame clipping audit cleanly', () => {
  assert.equal(Object.keys(MOLASSES_CAMERA_TRACKS).length, 11);
  const clip = auditMolassesCameraClipping(MOLASSES_CAMERA_COLLIDERS, 0.25);
  assert.equal(clip.totalFramesChecked, MOLASSES_TOTAL_FRAMES);
  assert.equal(clip.ok, true, `Camera collisions: ${JSON.stringify(clip.collisions[0])}`);
  assert.ok(clip.minClearanceMeters >= 0.25);

  const pos = new THREE.Vector3();
  const target = new THREE.Vector3();
  const ev = evaluateMolassesTimeline(915);
  const lens = evaluateMolassesCameraChoreography(ev, pos, target);
  assert.equal(lens.sceneId, '05');
  assert.ok(Number.isFinite(pos.x) && Number.isFinite(pos.y) && Number.isFinite(pos.z));
});

test('molasses1919 Rapier3D tank rupture debris bake is deterministic and collides above ground', async () => {
  const bakeA = await bakeMolassesRuptureWithRapier(MOLASSES_PHYSICS_SEED);
  const bakeB = await bakeMolassesRuptureWithRapier(MOLASSES_PHYSICS_SEED);

  assert.equal(bakeA.engine, 'rapier3d-compat');
  assert.equal(bakeA.timestepSec, PHYSICS_TIMESTEP);
  assert.equal(bakeA.bodyCount, MOLASSES_DEBRIS_COUNT);
  assert.equal(bakeA.startFrame, MOLASSES_DEBRIS_START_FRAME);
  assert.deepEqual(Array.from(bakeA.transforms), Array.from(bakeB.transforms));

  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  let midActive = 0;
  for (let b = 0; b < MOLASSES_DEBRIS_COUNT; b++) {
    for (let f = MOLASSES_DEBRIS_START_FRAME; f < MOLASSES_DEBRIS_END_FRAME; f++) {
      if (sampleBakedEjecta(bakeA, b, f, pos, quat)) {
        if (f === MOLASSES_DEBRIS_START_FRAME + 35) midActive++;
        assert.ok(pos.y >= 0, `Debris ${b} penetrated Commercial St below y=0 at frame ${f}: ${pos.y}`);
      }
    }
  }
  assert.ok(midActive >= 20, `Expected >=20 active steel debris fragments mid-rupture, got ${midActive}`);

  const fallback = buildAnalyticalMolassesDebris(MOLASSES_PHYSICS_SEED);
  assert.equal(fallback.engine, 'analytical_ballistic_fallback');
});

test('molasses1919 procedural 5-track audio mix synthesizes cleanly under -1 dBFS', () => {
  const trackTypes = new Set(MOLASSES_AUDIO_CUES.map((c) => c.trackType));
  assert.ok(trackTypes.has('NARRATION'));
  assert.ok(trackTypes.has('MUSIC'));
  assert.ok(trackTypes.has('AMBIENCE'));
  assert.ok(trackTypes.has('FOLEY'));
  assert.ok(trackTypes.has('SFX'));

  // Synthesize rupture + surge window (29s..36s)
  const pcm = renderProceduralMixToPcm(
    MOLASSES_AUDIO_CUES,
    29.0,
    7.0,
    22050,
    isMolassesNarrationSpeakingAt,
  );
  assert.ok(pcm.rmsDb > -60, `Expected active audio bed during rupture window, got ${pcm.rmsDb}`);
  for (let i = 0; i < pcm.samplesLeft.length; i++) {
    assert.ok(Math.abs(pcm.samplesLeft[i]) <= 0.8913);
    assert.ok(Math.abs(pcm.samplesRight[i]) <= 0.8913);
  }

  const wav = encodeStereoWav(pcm);
  assert.equal(String.fromCharCode(wav[0], wav[1], wav[2], wav[3]), 'RIFF');

  const report = buildAudioMixReport(MOLASSES_AUDIO_CUES, {
    startSec: 0,
    durationSec: MOLASSES_DURATION_SEC,
    includeAudio: true,
    narrationFileExists: true,
    renderedBed: pcm,
    narrationSourcePath: 'public/assets/aistudio/ElevenLabs_2026-11-29T17_26_53_Mark_-_Natural_Conversations_pvc_s50_sim75_v4_0802db26.mp3',
  });
  assert.equal(report.missingPlannedTracks.length, 0);
  assert.equal(report.narrationIncluded, true);
});

test('molasses1919 exportSpec resolves 2,270 frames and target filename cleanly', () => {
  const proj = {
    id: 'molasses_1919',
    fps: MOLASSES_FPS,
    scenes: MOLASSES_SCENES,
    totalFrames: MOLASSES_TOTAL_FRAMES,
  };
  const range = buildExportRange('full', '01', proj);
  assert.equal(range.frameCount, 2270);
  assert.equal(range.endFrame, 2269);

  const filename = buildExportFilename(
    {
      scope: 'full',
      sceneId: '01',
      presetId: 'master_1080',
      includeSubtitles: true,
      includeLabels: true,
      includeAudio: true,
    },
    proj,
  );
  assert.equal(filename, 'The_Day_Boston_Drowned_in_Molasses_TALEORBIT_v2.mp4');
});

test('molasses1919 Scene 08 rescuer CHAR-03 and pedestrian CHAR-01 remain visible above waterline at 51.73s', () => {
  const camera = new THREE.PerspectiveCamera(48, 1080 / 1920, 0.1, 260);
  const target = new THREE.Vector3();

  // Check exact reported timestamp 51.73s (frame 1552) and full Scene 08 span
  for (const frame of [1508, 1552, 1600, 1676]) {
    const ev = evaluateMolassesTimeline(frame);
    const lens = evaluateMolassesCameraChoreography(ev, camera.position, target);
    camera.fov = lens.fovDeg;
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    camera.updateMatrixWorld();

    const wade = Math.sin(ev.timeSec * 1.4) * 0.12;
    const rescuerPos = new THREE.Vector3(0.32 + wade * 0.3, 0.04, 4.75 - ev.sceneProgress * 0.45);
    const pedPos = new THREE.Vector3(-0.95, 0.04, 3.8);

    for (const worldPos of [rescuerPos, pedPos]) {
      const placement = computeActorScreenPlacement(
        { worldPos, submergedMeters: 0.82, anchorMode: 'waist_at_waterline' },
        camera,
        camera.position.distanceTo(worldPos),
      );
      assert.ok(placement, `Actor missing from frustum at frame ${frame}`);
      assert.ok(placement.waterlineScreenY !== null && placement.clipBottomY !== null);
      assert.ok(
        placement.screenY < placement.clipBottomY,
        `Actor waist (${placement.screenY}) must sit above clipBottomY (${placement.clipBottomY}) at frame ${frame}`,
      );
      const topOfHeadY = placement.screenY - 148 * placement.scale;
      assert.ok(topOfHeadY > 0 && topOfHeadY < placement.clipBottomY);
      assert.ok(placement.screenX > 100 && placement.screenX < 980);
    }
  }
});
