import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PREPARED_ART_DIRECTION,
  PREPARED_SCHEMA_VERSION,
  buildPreparedProjectDescriptor,
  buildPreparedReadiness,
  buildPreparedTimeline,
  evaluatePreparedLicenseGate,
  parseWavInfo,
  preparedFilename,
  validatePreparedManifest,
  type PreparedAsset,
  type PreparedManifest,
} from './preparedProject';

function originalAsset(overrides: Partial<PreparedAsset> = {}): PreparedAsset {
  return {
    id: 'PROP-01',
    name: 'Test cart',
    category: 'vehicles',
    file: 'assets/vehicles/PROP-01.glb',
    editable_source: null,
    format: 'glb',
    origin_type: 'original_modeled',
    creator: 'TALEORBIT test',
    source_url: null,
    license: 'original_project_asset',
    license_version: null,
    license_url: null,
    commercial_use: true,
    modification_allowed: true,
    attribution_required: false,
    attribution_text: null,
    raw_asset_redistribution: 'May be redistributed with the project.',
    status: 'ORIGINAL_READY',
    target_shots: ['SHOT-01'],
    dimensions_m: [1, 1, 1],
    forward_axis: '+Y',
    up_axis: '+Z',
    pivot_notes: 'origin at centre',
    modifications: [],
    evidence_file: null,
    notes: null,
    ...overrides,
  };
}

function externalAsset(overrides: Partial<PreparedAsset> = {}): PreparedAsset {
  return originalAsset({
    id: 'ENV-01',
    name: 'Test tree',
    category: 'nature',
    file: 'assets/nature/ENV-01.glb',
    origin_type: 'external_download',
    creator: 'Test creator',
    source_url: 'https://example.test/tree',
    license: 'CC BY 4.0',
    license_version: '4.0',
    license_url: 'https://creativecommons.org/licenses/by/4.0/',
    status: 'ATTRIBUTION_REQUIRED',
    attribution_required: true,
    attribution_text: 'Test creator, CC BY 4.0',
    raw_asset_redistribution: 'No redistribution of raw source files.',
    evidence_file: 'references/ENV-01_license.txt',
    target_shots: ['SHOT-02'],
    ...overrides,
  });
}

function manifest(assets: PreparedAsset[], projectId = 'TEST-PROJECT'): PreparedManifest {
  return {
    project_id: projectId,
    schema_version: PREPARED_SCHEMA_VERSION,
    art_direction: PREPARED_ART_DIRECTION,
    title: 'Test Prepared Project',
    assets,
  };
}

test('valid prepared manifest validates and builds a measured timeline', () => {
  const input = manifest([originalAsset(), externalAsset()]);
  const validation = validatePreparedManifest(input, {
    fileExists: () => true,
    knownShotIds: ['SHOT-01', 'SHOT-02'],
  });
  assert.equal(validation.ok, true);
  assert.equal(validation.issues.filter((issue) => issue.fatal).length, 0);
  assert.equal(validation.assets.length, 2);
  assert.equal(validation.assets[0].license.allowedForProduction, true);
  assert.equal(validation.assets[1].license.requiresAttribution, true);
  assert.match(validation.attributionMarkdown, /ENV-01/);
  assert.match(validation.attributionMarkdown, /Test creator, CC BY 4\.0/);

  const timeline = buildPreparedTimeline({
    manifest: input,
    durationSec: 12,
    durationSource: 'measured_audio',
    scriptText: 'First sentence. Second sentence.',
    sentenceTimes: [
      { id: 1, text: 'First sentence.', startSec: 0, endSec: 5 },
      { id: 2, text: 'Second sentence.', startSec: 5, endSec: 12 },
    ],
    shotTimes: [
      { id: 'SHOT-01', startSec: 0, endSec: 6 },
      { id: 'SHOT-02', startSec: 6, endSec: 12 },
    ],
  });
  assert.equal(timeline.durationSec, 12);
  assert.equal(timeline.totalFrames, 360);
  assert.equal(timeline.scenes.length, 2);
  assert.deepEqual(timeline.sceneShots['01'], ['SHOT-01']);
  assert.deepEqual(timeline.sceneShots['02'], ['SHOT-02']);
  assert.equal(timeline.subtitleCues.length, 2);
  assert.equal(timeline.estimatedTiming, false);
  assert.equal(timeline.durationSource, 'measured_audio');

  const narration = { status: 'AVAILABLE' as const, scriptText: 'First sentence. Second sentence.' };
  const readiness = buildPreparedReadiness(validation, timeline, narration);
  assert.equal(readiness.readiness, 'READY_FOR_PRODUCTION');
});

test('duplicate asset IDs and path traversal are fatal manifest errors', () => {
  const duplicate = validatePreparedManifest(manifest([originalAsset(), originalAsset()]), {
    fileExists: () => true,
  });
  assert.equal(duplicate.ok, false);
  assert.ok(duplicate.issues.some((issue) => issue.code === 'DUPLICATE_ASSET_ID' && issue.fatal));

  const traversal = validatePreparedManifest(
    manifest([originalAsset({ file: '../outside.glb' })]),
    { fileExists: () => true },
  );
  assert.equal(traversal.ok, false);
  assert.ok(traversal.issues.some((issue) => issue.code === 'UNSAFE_PATH' && issue.fatal));
});

test('unsupported schema versions are rejected without silent migration', () => {
  const input = { ...manifest([originalAsset()]), schema_version: 2 };
  const validation = validatePreparedManifest(input, { fileExists: () => true });
  assert.equal(validation.ok, false);
  assert.ok(validation.issues.some((issue) => issue.code === 'UNSUPPORTED_SCHEMA_VERSION' && issue.fatal));
});

test('licence gate blocks unknown commercial use, modification without permission and unresolved statuses', () => {
  const unknownCommercial = evaluatePreparedLicenseGate(externalAsset({
    attribution_required: false,
    attribution_text: null,
    status: 'APPROVED_DIRECT',
    commercial_use: null,
  }));
  assert.equal(unknownCommercial.allowedForProduction, false);
  assert.match(unknownCommercial.reasons.join(' '), /Commercial use is not verified/);

  const modifyBlocked = evaluatePreparedLicenseGate(externalAsset({
    status: 'APPROVED_MODIFY',
    modification_allowed: false,
  }));
  assert.equal(modifyBlocked.allowedForProduction, false);
  assert.match(modifyBlocked.reasons.join(' '), /APPROVED_MODIFY requires modification_allowed/);

  for (const status of ['REVIEW_REQUIRED', 'REJECTED', 'UNKNOWN'] as const) {
    const gate = evaluatePreparedLicenseGate(externalAsset({ status }));
    assert.equal(gate.allowedForProduction, false, status);
  }

  const missingAttribution = evaluatePreparedLicenseGate(externalAsset({ attribution_text: null }));
  assert.equal(missingAttribution.allowedForProduction, false);
  assert.match(missingAttribution.reasons.join(' '), /needs exact attribution wording/);
});

test('targeted missing files and unsupported formats block readiness', () => {
  const asset = externalAsset();
  const validation = validatePreparedManifest(manifest([asset]), {
    fileExists: (relativePath) => relativePath !== asset.file,
    knownShotIds: ['SHOT-02'],
  });
  assert.equal(validation.assets[0].fileExists, false);
  assert.ok(validation.issues.some((issue) => issue.code === 'MISSING_ASSET_FILE'));

  const timeline = buildPreparedTimeline({ manifest: manifest([asset]), durationSec: 10, scriptText: 'Hello.' });
  const readiness = buildPreparedReadiness(validation, timeline, {
    status: 'AVAILABLE',
    scriptText: 'Hello.',
  });
  assert.equal(readiness.readiness, 'BLOCKED');
  assert.ok(readiness.blockingReasons.some((reason) => reason.includes('file is missing')));
});

test('script-only projects are clearly estimated, not treated as measured narration', () => {
  const timeline = buildPreparedTimeline({
    manifest: manifest([originalAsset({ target_shots: [] })]),
    durationSec: null,
    scriptText: 'One sentence. Two sentences. Three sentences.',
  });
  assert.equal(timeline.durationSource, 'estimated_script');
  assert.equal(timeline.captionTimingSource, 'estimated_from_script');
  assert.equal(timeline.estimatedTiming, true);
  assert.ok(timeline.timingWarnings.length > 0);
});

test('WAV metadata is measured from the file header', () => {
  const sampleRate = 8_000;
  const seconds = 2;
  const samples = sampleRate * seconds;
  const dataBytes = samples * 2;
  const buffer = Buffer.alloc(44 + dataBytes);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataBytes, 40);
  const info = parseWavInfo(buffer);
  assert.ok(info);
  assert.equal(info.sampleRate, sampleRate);
  assert.equal(info.channels, 1);
  assert.equal(info.bitsPerSample, 16);
  assert.ok(Math.abs(info.durationSec - 2) < 0.001);
});

test('prepared descriptor keeps stable project id, narration cue and scenes', () => {
  const input = manifest([originalAsset()]);
  const validation = validatePreparedManifest(input, { fileExists: () => true, knownShotIds: ['SHOT-01'] });
  const timeline = buildPreparedTimeline({
    manifest: input,
    durationSec: 10,
    durationSource: 'measured_audio',
    scriptText: 'Hello world.',
    shotTimes: [{ id: 'SHOT-01', startSec: 0, endSec: 10 }],
  });
  const narration = {
    status: 'AVAILABLE' as const,
    path: 'narration/voiceover.wav',
    durationSec: 10,
    durationSource: 'measured_wav' as const,
    format: 'wav',
    sampleRate: 48_000,
    channels: 2,
    bitsPerSample: 16,
    scriptPath: 'narration/script.txt',
    scriptText: 'Hello world.',
    sentenceTimesPath: null,
    sentenceTimingEstimated: true,
  };
  const readiness = buildPreparedReadiness(validation, timeline, narration);
  const detail = {
    projectId: input.project_id,
    title: input.title || input.project_id,
    manifest: input,
    timeline,
    narration,
    validation: readiness,
    runtimeAssets: [],
    attributionMarkdown: readiness.attributionMarkdown,
    licensesMarkdown: null,
    handoffMarkdown: null,
    factMapMarkdown: null,
    sourceListMarkdown: null,
    sceneLayout: null,
    files: [],
    importedAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    sourceLabel: 'test',
  };
  const descriptor = buildPreparedProjectDescriptor(detail);
  assert.equal(descriptor.id, 'prepared_TEST-PROJECT');
  assert.equal(descriptor.scenes.length, 1);
  assert.match(descriptor.audioSrc || '', /\/prepared-projects\/TEST-PROJECT\/narration/);
  assert.equal(descriptor.audioCues[0].sourceKind, 'FILE');
  assert.equal(descriptor.audioCues[0].endSec, 10);
  assert.equal(preparedFilename('A / B: C'), 'A_B_C_TALEORBIT.mp4');
});
