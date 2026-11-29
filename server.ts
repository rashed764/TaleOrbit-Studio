import express from 'express';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { createServer as createViteServer } from 'vite';
import { unpackFrameBatch } from './src/animation/exportSpec';

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.PORT || 3000);
const AUDIO_REL =
  'public/assets/aistudio/ElevenLabs_2026-11-29T14_26_16_Mark_-_Natural_Conversations_pvc_s50_sim75_v4_46c72851.mp3';

const SESSION_RE = /^[a-zA-Z0-9_-]{8,48}$/;
const SAFE_FILENAME_RE = /^[a-zA-Z0-9_.-]{4,100}$/;

interface SessionMeta {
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
}

function getSessionDir(sessionId: string): string {
  if (!SESSION_RE.test(sessionId)) {
    throw new Error('Invalid session ID');
  }
  return path.join('/tmp', `taleorbit_${sessionId}`);
}

function cleanupStaleSessions(): void {
  try {
    const entries = fs.readdirSync('/tmp', { withFileTypes: true });
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    for (const entry of entries) {
      if (!entry.isDirectory() || !entry.name.startsWith('taleorbit_')) continue;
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

async function startServer(): Promise<void> {
  const app = express();

  app.post('/api/export/start', express.json(), (req, res) => {
    try {
      cleanupStaleSessions();
      const body = (req.body ?? {}) as Partial<SessionMeta>;
      const startFrame = Math.max(0, Math.floor(Number(body.startFrame ?? 0)));
      const endFrame = Math.max(startFrame, Math.min(3000, Math.floor(Number(body.endFrame ?? 2192))));
      const frameCount = endFrame - startFrame + 1;
      const width = Number(body.width) === 720 ? 720 : 1080;
      const height = width === 720 ? 1280 : 1920;
      const fps = Number(body.fps) === 30 ? 30 : 30;
      const crf = Math.max(14, Math.min(28, Math.floor(Number(body.crf ?? 18))));
      const includeAudio = body.includeAudio !== false;
      const rawName = String(body.filename || 'taleorbit_export.mp4');
      const filename = SAFE_FILENAME_RE.test(rawName) ? rawName : 'taleorbit_export.mp4';

      const sessionId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      const dir = getSessionDir(sessionId);
      fs.mkdirSync(dir, { recursive: true });

      const meta: SessionMeta = {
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
      };
      fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta));
      res.json({ sessionId, meta });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post(
    '/api/export/batch/:sessionId',
    express.raw({ type: 'application/octet-stream', limit: '32mb' }),
    (req, res) => {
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

        const frames = unpackFrameBatch(new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength));
        for (const item of frames) {
          if (!Number.isInteger(item.seqIndex) || item.seqIndex < 0 || item.seqIndex > 3000) {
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

  app.post(
    '/api/export/frame/:sessionId/:frameIdx',
    express.raw({ type: 'application/octet-stream', limit: '8mb' }),
    (req, res) => {
      try {
        const { sessionId, frameIdx } = req.params;
        const idx = Number(frameIdx);
        if (!Number.isInteger(idx) || idx < 0 || idx > 3000) {
          res.status(400).json({ error: 'Invalid frame index' });
          return;
        }
        const dir = getSessionDir(sessionId);
        if (!fs.existsSync(dir)) {
          res.status(404).json({ error: 'Export session not found' });
          return;
        }
        const buf = req.body as Buffer;
        if (!Buffer.isBuffer(buf) || buf.length === 0) {
          res.status(400).json({ error: 'Empty frame payload' });
          return;
        }
        const filename = `frame_${String(idx).padStart(5, '0')}.jpg`;
        fs.writeFileSync(path.join(dir, filename), buf);
        res.json({ ok: true, frame: idx });
      } catch (err) {
        res.status(500).json({ error: (err as Error).message });
      }
    },
  );

  app.post('/api/export/finish/:sessionId', express.json(), async (req, res) => {
    try {
      const { sessionId } = req.params;
      const dir = getSessionDir(sessionId);
      if (!fs.existsSync(dir)) {
        res.status(404).json({ error: 'Export session not found' });
        return;
      }

      const metaPath = path.join(dir, 'meta.json');
      const meta: SessionMeta = fs.existsSync(metaPath)
        ? (JSON.parse(fs.readFileSync(metaPath, 'utf8')) as SessionMeta)
        : {
            startFrame: 0,
            endFrame: 2192,
            frameCount: 2193,
            width: 1080,
            height: 1920,
            fps: Number(req.body?.fps) || 30,
            crf: 19,
            includeAudio: true,
            filename: 'taleorbit_the_summer_that_never_came_1080x1920.mp4',
            createdAt: Date.now(),
          };

      const firstFramePath = path.join(dir, 'frame_00000.jpg');
      if (!fs.existsSync(firstFramePath)) {
        res.status(400).json({ error: 'No rendered frames found in session' });
        return;
      }

      const audioPath = path.resolve(process.cwd(), AUDIO_REL);
      const hasAudio = meta.includeAudio && fs.existsSync(audioPath);
      const outputMp4 = path.join(dir, 'output.mp4');
      const startSec = meta.startFrame / meta.fps;
      const durationSec = meta.frameCount / meta.fps;

      const audioInputs: string[] = [];
      if (hasAudio) {
        if (startSec > 0 || meta.frameCount < 2193) {
          audioInputs.push('-ss', startSec.toFixed(3), '-t', durationSec.toFixed(3));
        }
        audioInputs.push('-i', audioPath);
      }

      const args = [
        '-y',
        '-framerate',
        String(meta.fps),
        '-start_number',
        '0',
        '-i',
        path.join(dir, 'frame_%05d.jpg'),
        ...audioInputs,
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
        ...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k', '-shortest'] : ['-an']),
        '-movflags',
        '+faststart',
        outputMp4,
      ];

      await execFileAsync('ffmpeg', args, { maxBuffer: 1024 * 1024 * 16 });
      const stats = fs.statSync(outputMp4);

      // Clean intermediate JPEG frames immediately once MP4 is encoded
      removeFrameJpegs(dir);

      res.json({
        ok: true,
        sessionId,
        bytes: stats.size,
        durationSec,
        frameCount: meta.frameCount,
        width: meta.width,
        height: meta.height,
        fps: meta.fps,
        filename: meta.filename,
        downloadUrl: `/api/export/download/${sessionId}`,
        previewUrl: `/api/export/download/${sessionId}?inline=1`,
      });
    } catch (err) {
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

      const metaPath = path.join(dir, 'meta.json');
      let filename = 'taleorbit_the_summer_that_never_came_1080x1920.mp4';
      if (fs.existsSync(metaPath)) {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Partial<SessionMeta>;
        if (meta.filename && SAFE_FILENAME_RE.test(meta.filename)) {
          filename = meta.filename;
        }
      }

      if (req.query.inline === '1') {
        res.sendFile(outputMp4, {
          headers: {
            'Content-Type': 'video/mp4',
            'Content-Disposition': `inline; filename="${filename}"`,
          },
        });
        return;
      }

      res.download(outputMp4, filename);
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

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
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
