import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CANONICAL_AUDIO_CUES,
  buildAudioMixReport,
  computeCueEnvelope,
  encodeStereoWav,
  isNarrationSpeakingAt,
  renderProceduralMixToPcm,
  type AudioCue,
} from './audioPlan';
import {
  PROP_BIBLE,
  resolveDeclaredRuntimeState,
  runContinuityAudit,
  type PropId,
} from './continuity';
import { validateMp4ResponsePayload } from './mp4Validation';
import {
  ASSET_MANIFEST,
  FACT_MAP,
  buildAssetManifestJson,
  formatFactMapMarkdown,
  validateProvenanceCompleteness,
} from './provenance';
import {
  QUALITY_PROFILES,
  classifyGlRendererString,
  resolvePreviewRenderDimensions,
} from './qualityProfiles';
import {
  ART_DIRECTION_PROFILES,
  SHOT_DESIGN_PLAN,
  auditShotVariety,
  formatDesignDecisionsMarkdown,
} from './shotDesign';
import { DURATION_SEC, SCENES, SUBTITLE_CUES, generateTimelineMarkdown } from './timeline';

test('P0 audioPlan: canonical manifest includes all 5 track types and valid bounds', () => {
  const trackTypes = new Set(CANONICAL_AUDIO_CUES.map((c) => c.trackType));
  assert.ok(trackTypes.has('NARRATION'));
  assert.ok(trackTypes.has('MUSIC'));
  assert.ok(trackTypes.has('AMBIENCE'));
  assert.ok(trackTypes.has('FOLEY'));
  assert.ok(trackTypes.has('SFX'));

  for (const cue of CANONICAL_AUDIO_CUES) {
    assert.ok(cue.startSec >= 0);
    assert.ok(cue.endSec > cue.startSec);
    assert.ok(cue.endSec <= DURATION_SEC + 0.05);
    assert.ok(cue.gain > 0 && cue.gain <= 1.0);
  }
});

test('P0 audioPlan: short test composition synthesizes deterministic ducked stereo WAV under -1 dBFS', () => {
  const testCues: AudioCue[] = [
    {
      id: 'NAR-TEST',
      trackType: 'NARRATION',
      label: 'Test Narration',
      sceneIds: ['01'],
      startSec: 0,
      endSec: 2.0,
      startFrame: 0,
      endFrame: 60,
      sourceKind: 'FILE',
      assetPath: '/assets/test.mp3',
      gain: 1.0,
      fadeInSec: 0.02,
      fadeOutSec: 0.05,
      pan: 0,
      duckUnderNarration: 0,
      notes: 'test',
    },
    {
      id: 'MUS-TEST',
      trackType: 'MUSIC',
      label: 'Test Pad',
      sceneIds: ['01'],
      startSec: 0,
      endSec: 2.0,
      startFrame: 0,
      endFrame: 60,
      sourceKind: 'PROCEDURAL',
      generator: 'pad_d_minor',
      gain: 0.4,
      fadeInSec: 0.1,
      fadeOutSec: 0.1,
      pan: 0,
      duckUnderNarration: 0.5,
      notes: 'test pad',
    },
    {
      id: 'AMB-TEST',
      trackType: 'AMBIENCE',
      label: 'Test Wind',
      sceneIds: ['01'],
      startSec: 0,
      endSec: 2.0,
      startFrame: 0,
      endFrame: 60,
      sourceKind: 'PROCEDURAL',
      generator: 'cold_wind',
      gain: 0.35,
      fadeInSec: 0.1,
      fadeOutSec: 0.1,
      pan: -0.25,
      duckUnderNarration: 0.4,
      notes: 'test ambience',
    },
    {
      id: 'SFX-TEST',
      trackType: 'SFX',
      label: 'Test Chime',
      sceneIds: ['01'],
      startSec: 0.5,
      endSec: 1.6,
      startFrame: 15,
      endFrame: 48,
      sourceKind: 'PROCEDURAL',
      generator: 'crystal_chime',
      gain: 0.5,
      fadeInSec: 0.05,
      fadeOutSec: 0.2,
      pan: 0.25,
      duckUnderNarration: 0.3,
      notes: 'test sfx',
    },
  ];

  const pcmA = renderProceduralMixToPcm(testCues, 0, 2.0, 22050);
  const pcmB = renderProceduralMixToPcm(testCues, 0, 2.0, 22050);
  assert.equal(pcmA.samplesLeft.length, 44100);
  assert.deepEqual(Array.from(pcmA.includedCueIds), ['MUS-TEST', 'AMB-TEST', 'SFX-TEST']);
  assert.ok(pcmA.rmsDb > -60, `Expected non-silent RMS, got ${pcmA.rmsDb}`);

  // Deterministic across repeated runs
  assert.equal(pcmA.samplesLeft[12000], pcmB.samplesLeft[12000]);
  assert.equal(pcmA.samplesRight[12000], pcmB.samplesRight[12000]);

  // Peak limiter ceiling (-1.0 dBFS ~ 0.89125)
  for (let i = 0; i < pcmA.samplesLeft.length; i++) {
    assert.ok(Math.abs(pcmA.samplesLeft[i]) <= 0.8913);
    assert.ok(Math.abs(pcmA.samplesRight[i]) <= 0.8913);
  }

  // WAV RIFF header verification
  const wav = encodeStereoWav(pcmA);
  const header = String.fromCharCode(wav[0], wav[1], wav[2], wav[3]);
  const waveTag = String.fromCharCode(wav[8], wav[9], wav[10], wav[11]);
  assert.equal(header, 'RIFF');
  assert.equal(waveTag, 'WAVE');
  assert.equal(wav.byteLength, 44 + pcmA.samplesLeft.length * 4);

  const report = buildAudioMixReport(testCues, {
    startSec: 0,
    durationSec: 2.0,
    includeAudio: true,
    narrationFileExists: true,
    renderedBed: pcmA,
  });
  assert.equal(report.narrationIncluded, true);
  assert.equal(report.proceduralBedIncluded, true);
  assert.equal(report.missingPlannedTracks.length, 0);
  assert.equal(report.includedCueCount, 4);
});

test('P0 audioPlan: narration ducking helper and cue envelope behave accurately', () => {
  const firstCue = SUBTITLE_CUES[0];
  assert.equal(isNarrationSpeakingAt((firstCue.startSec + firstCue.endSec) / 2), true);
  assert.equal(isNarrationSpeakingAt(DURATION_SEC + 2), false);

  const cue = CANONICAL_AUDIO_CUES.find((c) => c.id === 'AMB-01')!;
  assert.equal(computeCueEnvelope(cue, cue.startSec + cue.fadeInSec * 0.5).toFixed(2), '0.50');
  assert.equal(computeCueEnvelope(cue, cue.startSec + 1.5), 1);
  assert.equal(computeCueEnvelope(cue, cue.endSec + 0.1), 0);
});

test('P0 mp4Validation: blocks HTTP 200 HTML Cookie check, JSON, and truncated files; accepts ftyp MP4', () => {
  const htmlBytes = new TextEncoder().encode(
    '<!doctype html><html><head><title>Cookie check</title></head><body>Redirecting...</body></html>',
  );
  const htmlCheck = validateMp4ResponsePayload({
    status: 200,
    contentType: 'text/html; charset=utf-8',
    bytes: htmlBytes,
    minBytes: 16,
  });
  assert.equal(htmlCheck.ok, false);
  if (!htmlCheck.ok) assert.equal(htmlCheck.detectedKind, 'html_interstitial');

  const jsonBytes = new TextEncoder().encode('{"error":"session expired"}');
  const jsonCheck = validateMp4ResponsePayload({
    status: 200,
    contentType: 'application/json',
    bytes: jsonBytes,
    minBytes: 16,
  });
  assert.equal(jsonCheck.ok, false);
  if (!jsonCheck.ok) assert.equal(jsonCheck.detectedKind, 'json_error');

  const tinyBytes = new Uint8Array([0, 0, 0, 20, 0x66, 0x74, 0x79, 0x70]);
  const tinyCheck = validateMp4ResponsePayload({
    status: 200,
    contentType: 'video/mp4',
    bytes: tinyBytes,
    minBytes: 1024,
  });
  assert.equal(tinyCheck.ok, false);
  if (!tinyCheck.ok) assert.equal(tinyCheck.detectedKind, 'empty_or_truncated');

  // Construct valid ISO BMFF ftyp box (20 bytes header + 2048 payload)
  const valid = new Uint8Array(2068);
  const view = new DataView(valid.buffer);
  view.setUint32(0, 20, false); // ftyp box size
  valid.set([0x66, 0x74, 0x79, 0x70], 4); // 'ftyp'
  valid.set([0x69, 0x73, 0x6f, 0x6d], 8); // 'isom'
  const okCheck = validateMp4ResponsePayload({
    status: 200,
    contentType: 'video/mp4',
    bytes: valid,
    minBytes: 1024,
  });
  assert.equal(okCheck.ok, true);
  if (okCheck.ok) assert.equal(okCheck.majorBrand, 'isom');
});

test('P1 continuity: PROP-01 passes in Scenes 01, 03, 09 and fails loudly when omitted', () => {
  const passReport = runContinuityAudit(SCENES, resolveDeclaredRuntimeState);
  assert.equal(passReport.ok, true, `Unexpected continuity errors: ${passReport.errors.join('; ')}`);

  const prop01 = PROP_BIBLE.find((p) => p.id === 'PROP-01')!;
  assert.deepEqual(prop01.appearingScenes, ['01', '03', '09']);

  // Negative check: simulate regression where PROP-01 disappears in Scene 03 and Scene 09
  const brokenResolver = (sceneId: (typeof SCENES)[number]['id'], p: number) => {
    const res = resolveDeclaredRuntimeState(sceneId, p);
    if (sceneId === '03' || sceneId === '09') {
      const nextProps: Partial<Record<PropId, { visible: boolean; state: string }>> = {
        ...res.props,
      };
      delete nextProps['PROP-01'];
      return { ...res, props: nextProps };
    }
    return res;
  };
  const failReport = runContinuityAudit(SCENES, brokenResolver);
  assert.equal(failReport.ok, false);
  assert.ok(failReport.errors.some((e) => e.includes('PROP-01') && e.includes('Scene 03')));
  assert.ok(failReport.errors.some((e) => e.includes('PROP-01') && e.includes('Scene 09')));
});

test('P1 qualityProfiles: separates preview_fast from final_master and detects SwiftShader', () => {
  assert.equal(QUALITY_PROFILES.final_master.antialias, true);
  assert.equal(QUALITY_PROFILES.final_master.shadowMapEnabled, true);
  assert.equal(classifyGlRendererString('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))'), 'software_gl');
  assert.equal(classifyGlRendererString('ANGLE (NVIDIA, NVIDIA GeForce RTX 4080)'), 'hardware_webgl');

  const swPreview = resolvePreviewRenderDimensions('software_gl');
  assert.equal(swPreview.antialias, false);
  assert.equal(swPreview.shadowMapEnabled, false);

  const hwPreview = resolvePreviewRenderDimensions('hardware_webgl');
  assert.equal(hwPreview.antialias, true);
  assert.equal(hwPreview.shadowMapEnabled, true);
});

test('P1 provenance: FACT_MAP covers all subtitle cues and scenes with verified URLs', () => {
  const audit = validateProvenanceCompleteness();
  assert.equal(audit.ok, true, `Provenance gaps: ${JSON.stringify(audit)}`);
  assert.ok(ASSET_MANIFEST.some((a) => a.origin === 'USER_PROVIDED'));
  assert.ok(ASSET_MANIFEST.some((a) => a.origin === 'EXTERNAL'));
  assert.ok(formatFactMapMarkdown(FACT_MAP).includes('https://www.nps.gov/'));
  assert.ok(buildAssetManifestJson(ASSET_MANIFEST).includes('ASSET-AUDIO-01'));
});

test('P2 shotDesign & timeline markdown: covers all 11 scenes cleanly without duplicate consecutive framing', () => {
  assert.equal(SHOT_DESIGN_PLAN.length, 11);
  assert.ok(ART_DIRECTION_PROFILES.CINEMATIC_MYSTERY);
  assert.ok(ART_DIRECTION_PROFILES.LARGE_SCALE_ACTION);
  assert.ok(ART_DIRECTION_PROFILES.ENGINEERING_EXPLAINER);

  const variety = auditShotVariety(SHOT_DESIGN_PLAN);
  assert.equal(variety.ok, true, `Shot variety warnings: ${variety.consecutiveFramingWarnings.join('; ')}`);

  const md = generateTimelineMarkdown();
  assert.ok(md.includes('73.090563s') && md.includes('2193 frames'));
  assert.ok(md.includes('| 11 |'));
  assert.ok(formatDesignDecisionsMarkdown(SHOT_DESIGN_PLAN).includes('CINEMATIC_MYSTERY'));
});
