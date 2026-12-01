import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import {
  buildAudioMixReport,
  encodeStereoWav,
  renderProceduralMixToPcm,
} from './audioPlan';
import { buildExportFilename } from './exportSpec';
import {
  LIGHTHOUSE_AUDIO_CUES,
  LIGHTHOUSE_DURATION_SEC,
  LIGHTHOUSE_FPS,
  LIGHTHOUSE_POST_PRESETS,
  LIGHTHOUSE_PROJECT_ID,
  LIGHTHOUSE_SENTENCE_TIMINGS,
  LIGHTHOUSE_SUBSHOTS,
  LIGHTHOUSE_TOTAL_FRAMES,
  auditLighthouseCameraClipping,
  evaluateLighthouseCamera,
  evaluateLighthouseSubShot,
  isCharacterQuoteActiveAt,
  isLighthouseNarrationSpeakingAt,
} from './lighthouseTimeline';
import { buildPreparedTimeline, parseShotTimesJson, parseSentenceTimesJson, parseWavInfo } from './preparedProject';

const PACKAGE_DIR = path.resolve(
  process.cwd(),
  'studio-data/prepared-projects/lighthouse-keeper-nobody-respected-cff30c7765/package',
);

test('Lighthouse timeline & 23 measured sentences align exactly to immutable 81.084082s voiceover', () => {
  assert.equal(LIGHTHOUSE_PROJECT_ID, 'LIGHTHOUSE-KEEPER-NOBODY-RESPECTED');
  assert.equal(LIGHTHOUSE_FPS, 30);
  assert.equal(LIGHTHOUSE_DURATION_SEC, 81.084082);
  assert.equal(LIGHTHOUSE_TOTAL_FRAMES, 2433);
  assert.equal(LIGHTHOUSE_SENTENCE_TIMINGS.length, 23);

  for (let i = 0; i < LIGHTHOUSE_SENTENCE_TIMINGS.length; i++) {
    const cur = LIGHTHOUSE_SENTENCE_TIMINGS[i];
    assert.ok(cur.endSec > cur.startSec, `Sentence ${cur.id} must have positive duration`);
    assert.ok(cur.endSec <= LIGHTHOUSE_DURATION_SEC, `Sentence ${cur.id} exceeds duration`);
    if (i > 0) {
      const prev = LIGHTHOUSE_SENTENCE_TIMINGS[i - 1];
      assert.ok(cur.startSec >= prev.endSec, `Sentence ${cur.id} overlaps sentence ${prev.id}`);
    }
  }

  assert.equal(isLighthouseNarrationSpeakingAt(0.2), true);
  assert.equal(isLighthouseNarrationSpeakingAt(2.85), false);
  assert.equal(isCharacterQuoteActiveAt(16.0), true);
  assert.equal(isCharacterQuoteActiveAt(13.2), false);
  assert.equal(isCharacterQuoteActiveAt(20.0), false);
});

test('All 19 Lighthouse sub-shots cover [0, 81.084s] continuously and pass camera clipping audit', () => {
  assert.equal(LIGHTHOUSE_SUBSHOTS.length, 19);
  assert.equal(LIGHTHOUSE_SUBSHOTS[0].startSec, 0);
  assert.ok(Math.abs(LIGHTHOUSE_SUBSHOTS[LIGHTHOUSE_SUBSHOTS.length - 1].endSec - LIGHTHOUSE_DURATION_SEC) < 0.01);

  for (let i = 1; i < LIGHTHOUSE_SUBSHOTS.length; i++) {
    assert.equal(
      LIGHTHOUSE_SUBSHOTS[i].startSec,
      LIGHTHOUSE_SUBSHOTS[i - 1].endSec,
      `Sub-shot gap/overlap at ${LIGHTHOUSE_SUBSHOTS[i].id}`,
    );
  }

  const clip = auditLighthouseCameraClipping(0.18);
  assert.equal(clip.ok, true, `Camera clipping detected: ${JSON.stringify(clip.collisions)}`);
  assert.equal(clip.totalFramesChecked, LIGHTHOUSE_TOTAL_FRAMES);

  const pos = new THREE.Vector3();
  const target = new THREE.Vector3();
  const lens = evaluateLighthouseCamera(
    {
      frame: 1720,
      timeSec: 1720 / 30,
      normalizedTotal: 1720 / 2432,
      sceneIndex: 5,
      sceneProgress: 0.4,
      subtitle: null,
      coldFactor: 0.5,
      scene: {
        id: '06',
        title: 'SHOT-06',
        startSec: 55.0,
        endSec: 62.2,
        startFrame: 1650,
        endFrame: 1865,
        envId: 'ENV-01',
        eraLabel: 'Prepared package',
        narrationSummary: '',
        visualAction: '',
        audioCue: '',
        cameraIntent: '',
      },
    },
    pos,
    target,
  );
  assert.equal(lens.sceneId, '06');
  assert.equal(evaluateLighthouseSubShot(57.33).spec.id, '06B_BEAM_WIDE_SWEEP');
  assert.equal(LIGHTHOUSE_POST_PRESETS['06'].bloomEnabled, true);
  assert.ok(LIGHTHOUSE_POST_PRESETS['06'].bloomIntensity >= 1.4);
});

test('Session 1 package files, 19 GLBs, 2 PBR textures, 3 HDRIs, 6 SFX, and voiceover.wav exist on disk', () => {
  const wavPath = path.join(PACKAGE_DIR, 'narration/voiceover.wav');
  assert.equal(fs.existsSync(wavPath), true);
  const wavInfo = parseWavInfo(fs.readFileSync(wavPath));
  assert.ok(wavInfo);
  assert.ok(Math.abs(wavInfo.durationSec - LIGHTHOUSE_DURATION_SEC) < 0.02);

  const manifest = JSON.parse(fs.readFileSync(path.join(PACKAGE_DIR, 'asset_manifest.json'), 'utf8')) as {
    assets: Array<{ id: string; file: string; format: string }>;
  };
  assert.ok(manifest.assets.length >= 21);
  for (const asset of manifest.assets) {
    assert.equal(fs.existsSync(path.join(PACKAGE_DIR, asset.file)), true, `Missing ${asset.file}`);
  }

  for (const hdri of [
    'assets/materials_textures/hdris/moonless_golf_1k.hdr',
    'assets/materials_textures/hdris/abandoned_slipway_1k.hdr',
    'assets/materials_textures/hdris/belfast_sunset_puresky_1k.hdr',
  ]) {
    assert.equal(fs.existsSync(path.join(PACKAGE_DIR, hdri)), true, `Missing HDRI ${hdri}`);
  }

  for (const cue of LIGHTHOUSE_AUDIO_CUES) {
    if (cue.sourceKind === 'FILE' && cue.assetPath) {
      assert.equal(fs.existsSync(path.join(PACKAGE_DIR, cue.assetPath)), true, `Missing audio ${cue.assetPath}`);
    }
  }

  const shotTimes = parseShotTimesJson(
    JSON.parse(fs.readFileSync(path.join(PACKAGE_DIR, 'project_notes/shot_times.json'), 'utf8')),
  );
  const sentenceTimes = parseSentenceTimesJson(
    JSON.parse(fs.readFileSync(path.join(PACKAGE_DIR, 'narration/sentence_times.json'), 'utf8')),
  );
  const fullTimeline = buildPreparedTimeline({
    manifest: manifest as never,
    durationSec: wavInfo.durationSec,
    durationSource: 'measured_audio',
    sentenceTimes,
    shotTimes,
  });
  assert.equal(fullTimeline.scenes.length, 8);
  assert.equal(fullTimeline.scenes[5].startSec, 55.0);
  assert.equal(fullTimeline.scenes[5].endSec, 62.2);
});

test('Lighthouse deterministic audio mix & export filename behave cleanly without clipping', () => {
  const pcm = renderProceduralMixToPcm(
    LIGHTHOUSE_AUDIO_CUES,
    0,
    LIGHTHOUSE_DURATION_SEC,
    22050,
    isLighthouseNarrationSpeakingAt,
  );
  assert.ok(pcm.includedCueIds.includes('MUS-LH-BEAM-DAWN'));
  assert.ok(pcm.includedCueIds.includes('FOL-LH-GEN-DIE'));
  assert.ok(pcm.includedCueIds.includes('FOL-LH-IGNITE'));
  assert.ok(pcm.peakBeforeLimiter > 0.01);

  const wav = encodeStereoWav(pcm);
  assert.equal(String.fromCharCode(wav[0], wav[1], wav[2], wav[3]), 'RIFF');

  const fileCueIds = LIGHTHOUSE_AUDIO_CUES.filter(
    (c) => c.sourceKind === 'FILE' && c.trackType !== 'NARRATION',
  ).map((c) => c.id);
  const report = buildAudioMixReport(LIGHTHOUSE_AUDIO_CUES, {
    startSec: 0,
    durationSec: LIGHTHOUSE_DURATION_SEC,
    includeAudio: true,
    narrationFileExists: true,
    renderedBed: pcm,
    narrationSourcePath: 'narration/voiceover.wav',
    includedFileCueIds: fileCueIds,
  });
  assert.equal(report.missingPlannedTracks.length, 0);
  assert.equal(report.includedCueCount, report.plannedCueCount);

  assert.equal(
    buildExportFilename(
      {
        scope: 'full',
        sceneId: '01',
        presetId: 'master_1080',
        includeSubtitles: true,
        includeLabels: false,
        includeAudio: true,
      },
      { defaultFilename: 'The_Lighthouse_Keeper_Nobody_Respected_TALEORBIT.mp4' },
    ),
    'The_Lighthouse_Keeper_Nobody_Respected_TALEORBIT.mp4',
  );
});
