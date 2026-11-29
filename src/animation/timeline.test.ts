import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DURATION_SEC,
  FPS,
  SCENES,
  SUBTITLE_CUES,
  TOTAL_FRAMES,
  evaluateTimeline,
  formatTimecode,
} from './timeline';
import { CHARACTER_BIBLE, ENVIRONMENT_BIBLE, PROP_BIBLE } from './continuity';

test('timeline covers full 73.09s / 2193 frames contiguously at 30 FPS', () => {
  assert.equal(FPS, 30);
  assert.equal(TOTAL_FRAMES, 2193);
  assert.equal(SCENES.length, 11);
  assert.equal(SCENES[0].startFrame, 0);
  assert.equal(SCENES[SCENES.length - 1].endFrame, TOTAL_FRAMES);

  for (let i = 1; i < SCENES.length; i++) {
    assert.equal(
      SCENES[i].startFrame,
      SCENES[i - 1].endFrame,
      `Scene ${SCENES[i].id} should start right at previous scene endFrame`,
    );
    assert.ok(SCENES[i].endFrame > SCENES[i].startFrame);
  }
});

test('subtitle cues are strictly ordered, non-overlapping, and inside duration', () => {
  assert.ok(SUBTITLE_CUES.length >= 20);
  for (let i = 0; i < SUBTITLE_CUES.length; i++) {
    const cue = SUBTITLE_CUES[i];
    assert.ok(cue.startSec >= 0);
    assert.ok(cue.endSec <= DURATION_SEC);
    assert.ok(cue.endSec > cue.startSec);
    assert.ok(cue.text.trim().length > 0);
    if (i > 0) {
      assert.ok(
        cue.startSec >= SUBTITLE_CUES[i - 1].endSec,
        `Subtitle cue ${cue.id} overlaps cue ${cue.id - 1}`,
      );
    }
  }
});

test('continuity bible locks CHAR-01 and ENV-01 across opening and return scenes', () => {
  const char01 = CHARACTER_BIBLE['CHAR-01'];
  assert.equal(char01.outlineColor, '#351f22');
  assert.deepEqual(char01.appearingScenes, ['01', '03', '09']);
  assert.equal(char01.lipSyncMode, 'NONE');

  const env01 = ENVIRONMENT_BIBLE.find((e) => e.id === 'ENV-01');
  assert.ok(env01);
  assert.ok(env01.appearingScenes.includes('01'));
  assert.ok(env01.appearingScenes.includes('03'));
  assert.ok(env01.appearingScenes.includes('09'));
  assert.ok(PROP_BIBLE.some((p) => p.id === 'PROP-03'));

  // Historical chronology check: April 1815 eruption precedes 1816 cold summer return
  const s05 = SCENES.find((s) => s.id === '05')!;
  const s09 = SCENES.find((s) => s.id === '09')!;
  assert.ok(s05.eraLabel.includes('1815'));
  assert.ok(s09.eraLabel.includes('1816'));
  assert.ok(s05.startFrame < s09.startFrame);
});

test('evaluateTimeline is deterministic and warm-to-cold in Scene 01', () => {
  const early = evaluateTimeline(15); // 0.5s warm summer planting
  const late = evaluateTimeline(255); // 8.5s June snow falling
  assert.equal(early.scene.id, '01');
  assert.equal(late.scene.id, '01');
  assert.ok(early.coldFactor < 0.1);
  assert.ok(late.coldFactor > 0.8);

  const end = evaluateTimeline(TOTAL_FRAMES - 1);
  assert.equal(end.scene.id, '11');
  assert.equal(formatTimecode(60.45), '01:00.45');
});
