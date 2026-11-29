import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExportFilename,
  buildExportRange,
  formatBytes,
  formatDurationEta,
  packFrameBatch,
  unpackFrameBatch,
} from './exportSpec';
import { FPS, TOTAL_FRAMES } from './timeline';

test('buildExportRange computes full film and single-scene ranges accurately', () => {
  const full = buildExportRange('full', '01');
  assert.equal(full.startFrame, 0);
  assert.equal(full.endFrame, TOTAL_FRAMES - 1);
  assert.equal(full.frameCount, TOTAL_FRAMES);
  assert.equal(full.startSec, 0);

  const scene5 = buildExportRange('scene', '05');
  assert.equal(scene5.startFrame, 807);
  assert.equal(scene5.endFrame, 1012);
  assert.equal(scene5.frameCount, 206);
  assert.equal(scene5.startSec, 807 / FPS);
  assert.equal(scene5.durationSec, 206 / FPS);
});

test('packFrameBatch and unpackFrameBatch round-trip binary frame payloads', () => {
  const frameA = new Uint8Array([0xff, 0xd8, 0x01, 0x02, 0xff, 0xd9]);
  const frameB = new Uint8Array([0xff, 0xd8, 0x09, 0x08, 0x07, 0xff, 0xd9]);

  const packed = packFrameBatch([
    { seqIndex: 0, bytes: frameA },
    { seqIndex: 1, bytes: frameB },
  ]);

  const unpacked = unpackFrameBatch(packed);
  assert.equal(unpacked.length, 2);
  assert.equal(unpacked[0].seqIndex, 0);
  assert.deepEqual(Array.from(unpacked[0].bytes), Array.from(frameA));
  assert.equal(unpacked[1].seqIndex, 1);
  assert.deepEqual(Array.from(unpacked[1].bytes), Array.from(frameB));
});

test('buildExportFilename and format helpers produce clean deterministic values', () => {
  assert.equal(
    buildExportFilename({
      scope: 'full',
      sceneId: '01',
      presetId: 'master_1080',
      includeSubtitles: true,
      includeLabels: true,
      includeAudio: true,
    }),
    'taleorbit_the_summer_that_never_came_1080x1920.mp4',
  );
  assert.equal(
    buildExportFilename({
      scope: 'scene',
      sceneId: '04',
      presetId: 'draft_720',
      includeSubtitles: true,
      includeLabels: false,
      includeAudio: true,
    }),
    'taleorbit_scene_04_720x1280.mp4',
  );

  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(5 * 1024 * 1024), '5.00 MB');
  assert.equal(formatDurationEta(42.2), '43s');
  assert.equal(formatDurationEta(125), '2m 05s');
});
