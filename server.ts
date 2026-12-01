import express from 'express';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { createServer as createViteServer } from 'vite';
import {
  ACTIVE_PROJECT_ID,
  type StudioProjectId,
} from './src/animation/activeProject';
import {
  CANONICAL_AUDIO_CUES,
  buildAudioMixReport,
  encodeStereoWav,
  isNarrationSpeakingAt,
  renderProceduralMixToPcm,
  type AudioCue,
} from './src/animation/audioPlan';
import {
  LIGHTHOUSE_AUDIO_CUES,
  LIGHTHOUSE_PROJECT_ID,
  isLighthouseNarrationSpeakingAt,
} from './src/animation/lighthouseTimeline';
import { runContinuityAudit, type ContinuityAuditReport } from './src/animation/continuity';
import { unpackFrameBatch } from './src/animation/exportSpec';
import { validateMp4ResponsePayload } from './src/animation/mp4Validation';
import {
  ASSET_MANIFEST,
  FACT_MAP,
  buildAssetManifestJson,
  formatFactMapMarkdown,
} from './src/animation/provenance';
import type { PreflightQcSummary } from './src/animation/qcChecks';
import {
  PREPARED_ART_DIRECTION,
  isPreparedProjectUrlId,
  preparedFilename,
  preparedProjectIdFromUrlId,
  preparedTimelineMarkdown,
  type PreparedProjectDetail,
} from './src/animation/preparedProject';
import {
  PreparedProjectStoreError,
  preparedProjectStore,
} from './src/animation/preparedProjectStore';
import type { RendererDiagnostics } from './src/animation/qualityProfiles';
import { formatDesignDecisionsMarkdown } from './src/animation/shotDesign';
import {
  ProjectFileWriter,
  createProjectWriteRouter,
} from './src/animation/projectFileWriter';
import {
  DURATION_SEC,
  FPS,
  SCENES,
  TOTAL_FRAMES,
  generateTimelineMarkdown,
  type SceneDefinition,
} from './src/animation/timeline';

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.PORT || 3000);
const SUMMER_AUDIO_REL =
  'public/assets/aistudio/ElevenLabs_2026-11-29T14_26_16_Mark_-_Natural_Conversations_pvc_s50_sim75_v4_46c72851.mp3';

const SESSION_RE = /^[a-zA-Z0-9_-]{8,48}$/;
const SAFE_FILENAME_RE = /^[a-zA-Z0-9_.-]{4,100}$/;

interface ServerProjectConfig {
  projectId: string;
  projectTitle: string;
  /** Project-relative narration path recorded in diagnostics. */
  audioRel: string | null;
  /** Resolved absolute narration path used by FFmpeg. */
  audioPath: string | null;
  totalFrames: number;
  fps: number;
  durationSec: number;
  scenes: SceneDefinition[];
  audioCues: AudioCue[];
  isSpeakingFn: (timeSec: number) => boolean;
  defaultFilename: string;
  runContinuity: () => ContinuityAuditReport;
  factMapMd: () => string;
  assetManifestJson: () => string;
  designDecisionsMd: () => string;
  timelineMd: () => string;
  preparedDetail?: PreparedProjectDetail;
}

function resolveServerProjectConfig(rawProjectId?: string | null): ServerProjectConfig {
  const fallback: Exclude<StudioProjectId, 'empty_shell'> =
    ACTIVE_PROJECT_ID === 'empty_shell' ? 'summer_1816' : ACTIVE_PROJECT_ID;
  const resolved = rawProjectId === 'summer_1816' ? rawProjectId : fallback;
  void resolved;

  return {
    projectId: 'summer_1816',
    projectTitle: 'TALEORBIT — The Summer That Never Came',
    audioRel: SUMMER_AUDIO_REL,
    audioPath: path.resolve(process.cwd(), SUMMER_AUDIO_REL),
    totalFrames: TOTAL_FRAMES,
    fps: FPS,
    durationSec: DURATION_SEC,
    scenes: SCENES,
    audioCues: CANONICAL_AUDIO_CUES,
    isSpeakingFn: isNarrationSpeakingAt,
    defaultFilename: 'The_Summer_That_Never_Came_TALEORBIT_v2.mp4',
    runContinuity: () => runContinuityAudit(),
    factMapMd: () => formatFactMapMarkdown(FACT_MAP),
    assetManifestJson: () => buildAssetManifestJson(ASSET_MANIFEST),
    designDecisionsMd: () => formatDesignDecisionsMarkdown(),
    timelineMd: () => generateTimelineMarkdown(),
  };
}

function preparedContinuityReport(detail: PreparedProjectDetail): ContinuityAuditReport {
  const errors = detail.validation.issues
    .filter((issue) => issue.severity === 'error')
    .map((issue) => `${issue.code}: ${issue.message}`);
  return {
    ok: detail.validation.readiness !== 'BLOCKED',
    errorCount: errors.length,
    warningCount: detail.validation.warnings.length,
    errors,
    warnings: detail.validation.warnings,
    checks: [],
  };
}

/**
 * Resolves both the legacy hardcoded projects and file-backed prepared
 * projects. Prepared projects are read from the store and refuse production
 * when the licence gate marks the package BLOCKED.
 */
async function resolveServerProjectConfigAsync(
  rawProjectId?: string | null,
): Promise<ServerProjectConfig> {
  if (rawProjectId && isPreparedProjectUrlId(rawProjectId)) {
    const storeId = preparedProjectIdFromUrlId(rawProjectId);
    if (!storeId) throw new PreparedProjectStoreError('INVALID_PROJECT_ID', 'Invalid prepared project ID.');
    const detail = await preparedProjectStore.getProject(storeId);
    if (!detail) {
      throw new PreparedProjectStoreError('PROJECT_NOT_FOUND', 'Prepared project was not found.');
    }
    if (detail.validation.readiness === 'BLOCKED') {
      throw new PreparedProjectStoreError(
        'PROJECT_BLOCKED',
        `Prepared project is BLOCKED and cannot render: ${detail.validation.blockingReasons.join('; ')}`,
      );
    }
    const narrationPath = detail.narration.path
      ? await preparedProjectStore.getNarrationPath(storeId)
      : null;
    const designFallback = [
      `# ${detail.title} — prepared production handoff`,
      '',
      `Art direction: ${PREPARED_ART_DIRECTION}.`,
      detail.handoffMarkdown
        ? ''
        : 'No SESSION_HANDOFF.md was supplied by Session 1. Verify scene intent before publishing.',
      '',
      detail.handoffMarkdown ?? '',
    ].join('\n');
    const isLighthouse = detail.projectId === LIGHTHOUSE_PROJECT_ID;
    return {
      projectId: rawProjectId,
      projectTitle: detail.title,
      audioRel: detail.narration.path,
      audioPath: narrationPath,
      totalFrames: detail.timeline.totalFrames,
      fps: detail.timeline.fps,
      durationSec: detail.timeline.durationSec,
      scenes: detail.timeline.scenes,
      audioCues: isLighthouse ? LIGHTHOUSE_AUDIO_CUES : [],
      isSpeakingFn: isLighthouse ? isLighthouseNarrationSpeakingAt : () => false,
      defaultFilename: preparedFilename(detail.title),
      runContinuity: () => preparedContinuityReport(detail),
      factMapMd: () =>
        detail.factMapMarkdown
        ?? '# Fact map\n\nNo RESEARCH_FACT_MAP.md was supplied by Session 1.\n',
      assetManifestJson: () => `${JSON.stringify(detail.manifest, null, 2)}\n`,
      designDecisionsMd: () => designFallback,
      timelineMd: () => preparedTimelineMarkdown(detail),
      preparedDetail: detail,
    };
  }
  return resolveServerProjectConfig(rawProjectId);
}

interface SessionMeta {
  projectId?: string;
  startFrame: number;
  endFrame: number;
  frameCount: number;
  width: number;
  height: number;
  fps: number;
  crf: number;
  includeAudio: boolean;
  filename: string;
  createdAt: number;
  rendererDiagnostics?: RendererDiagnostics;
  preflightQc?: PreflightQcSummary;
}

interface RenderJobLog {
  sessionId: string;
  command: string;
  args: string[];
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  warnings: string[];
  error?: string;
}

function getSessionDir(sessionId: string): string {
  if (!SESSION_RE.test(sessionId)) {
    throw new Error('Invalid session ID');
  }
  return path.join('/tmp', `taleorbit_${sessionId}`);
}

function sha256File(filePath: string): string | null {
  try {
    const hash = crypto.createHash('sha256');
    hash.update(fs.readFileSync(filePath));
    return hash.digest('hex');
  } catch {
    return null;
  }
}

function sha256Text(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function cleanupStaleSessions(): void {
  try {
    const entries = fs.readdirSync('/tmp', { withFileTypes: true });
    const cutoff = Date.now() - 4 * 60 * 60 * 1000;
    for (const entry of entries) {
      if (!entry.isDirectory() || !entry.name.startsWith('taleorbit_')) continue;
      if (entry.name === 'taleorbit_backup_pre_brief') continue;
      const fullPath = path.join('/tmp', entry.name);
      const stat = fs.statSync(fullPath);
      if (stat.mtimeMs < cutoff) {
        fs.rmSync(fullPath, { recursive: true, force: true });
      }
    }
  } catch {
    // Non-fatal cleanup
  }
}

function removeFrameJpegs(dir: string): void {
  try {
    const files = fs.readdirSync(dir);
    for (const file of files) {
      if (file.startsWith('frame_') && file.endsWith('.jpg')) {
        fs.unlinkSync(path.join(dir, file));
      }
    }
  } catch {
    // Non-fatal cleanup
  }
}

async function runQcProbes(
  outputMp4: string,
  frameCount: number,
  dir: string,
  proj: ServerProjectConfig,
) {
  const { stdout: probeOut } = await execFileAsync(
    'ffprobe',
    ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', outputMp4],
    { maxBuffer: 1024 * 1024 * 8 },
  );
  const ffprobeJson = JSON.parse(probeOut) as {
    format?: Record<string, unknown>;
    streams?: Array<Record<string, unknown>>;
  };

  const qcArgs = [
    '-i',
    outputMp4,
    '-vf',
    'blackdetect=d=0.1:pix_th=0.1,freezedetect=n=0.001:d=2',
    '-af',
    'volumedetect',
    '-f',
    'null',
    '-',
  ];
  let qcStderr = '';
  try {
    const res = await execFileAsync('ffmpeg', qcArgs, { maxBuffer: 1024 * 1024 * 8 });
    qcStderr = res.stderr || '';
  } catch (err) {
    const e = err as { stderr?: string };
    qcStderr = e.stderr || '';
  }

  const blackMatches = qcStderr.match(/black_start:/g) ?? [];
  const freezeMatches = qcStderr.match(/freeze_start:/g) ?? [];
  const meanMatch = qcStderr.match(/mean_volume:\s*([-\d.]+)\s*dB/);
  const maxMatch = qcStderr.match(/max_volume:\s*([-\d.]+)\s*dB/);

  const videoStream = ffprobeJson.streams?.find((s) => s.codec_type === 'video');
  const audioStream = ffprobeJson.streams?.find((s) => s.codec_type === 'audio');

  // Generate real contact sheet PNG from final MP4 covering all 11 scenes when full film
  const contactSheetPath = path.join(dir, 'contact_sheet.png');
  const isFullFilm = frameCount >= proj.totalFrames;
  const contactSelectExpr = isFullFilm
    ? [
        ...proj.scenes.map((s) => Math.floor((s.startFrame + s.endFrame) / 2)),
        Math.min(proj.totalFrames - 1, proj.totalFrames - 45),
      ]
        .sort((a, b) => a - b)
        .map((f) => `eq(n\\,${f})`)
        .join('+')
    : `not(mod(n\\,${Math.max(1, Math.floor(frameCount / 12))}))`;
  try {
    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-v',
        'error',
        '-i',
        outputMp4,
        '-vf',
        `select='${contactSelectExpr}',scale=270:-1,tile=4x3`,
        '-fps_mode',
        'passthrough',
        '-frames:v',
        '1',
        contactSheetPath,
      ],
      { maxBuffer: 1024 * 1024 * 8 },
    );
  } catch {
    // Non-fatal if very short clip has <1 frame
  }

  return {
    ffprobe: ffprobeJson,
    contactSheetGenerated: fs.existsSync(contactSheetPath),
    summary: {
      blackIntervals: blackMatches.length,
      freezeIntervals: freezeMatches.length,
      meanVolumeDb: meanMatch ? Number(meanMatch[1]) : null,
      maxVolumeDb: maxMatch ? Number(maxMatch[1]) : null,
      videoCodec: videoStream?.codec_name ? String(videoStream.codec_name) : null,
      audioCodec: audioStream?.codec_name ? String(audioStream.codec_name) : null,
      audioSampleRate: audioStream?.sample_rate ? Number(audioStream.sample_rate) : null,
    },
  };
}

async function startServer(): Promise<void> {
  const app = express();

  app.post('/api/export/start', express.json({ limit: '1mb' }), async (req, res) => {
    try {
      cleanupStaleSessions();
      const body = (req.body ?? {}) as Partial<SessionMeta>;
      const proj = await resolveServerProjectConfigAsync(body.projectId);
      const startFrame = Math.max(0, Math.floor(Number(body.startFrame ?? 0)));
      const endFrame = Math.max(
        startFrame,
        Math.min(
          proj.totalFrames - 1,
          Math.floor(Number(body.endFrame ?? proj.totalFrames - 1)),
        ),
      );
      const frameCount = endFrame - startFrame + 1;
      const width = Number(body.width) === 720 ? 720 : 1080;
      const height = width === 720 ? 1280 : 1920;
      const fps = proj.fps;
      const crf = Math.max(14, Math.min(28, Math.floor(Number(body.crf ?? 18))));
      const includeAudio = body.includeAudio !== false;
      const rawName = String(body.filename || proj.defaultFilename);
      const filename = SAFE_FILENAME_RE.test(rawName) ? rawName : proj.defaultFilename;

      const rawBody = req.body as Record<string, unknown>;
      const requestedSessionId =
        typeof rawBody.sessionId === 'string' && SESSION_RE.test(rawBody.sessionId)
          ? rawBody.sessionId
          : null;
      const sessionId =
        requestedSessionId ??
        `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      const dir = getSessionDir(sessionId);
      fs.mkdirSync(dir, { recursive: true });

      const meta: SessionMeta = {
        projectId: proj.projectId,
        startFrame,
        endFrame,
        frameCount,
        width,
        height,
        fps,
        crf,
        includeAudio,
        filename,
        createdAt: Date.now(),
        rendererDiagnostics: body.rendererDiagnostics,
        preflightQc: body.preflightQc,
      };
      fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2));
      res.json({ sessionId, meta });
    } catch (err) {
      const status =
        err instanceof PreparedProjectStoreError && err.code === 'PROJECT_BLOCKED' ? 409 : 500;
      res.status(status).json({ error: (err as Error).message });
    }
  });

  app.post(
    '/api/export/batch/:sessionId',
    express.raw({ type: 'application/octet-stream', limit: '32mb' }),
    async (req, res) => {
      try {
        const dir = getSessionDir(req.params.sessionId);
        if (!fs.existsSync(dir)) {
          res.status(404).json({ error: 'Export session not found' });
          return;
        }
        const buf = req.body as Buffer;
        if (!Buffer.isBuffer(buf) || buf.length < 4) {
          res.status(400).json({ error: 'Empty frame batch payload' });
          return;
        }

        const metaPath = path.join(dir, 'meta.json');
        const meta = fs.existsSync(metaPath)
          ? (JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Partial<SessionMeta>)
          : null;
        const proj = await resolveServerProjectConfigAsync(meta?.projectId);
        const maxFrameBound = Math.max(meta?.frameCount ?? proj.totalFrames, proj.totalFrames);

        const frames = unpackFrameBatch(
          new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
        );
        for (const item of frames) {
          if (
            !Number.isInteger(item.seqIndex) ||
            item.seqIndex < 0 ||
            item.seqIndex >= maxFrameBound
          ) {
            res.status(400).json({ error: 'Invalid frame sequence index in batch' });
            return;
          }
          const filename = `frame_${String(item.seqIndex).padStart(5, '0')}.jpg`;
          fs.writeFileSync(path.join(dir, filename), item.bytes);
        }
        res.json({ ok: true, count: frames.length });
      } catch (err) {
        res.status(400).json({ error: (err as Error).message });
      }
    },
  );

  app.post('/api/export/finish/:sessionId', express.json({ limit: '1mb' }), async (req, res) => {
    const { sessionId } = req.params;
    let dir = '';
    const startedAt = new Date().toISOString();
    const startPerf = Date.now();

    try {
      dir = getSessionDir(sessionId);
      if (!fs.existsSync(dir)) {
        res.status(404).json({ error: 'Export session not found' });
        return;
      }

      const metaPath = path.join(dir, 'meta.json');
      const fallbackProj = await resolveServerProjectConfigAsync(req.body?.projectId);
      const meta: SessionMeta = fs.existsSync(metaPath)
        ? (JSON.parse(fs.readFileSync(metaPath, 'utf8')) as SessionMeta)
        : {
            projectId: fallbackProj.projectId,
            startFrame: 0,
            endFrame: fallbackProj.totalFrames - 1,
            frameCount: fallbackProj.totalFrames,
            width: 1080,
            height: 1920,
            fps: Number(req.body?.fps) || fallbackProj.fps,
            crf: 18,
            includeAudio: true,
            filename: fallbackProj.defaultFilename,
            createdAt: Date.now(),
          };
      const proj = await resolveServerProjectConfigAsync(meta.projectId ?? req.body?.projectId);
      meta.projectId = proj.projectId;
      if (req.body?.rendererDiagnostics) {
        meta.rendererDiagnostics = req.body.rendererDiagnostics as RendererDiagnostics;
      }
      if (req.body?.preflightQc) {
        meta.preflightQc = req.body.preflightQc as PreflightQcSummary;
      }
      fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));

      const firstFramePath = path.join(dir, 'frame_00000.jpg');
      if (!fs.existsSync(firstFramePath)) {
        res.status(400).json({ error: 'No rendered frames found in session' });
        return;
      }

      const audioPath = proj.audioPath;
      const narrationExists = Boolean(audioPath && fs.existsSync(audioPath));
      const startSec = meta.startFrame / meta.fps;
      const durationSec = meta.frameCount / meta.fps;

      if (meta.includeAudio && !narrationExists) {
        if (proj.preparedDetail) {
          // No generated narration in the Session 1 package: render video-only
          // rather than failing the whole export. The manifest records this.
          meta.includeAudio = false;
          fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
        } else {
          const failLog: RenderJobLog = {
            sessionId,
            command: 'pre-flight',
            args: [],
            startedAt,
            finishedAt: new Date().toISOString(),
            durationMs: Date.now() - startPerf,
            exitCode: 1,
            stdout: '',
            stderr: `Narration asset missing at ${audioPath ?? 'unresolved path'}`,
            warnings: [],
            error: 'Planned narration stem missing',
          };
          fs.writeFileSync(path.join(dir, 'render_log.json'), JSON.stringify(failLog, null, 2));
          res.status(500).json({ error: 'Planned narration audio file is missing on disk.' });
          return;
        }
      }

      const resolvedFileSfx: Array<{
        cue: AudioCue;
        filePath: string;
        winStart: number;
        effDur: number;
      }> = [];
      if (meta.includeAudio && proj.preparedDetail) {
        const endSec = startSec + durationSec;
        for (const cue of proj.audioCues) {
          if (cue.sourceKind !== 'FILE' || cue.trackType === 'NARRATION' || !cue.assetPath) continue;
          if (cue.endSec <= startSec || cue.startSec >= endSec) continue;
          const resolved = await preparedProjectStore.resolveFile(
            proj.preparedDetail.projectId,
            cue.assetPath,
          );
          if (resolved && fs.existsSync(resolved)) {
            const winStart = Math.max(startSec, cue.startSec);
            const winEnd = Math.min(endSec, cue.endSec);
            const effDur = Math.max(0.05, winEnd - winStart);
            resolvedFileSfx.push({ cue, filePath: resolved, winStart, effDur });
          }
        }
      }

      const renderedBed = meta.includeAudio
        ? renderProceduralMixToPcm(
            proj.audioCues,
            startSec,
            durationSec,
            44100,
            proj.isSpeakingFn,
          )
        : null;
      const audioMixReport = buildAudioMixReport(proj.audioCues, {
        startSec,
        durationSec,
        includeAudio: meta.includeAudio,
        narrationFileExists: narrationExists,
        renderedBed,
        narrationSourcePath: proj.audioRel ?? 'not-generated',
        includedFileCueIds: resolvedFileSfx.map((item) => item.cue.id),
      });
      fs.writeFileSync(
        path.join(dir, 'audio_mix_report.json'),
        JSON.stringify(audioMixReport, null, 2),
      );

      if (meta.includeAudio && audioMixReport.missingPlannedTracks.length > 0) {
        res.status(500).json({
          error: `Audio export aborted: planned tracks missing (${audioMixReport.missingPlannedTracks.join(', ')})`,
        });
        return;
      }

      const proceduralWavPath = path.join(dir, 'procedural_bed.wav');
      if (renderedBed) {
        fs.writeFileSync(proceduralWavPath, encodeStereoWav(renderedBed));
      }

      const outputMp4 = path.join(dir, 'output.mp4');
      const args: string[] = [
        '-y',
        '-framerate',
        String(meta.fps),
        '-start_number',
        '0',
        '-i',
        path.join(dir, 'frame_%05d.jpg'),
      ];

      if (meta.includeAudio && renderedBed && audioPath) {
        if (startSec > 0 || meta.frameCount < proj.totalFrames) {
          args.push('-ss', startSec.toFixed(3), '-t', durationSec.toFixed(3));
        }
        args.push('-i', audioPath);
        args.push('-i', proceduralWavPath);

        const filterChains: string[] = [
          '[1:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=1.0[narr]',
          '[2:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo[bed]',
        ];
        const mixLabels: string[] = ['[narr]', '[bed]'];

        resolvedFileSfx.forEach((item, sfxIdx) => {
          const inputIdx = 3 + sfxIdx;
          if (item.cue.trackType === 'AMBIENCE') {
            args.push('-stream_loop', '-1');
          }
          args.push('-i', item.filePath);

          const delayMs = Math.max(0, Math.round((item.winStart - startSec) * 1000));
          const fadeIn = Math.min(item.cue.fadeInSec, item.effDur * 0.4);
          const fadeOut = Math.min(item.cue.fadeOutSec, item.effDur * 0.4);
          const fadeOutStart = Math.max(0, item.effDur - fadeOut);
          const vol = item.cue.gain * (1 - item.cue.duckUnderNarration * 0.38);
          const label = `[sfx${sfxIdx}]`;

          const parts = [
            `[${inputIdx}:a]aresample=44100`,
            'aformat=sample_fmts=fltp:channel_layouts=stereo',
            `atrim=0:${item.effDur.toFixed(3)}`,
            'asetpts=PTS-STARTPTS',
          ];
          if (fadeIn > 0.01) parts.push(`afade=t=in:st=0:d=${fadeIn.toFixed(3)}`);
          if (fadeOut > 0.01) {
            parts.push(`afade=t=out:st=${fadeOutStart.toFixed(3)}:d=${fadeOut.toFixed(3)}`);
          }
          parts.push(`volume=${vol.toFixed(4)}`);
          if (delayMs > 0) parts.push(`adelay=${delayMs}|${delayMs}`);
          filterChains.push(`${parts.join(',')}${label}`);
          mixLabels.push(label);
        });

        filterChains.push(
          `${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=longest:dropout_transition=0:normalize=0,alimiter=limit=0.891:attack=5:release=50[aout]`,
        );

        args.push(
          '-filter_complex',
          filterChains.join(';'),
          '-map',
          '0:v:0',
          '-map',
          '[aout]',
        );
      }

      args.push(
        '-vf',
        'scale=trunc(iw/2)*2:trunc(ih/2)*2',
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-crf',
        String(meta.crf),
        '-pix_fmt',
        'yuv420p',
      );

      if (meta.includeAudio) {
        args.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
      } else {
        args.push('-an');
      }

      args.push('-movflags', '+faststart', outputMp4);

      let stdout = '';
      let stderr = '';
      let exitCode: number | null = 0;
      try {
        const execRes = await execFileAsync('ffmpeg', args, { maxBuffer: 1024 * 1024 * 16 });
        stdout = execRes.stdout || '';
        stderr = execRes.stderr || '';
      } catch (err) {
        const e = err as Error & { code?: number; stdout?: string; stderr?: string };
        exitCode = typeof e.code === 'number' ? e.code : 1;
        stdout = e.stdout || '';
        stderr = e.stderr || e.message;
        const failLog: RenderJobLog = {
          sessionId,
          command: `ffmpeg ${args.join(' ')}`,
          args,
          startedAt,
          finishedAt: new Date().toISOString(),
          durationMs: Date.now() - startPerf,
          exitCode,
          stdout,
          stderr,
          warnings: meta.rendererDiagnostics?.limitations ?? [],
          error: e.message,
        };
        fs.writeFileSync(path.join(dir, 'render_log.json'), JSON.stringify(failLog, null, 2));
        res.status(500).json({ error: `FFmpeg render failed: ${e.message}` });
        return;
      }

      const renderLog: RenderJobLog = {
        sessionId,
        command: `ffmpeg ${args.join(' ')}`,
        args,
        startedAt,
        finishedAt: new Date().toISOString(),
        durationMs: Date.now() - startPerf,
        exitCode,
        stdout,
        stderr,
        warnings: meta.rendererDiagnostics?.limitations ?? [],
      };
      fs.writeFileSync(path.join(dir, 'render_log.json'), JSON.stringify(renderLog, null, 2));

      const mp4Bytes = fs.readFileSync(outputMp4);
      const mp4Check = validateMp4ResponsePayload({
        status: 200,
        contentType: 'video/mp4',
        bytes: new Uint8Array(mp4Bytes.buffer, mp4Bytes.byteOffset, mp4Bytes.byteLength),
      });
      if (!mp4Check.ok) {
        res.status(500).json({ error: `Rendered MP4 failed signature check: ${mp4Check.reason}` });
        return;
      }

      const outputSha256 = sha256File(outputMp4);
      const narrationSha256 = narrationExists && audioPath ? sha256File(audioPath) : null;
      const qcProbes = await runQcProbes(outputMp4, meta.frameCount, dir, proj);
      const continuityAudit = proj.runContinuity();

      // Persist project provenance, timeline, and QC artifacts alongside render_manifest.json
      const factMapMd = proj.factMapMd();
      const assetManifestJson = proj.assetManifestJson();
      const designDecisionsMd = proj.designDecisionsMd();
      const timelineMd = proj.timelineMd();

      fs.writeFileSync(path.join(dir, 'fact_map.md'), factMapMd);
      fs.writeFileSync(path.join(dir, 'asset_manifest.json'), assetManifestJson);
      fs.writeFileSync(path.join(dir, 'design_decisions.md'), designDecisionsMd);
      fs.writeFileSync(path.join(dir, 'timeline.md'), timelineMd);
      fs.writeFileSync(
        path.join(dir, 'qc_report.json'),
        JSON.stringify({ ...qcProbes, preflightQc: meta.preflightQc ?? null }, null, 2),
      );

      const renderManifest = {
        project: proj.projectTitle,
        projectId: proj.projectId,
        sessionId,
        generatedAt: new Date().toISOString(),
        timelineHash: sha256Text(timelineMd),
        narrationFile: {
          path: proj.audioRel,
          sha256: narrationSha256,
          durationSec: proj.durationSec,
        },
        output: {
          filename: meta.filename,
          bytes: mp4Bytes.byteLength,
          sha256: outputSha256,
          width: meta.width,
          height: meta.height,
          fps: meta.fps,
          crf: meta.crf,
          frameCount: meta.frameCount,
          durationSec,
        },
        rendererSettings: meta.rendererDiagnostics ?? null,
        preflightQc: meta.preflightQc ?? null,
        audioTracks: audioMixReport.includedTracks,
        continuityStatus: continuityAudit.ok ? 'PASS' : 'FAIL',
        qcStatus:
          qcProbes.summary.blackIntervals === 0 &&
          qcProbes.summary.freezeIntervals === 0 &&
          (meta.preflightQc ? meta.preflightQc.ok : true)
            ? 'PASS'
            : 'REVIEW_REQUIRED',
        qcSummary: qcProbes.summary,
      };
      fs.writeFileSync(
        path.join(dir, 'render_manifest.json'),
        JSON.stringify(renderManifest, null, 2),
      );

      // Persist verified full-film deliverables to ./renders for direct inspection & user delivery
      if (meta.frameCount === proj.totalFrames) {
        const rendersDir = path.resolve(process.cwd(), 'renders');
        fs.mkdirSync(rendersDir, { recursive: true });
        fs.copyFileSync(outputMp4, path.join(rendersDir, meta.filename));
        const contactSrc = path.join(dir, 'contact_sheet.png');
        if (fs.existsSync(contactSrc)) {
          fs.copyFileSync(contactSrc, path.join(rendersDir, 'contact_sheet.png'));
        }
        for (const artifact of [
          'render_manifest.json',
          'qc_report.json',
          'audio_mix_report.json',
          'timeline.md',
          'fact_map.md',
        ]) {
          const srcArtifact = path.join(dir, artifact);
          if (fs.existsSync(srcArtifact)) {
            fs.copyFileSync(srcArtifact, path.join(rendersDir, artifact));
          }
        }
      }

      // Clean intermediate JPEG frames & temp wav once MP4 + QC are verified
      removeFrameJpegs(dir);
      if (fs.existsSync(proceduralWavPath)) {
        fs.unlinkSync(proceduralWavPath);
      }

      res.json({
        ok: true,
        sessionId,
        bytes: mp4Bytes.byteLength,
        sha256: outputSha256 ?? undefined,
        durationSec,
        frameCount: meta.frameCount,
        width: meta.width,
        height: meta.height,
        fps: meta.fps,
        filename: meta.filename,
        downloadUrl: `/api/export/download/${sessionId}`,
        previewUrl: `/api/export/download/${sessionId}?inline=1`,
        contactSheetUrl: qcProbes.contactSheetGenerated
          ? `/api/export/contact-sheet/${sessionId}`
          : undefined,
        diagnosticsUrl: `/api/export/diagnostics/${sessionId}`,
        rendererDiagnostics: meta.rendererDiagnostics,
        preflightQc: meta.preflightQc,
        audioMixReport,
        qcSummary: qcProbes.summary,
      });
    } catch (err) {
      if (dir && fs.existsSync(dir)) {
        const errLog: RenderJobLog = {
          sessionId,
          command: 'server-pipeline',
          args: [],
          startedAt,
          finishedAt: new Date().toISOString(),
          durationMs: Date.now() - startPerf,
          exitCode: 1,
          stdout: '',
          stderr: (err as Error).stack || (err as Error).message,
          warnings: [],
          error: (err as Error).message,
        };
        fs.writeFileSync(path.join(dir, 'render_log.json'), JSON.stringify(errLog, null, 2));
      }
      res.status(500).json({ error: `FFmpeg render failed: ${(err as Error).message}` });
    }
  });

  app.get('/api/export/download/:sessionId', (req, res) => {
    try {
      const dir = getSessionDir(req.params.sessionId);
      const outputMp4 = path.join(dir, 'output.mp4');
      if (!fs.existsSync(outputMp4)) {
        res.status(404).json({ error: 'Rendered MP4 not found' });
        return;
      }

      const stats = fs.statSync(outputMp4);
      const head = Buffer.alloc(Math.min(64, stats.size));
      const fd = fs.openSync(outputMp4, 'r');
      fs.readSync(fd, head, 0, head.length, 0);
      fs.closeSync(fd);

      const sigCheck = validateMp4ResponsePayload({
        status: 200,
        contentType: 'video/mp4',
        bytes: new Uint8Array(head.buffer, head.byteOffset, head.byteLength),
        minBytes: 12,
      });
      if (!sigCheck.ok) {
        res.status(500).json({ error: sigCheck.reason });
        return;
      }

      const metaPath = path.join(dir, 'meta.json');
      let filename = 'The_Summer_That_Never_Came_TALEORBIT_v2.mp4';
      if (fs.existsSync(metaPath)) {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Partial<SessionMeta>;
        if (meta.filename && SAFE_FILENAME_RE.test(meta.filename)) {
          filename = meta.filename;
        }
      }

      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', String(stats.size));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader(
        'Content-Disposition',
        req.query.inline === '1'
          ? `inline; filename="${filename}"`
          : `attachment; filename="${filename}"`,
      );
      fs.createReadStream(outputMp4).pipe(res);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/export/contact-sheet/:sessionId', (req, res) => {
    try {
      const dir = getSessionDir(req.params.sessionId);
      const sheetPath = path.join(dir, 'contact_sheet.png');
      if (!fs.existsSync(sheetPath)) {
        res.status(404).json({ error: 'Contact sheet not generated for this session' });
        return;
      }
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'no-store');
      fs.createReadStream(sheetPath).pipe(res);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/export/diagnostics/:sessionId', async (req, res) => {
    try {
      const dir = getSessionDir(req.params.sessionId);
      if (!fs.existsSync(dir)) {
        res.status(404).json({ error: 'Export session not found' });
        return;
      }
      const readJson = (name: string) => {
        const p = path.join(dir, name);
        return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
      };
      const readText = (name: string) => {
        const p = path.join(dir, name);
        return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
      };

      const metaJson = readJson('meta.json') as Partial<SessionMeta> | null;
      const proj = await resolveServerProjectConfigAsync(metaJson?.projectId);

      const bundle = {
        exportedAt: new Date().toISOString(),
        sessionId: req.params.sessionId,
        renderManifest: readJson('render_manifest.json'),
        renderLog: readJson('render_log.json'),
        audioMixReport: readJson('audio_mix_report.json'),
        qcReport: readJson('qc_report.json'),
        assetManifest: readJson('asset_manifest.json'),
        factMapMarkdown: readText('fact_map.md') ?? proj.factMapMd(),
        designDecisionsMarkdown:
          readText('design_decisions.md') ?? proj.designDecisionsMd(),
        timelineMarkdown: readText('timeline.md') ?? proj.timelineMd(),
      };

      res.setHeader('Content-Type', 'application/json');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="taleorbit_diagnostics_${req.params.sessionId}.json"`,
      );
      res.send(JSON.stringify(bundle, null, 2));
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/export/:sessionId', (req, res) => {
    try {
      const dir = getSessionDir(req.params.sessionId);
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  const sendPreparedError = (res: express.Response, err: unknown): void => {
    if (err instanceof PreparedProjectStoreError) {
      const status =
        err.code === 'FOLDER_NOT_FOUND' ||
        err.code === 'NOT_A_FOLDER' ||
        err.code === 'PROJECT_NOT_FOUND' ||
        err.code === 'ASSET_NOT_FOUND'
          ? 404
          : err.code === 'PACKAGE_TOO_LARGE'
            ? 413
            : err.code === 'PROJECT_BLOCKED'
              ? 409
              : err.code.startsWith('INVALID_') || err.code === 'UNSAFE_PATH'
                ? 400
                : 500;
      res.status(status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  };

  // --- Session 1 prepared-project intake and runtime file serving ---
  app.get('/api/prepared-projects', async (_req, res) => {
    try {
      res.json({ projects: await preparedProjectStore.listProjects() });
    } catch (err) {
      sendPreparedError(res, err);
    }
  });

  app.post(
    '/api/prepared-projects/import-folder',
    express.json({ limit: '64kb' }),
    async (req, res) => {
      try {
        const folderPath = typeof req.body?.folderPath === 'string' ? req.body.folderPath.trim() : '';
        if (!folderPath) {
          res.status(400).json({ error: 'folderPath is required.' });
          return;
        }
        const sourceLabel =
          typeof req.body?.sourceLabel === 'string' ? req.body.sourceLabel.slice(0, 180) : undefined;
        const summary = await preparedProjectStore.importFolder(folderPath, sourceLabel);
        res.json(summary);
      } catch (err) {
        sendPreparedError(res, err);
      }
    },
  );

  app.post(
    '/api/prepared-projects/import-zip',
    express.raw({ type: ['application/zip', 'application/octet-stream'], limit: '512mb' }),
    async (req, res) => {
      try {
        const buffer = req.body as Buffer;
        if (!Buffer.isBuffer(buffer) || buffer.length < 4) {
          res.status(400).json({ error: 'A non-empty ZIP archive body is required.' });
          return;
        }
        const labelHeader = String(req.get('X-Source-Label') ?? '').trim().slice(0, 180);
        const summary = await preparedProjectStore.importZip(buffer, labelHeader || 'ZIP package');
        res.json(summary);
      } catch (err) {
        sendPreparedError(res, err);
      }
    },
  );

  app.get('/api/prepared-projects/:projectId', async (req, res) => {
    try {
      const detail = await preparedProjectStore.getProject(req.params.projectId);
      if (!detail) {
        res.status(404).json({ error: 'Prepared project was not found.' });
        return;
      }
      res.json(detail);
    } catch (err) {
      sendPreparedError(res, err);
    }
  });

  app.patch(
    '/api/prepared-projects/:projectId/assets/:assetId',
    express.json({ limit: '256kb' }),
    async (req, res) => {
      try {
        const patch = req.body?.patch as Record<string, unknown> | undefined;
        if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
          res.status(400).json({ error: 'A metadata patch object is required.' });
          return;
        }
        const reason =
          typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 500) : undefined;
        const detail = await preparedProjectStore.updateAsset(
          req.params.projectId,
          req.params.assetId,
          patch,
          reason,
        );
        res.json(detail);
      } catch (err) {
        sendPreparedError(res, err);
      }
    },
  );

  app.post('/api/prepared-projects/:projectId/package', async (req, res) => {
    try {
      const exported = await preparedProjectStore.exportPackage(req.params.projectId);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${exported.filename.replace(/"/g, '')}"`,
      );
      res.setHeader('X-Package-Omitted', String(exported.omitted.length));
      res.send(exported.buffer);
    } catch (err) {
      sendPreparedError(res, err);
    }
  });

  app.get('/api/prepared-projects/:projectId/narration', async (req, res) => {
    try {
      const narrationPath = await preparedProjectStore.getNarrationPath(req.params.projectId);
      if (!narrationPath) {
        res.status(404).json({ error: 'This prepared project has no generated narration.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.sendFile(narrationPath);
    } catch (err) {
      sendPreparedError(res, err);
    }
  });

  app.get('/api/prepared-projects/:projectId/file/*', async (req, res) => {
    try {
      const tail = (req.params as Record<string, string | string[] | undefined>)['0'];
      const relativePath = Array.isArray(tail) ? tail.join('/') : String(tail ?? '');
      const filePath = await preparedProjectStore.resolveFile(req.params.projectId, relativePath);
      if (!filePath) {
        res.status(404).json({ error: 'Prepared package file was not found.' });
        return;
      }
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.sendFile(filePath);
    } catch (err) {
      sendPreparedError(res, err);
    }
  });

  app.get('/api/renders/latest', (_req, res) => {
    try {
      const rendersDir = path.resolve(process.cwd(), 'renders');
      if (!fs.existsSync(rendersDir)) {
        res.json({ available: false });
        return;
      }
      const mp4s = fs
        .readdirSync(rendersDir)
        .filter((f) => f.endsWith('.mp4') && SAFE_FILENAME_RE.test(f))
        .map((f) => {
          const full = path.join(rendersDir, f);
          const stat = fs.statSync(full);
          return { filename: f, bytes: stat.size, mtimeMs: stat.mtimeMs };
        })
        .sort((a, b) => b.mtimeMs - a.mtimeMs);
      if (mp4s.length === 0) {
        res.json({ available: false });
        return;
      }
      const latest = mp4s[0];
      res.json({
        available: true,
        filename: latest.filename,
        bytes: latest.bytes,
        previewUrl: `/api/renders/file/${encodeURIComponent(latest.filename)}?inline=1`,
        downloadUrl: `/api/renders/file/${encodeURIComponent(latest.filename)}`,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/renders/file/:filename', (req, res) => {
    const rawName = String(req.params.filename || '');
    if (!SAFE_FILENAME_RE.test(rawName) || !rawName.endsWith('.mp4')) {
      res.status(400).json({ error: 'Invalid render filename' });
      return;
    }
    const filePath = path.resolve(process.cwd(), 'renders', rawName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Rendered MP4 not found' });
      return;
    }
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader(
      'Content-Disposition',
      req.query.inline === '1' ? `inline; filename="${rawName}"` : `attachment; filename="${rawName}"`,
    );
    res.sendFile(filePath);
  });

  const projectFileWriter = new ProjectFileWriter(process.cwd());
  app.use('/api/project', createProjectWriteRouter(projectFileWriter));

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TALEORBIT Studio server listening on http://localhost:${PORT}`);
  });
}

void startServer();
