import { Play } from 'lucide-react';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { renderCompositeFrame, renderOverlay2dLayer } from '../animation/compositor2d';
import { ProceduralSoundEngine } from '../animation/soundDesign';
import {
  EXPORT_PRESETS,
  buildExportFilename,
  buildExportRange,
  packFrameBatch,
  type ExportConfig,
  type ExportResultMeta,
  type PackedFrameItem,
} from '../animation/exportSpec';
import {
  AUDIO_SRC,
  FPS,
  TOTAL_FRAMES,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  evaluateTimeline,
} from '../animation/timeline';
import { buildTaleorbitWorld, type WorldHandles } from '../animation/worldBuilder';

export interface ExportProgress {
  pct: number;
  status: string;
  phase: 'preparing' | 'rendering' | 'encoding' | 'done';
  renderedFrames: number;
  totalFrames: number;
  fps: number;
  etaSec: number;
}

export interface CinemaStageHandle {
  seekToFrame: (frame: number) => void;
  setPlaying: (playing: boolean) => void;
  capturePngDataUrl: () => string | null;
  exportMp4: (
    config: ExportConfig,
    onProgress: (progress: ExportProgress) => void,
    signal?: AbortSignal,
  ) => Promise<ExportResultMeta>;
}

interface CinemaStageProps {
  initialFrame: number;
  playing: boolean;
  showSubtitles: boolean;
  showLabels: boolean;
  scoreMuted: boolean;
  onFrameChange: (frame: number) => void;
  onPlayStateChange: (playing: boolean) => void;
  onAudioReady?: (duration: number) => void;
}

const PREVIEW_WIDTH = 720;
const PREVIEW_HEIGHT = 1280;

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') as WebGL2RenderingContext | null;
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export const CinemaStage = forwardRef<CinemaStageHandle, CinemaStageProps>(
  function CinemaStage(
    {
      initialFrame,
      playing,
      showSubtitles,
      showLabels,
      scoreMuted,
      onFrameChange,
      onPlayStateChange,
      onAudioReady,
    },
    ref,
  ) {
    const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const soundEngineRef = useRef<ProceduralSoundEngine | null>(null);

    const stateRef = useRef({
      frame: initialFrame,
      playing: false,
      showSubtitles,
      showLabels,
      scoreMuted,
      clockAnchorSec: initialFrame / FPS,
      clockAnchorPerfMs: 0,
      seekLockUntilMs: 0,
      lastReportedFrame: -1,
    });
    stateRef.current.showSubtitles = showSubtitles;
    stateRef.current.showLabels = showLabels;
    stateRef.current.scoreMuted = scoreMuted;

    const callbacksRef = useRef({ onFrameChange, onPlayStateChange, onAudioReady });
    callbacksRef.current = { onFrameChange, onPlayStateChange, onAudioReady };

    const engineRef = useRef<{
      renderer: THREE.WebGLRenderer;
      webglCanvas: HTMLCanvasElement;
      overlayCtx: CanvasRenderingContext2D;
      world: WorldHandles;
      requestRender: (frameOverride?: number) => void;
      tickPlayback: () => void;
      isSoftwareGl: boolean;
      exportBusy: boolean;
    } | null>(null);

    useEffect(() => {
      soundEngineRef.current?.setMuted(scoreMuted);
    }, [scoreMuted]);

    useEffect(() => {
      engineRef.current?.requestRender();
    }, [showSubtitles, showLabels]);

    useEffect(() => {
      const webglCanvas = webglCanvasRef.current;
      const overlayCanvas = overlayCanvasRef.current;
      if (!webglCanvas || !overlayCanvas) return;
      const overlayCtx = overlayCanvas.getContext('2d');
      if (!overlayCtx) return;

      const isSoftwareGl = detectSoftwareGl();
      const renderW = isSoftwareGl ? 540 : PREVIEW_WIDTH;
      const renderH = isSoftwareGl ? 960 : PREVIEW_HEIGHT;

      const renderer = new THREE.WebGLRenderer({
        canvas: webglCanvas,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      renderer.setPixelRatio(1);
      renderer.setSize(renderW, renderH, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
      roomEnv.dispose();
      pmrem.dispose();

      const world = buildTaleorbitWorld(renderer, isSoftwareGl);
      world.scene.environment = envTex;

      if (!isSoftwareGl) {
        renderer.compile(world.scene, world.camera);
      }

      const soundEngine = new ProceduralSoundEngine();
      soundEngineRef.current = soundEngine;

      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let disposed = false;

      const drawFrame = (f: number) => {
        const ev = evaluateTimeline(f);
        world.updateForEvaluation(ev);
        renderer.render(world.scene, world.camera);
        renderOverlay2dLayer(overlayCtx, world, ev, {
          showSubtitles: stateRef.current.showSubtitles,
          showLabels: stateRef.current.showLabels,
        });
        soundEngine.update(ev, stateRef.current.playing);
      };

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 32);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const requestRender = (frameOverride?: number) => {
        if (typeof frameOverride === 'number') {
          stateRef.current.frame = frameOverride;
        }
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          drawFrame(stateRef.current.frame);
          const done = () => {
            renderBusy = false;
            if (renderDirty && !stateRef.current.playing) {
              requestRender();
            }
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      };

      const tickPlayback = () => {
        if (disposed || !stateRef.current.playing || engineRef.current?.exportBusy) return;
        const audioEl = audioRef.current;
        const now = performance.now();

        // Wall-clock master fallback so video never freezes if audio buffers or stalls
        const elapsedWallSec = (now - stateRef.current.clockAnchorPerfMs) / 1000;
        let currentSec = stateRef.current.clockAnchorSec + elapsedWallSec;

        const audioAdvancing =
          audioEl &&
          !audioEl.paused &&
          !audioEl.seeking &&
          audioEl.readyState >= 2 &&
          now > stateRef.current.seekLockUntilMs &&
          Math.abs(audioEl.currentTime - currentSec) < 0.75 &&
          audioEl.currentTime > 0.01;

        if (audioAdvancing) {
          currentSec = audioEl.currentTime;
          stateRef.current.clockAnchorSec = currentSec;
          stateRef.current.clockAnchorPerfMs = now;
        } else if (audioEl && !audioEl.paused && !audioEl.seeking && audioEl.currentTime > 0.05 && now > stateRef.current.seekLockUntilMs) {
          // Resync wall clock gently to audio if audio drifted ahead/behind
          stateRef.current.clockAnchorSec = audioEl.currentTime;
          stateRef.current.clockAnchorPerfMs = now;
          currentSec = audioEl.currentTime;
        }

        const nextFrame = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.floor(currentSec * FPS)));
        stateRef.current.frame = nextFrame;
        drawFrame(nextFrame);

        if (nextFrame !== stateRef.current.lastReportedFrame) {
          stateRef.current.lastReportedFrame = nextFrame;
          callbacksRef.current.onFrameChange(nextFrame);
        }

        if (nextFrame >= TOTAL_FRAMES - 1) {
          stateRef.current.playing = false;
          audioEl?.pause();
          callbacksRef.current.onPlayStateChange(false);
          soundEngine.update(evaluateTimeline(nextFrame), false);
          return;
        }

        if (isSoftwareGl) {
          afterDraw(tickPlayback);
        } else {
          frameId = requestAnimationFrame(tickPlayback);
        }
      };

      engineRef.current = {
        renderer,
        webglCanvas,
        overlayCtx,
        world,
        requestRender,
        tickPlayback,
        isSoftwareGl,
        exportBusy: false,
      };

      drawFrame(stateRef.current.frame);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
      };
      webglCanvas.addEventListener('webglcontextlost', handleContextLost);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        webglCanvas.removeEventListener('webglcontextlost', handleContextLost);
        soundEngine.dispose();
        world.dispose();
        envTex.dispose();
        renderer.dispose();
        engineRef.current = null;
      };
    }, []);

    useImperativeHandle(ref, () => ({
      seekToFrame(targetFrame: number) {
        const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.floor(targetFrame)));
        const now = performance.now();
        stateRef.current.frame = clamped;
        stateRef.current.clockAnchorSec = clamped / FPS;
        stateRef.current.clockAnchorPerfMs = now;
        stateRef.current.seekLockUntilMs = now + 260;
        stateRef.current.lastReportedFrame = clamped;

        const audioEl = audioRef.current;
        if (audioEl && audioEl.readyState >= 1) {
          audioEl.currentTime = clamped / FPS;
        }
        callbacksRef.current.onFrameChange(clamped);
        if (!stateRef.current.playing) {
          engineRef.current?.requestRender(clamped);
        }
      },

      setPlaying(shouldPlay: boolean) {
        const eng = engineRef.current;
        if (!eng) return;
        const audioEl = audioRef.current;

        if (shouldPlay) {
          if (stateRef.current.frame >= TOTAL_FRAMES - 1) {
            stateRef.current.frame = 0;
          }
          const now = performance.now();
          const startSec = stateRef.current.frame / FPS;
          stateRef.current.clockAnchorSec = startSec;
          stateRef.current.clockAnchorPerfMs = now;
          stateRef.current.seekLockUntilMs = now + 200;

          soundEngineRef.current?.initAndResume();
          if (audioEl) {
            if (audioEl.readyState >= 1) {
              audioEl.currentTime = startSec;
            }
            void audioEl.play().catch(() => {
              // Wall-clock master continues smoothly even if audio autoplay is blocked
            });
          }
          stateRef.current.playing = true;
          callbacksRef.current.onPlayStateChange(true);
          eng.tickPlayback();
        } else {
          stateRef.current.playing = false;
          audioEl?.pause();
          callbacksRef.current.onPlayStateChange(false);
          soundEngineRef.current?.update(evaluateTimeline(stateRef.current.frame), false);
          eng.requestRender();
        }
      },

      capturePngDataUrl(): string | null {
        const eng = engineRef.current;
        const overlayCanvas = overlayCanvasRef.current;
        if (!eng || !overlayCanvas) return null;

        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = VIDEO_WIDTH;
        exportCanvas.height = VIDEO_HEIGHT;
        const exportCtx = exportCanvas.getContext('2d');
        if (!exportCtx) return null;

        const prevW = eng.webglCanvas.width;
        const prevH = eng.webglCanvas.height;
        eng.renderer.setSize(VIDEO_WIDTH, VIDEO_HEIGHT, false);

        const ev = evaluateTimeline(stateRef.current.frame);
        eng.world.updateForEvaluation(ev);
        eng.renderer.render(eng.world.scene, eng.world.camera);
        renderOverlay2dLayer(eng.overlayCtx, eng.world, ev, {
          showSubtitles: stateRef.current.showSubtitles,
          showLabels: stateRef.current.showLabels,
        });
        renderCompositeFrame(exportCtx, eng.webglCanvas, overlayCanvas);

        const dataUrl = exportCanvas.toDataURL('image/png');
        eng.renderer.setSize(prevW, prevH, false);
        eng.requestRender(stateRef.current.frame);
        return dataUrl;
      },

      async exportMp4(
        config: ExportConfig,
        onProgress: (progress: ExportProgress) => void,
        signal?: AbortSignal,
      ): Promise<ExportResultMeta> {
        const eng = engineRef.current;
        const overlayCanvas = overlayCanvasRef.current;
        if (!eng || !overlayCanvas) throw new Error('Renderer not initialized');

        const preset = EXPORT_PRESETS[config.presetId];
        const range = buildExportRange(config.scope, config.sceneId);
        const filename = buildExportFilename(config);

        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = preset.width;
        exportCanvas.height = preset.height;
        const exportCtx = exportCanvas.getContext('2d');
        if (!exportCtx) throw new Error('2D export context unavailable');

        stateRef.current.playing = false;
        audioRef.current?.pause();
        callbacksRef.current.onPlayStateChange(false);
        eng.exportBusy = true;

        const prevW = eng.webglCanvas.width;
        const prevH = eng.webglCanvas.height;
        eng.renderer.setSize(preset.width, preset.height, false);

        let activeSessionId: string | null = null;
        let completed = false;
        const renderStartPerf = performance.now();

        try {
          if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');

          onProgress({
            pct: 1,
            status: 'Creating server render session...',
            phase: 'preparing',
            renderedFrames: 0,
            totalFrames: range.frameCount,
            fps: 0,
            etaSec: 0,
          });

          const startRes = await fetch('/api/export/start', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal,
            body: JSON.stringify({
              startFrame: range.startFrame,
              endFrame: range.endFrame,
              width: preset.width,
              height: preset.height,
              fps: FPS,
              crf: preset.crf,
              includeAudio: config.includeAudio,
              filename,
            }),
          });
          if (!startRes.ok) throw new Error('Failed to start MP4 export session');
          const { sessionId } = (await startRes.json()) as { sessionId: string };
          activeSessionId = sessionId;

          const BATCH_SIZE = 12;
          let batch: PackedFrameItem[] = [];

          const flushBatch = async (items: PackedFrameItem[]) => {
            if (items.length === 0) return;
            const packed = packFrameBatch(items);
            const batchBody = packed.buffer.slice(
              packed.byteOffset,
              packed.byteOffset + packed.byteLength,
            ) as ArrayBuffer;
            const batchRes = await fetch(`/api/export/batch/${sessionId}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/octet-stream' },
              signal,
              body: batchBody,
            });
            if (!batchRes.ok) {
              const errJson = (await batchRes.json().catch(() => ({}))) as { error?: string };
              throw new Error(errJson.error || 'Frame batch upload failed');
            }
          };

          for (let seq = 0; seq < range.frameCount; seq++) {
            if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
            const absFrame = range.startFrame + seq;
            const ev = evaluateTimeline(absFrame);
            eng.world.updateForEvaluation(ev);
            eng.renderer.render(eng.world.scene, eng.world.camera);
            renderOverlay2dLayer(eng.overlayCtx, eng.world, ev, {
              showSubtitles: config.includeSubtitles,
              showLabels: config.includeLabels,
            });
            renderCompositeFrame(
              exportCtx,
              eng.webglCanvas,
              overlayCanvas,
              preset.width,
              preset.height,
            );

            const blob = await new Promise<Blob | null>((resolve) =>
              exportCanvas.toBlob(resolve, 'image/jpeg', preset.jpegQuality),
            );
            if (!blob) throw new Error(`Failed encoding frame ${absFrame}`);
            const frameBytes = new Uint8Array(await blob.arrayBuffer());
            batch.push({ seqIndex: seq, bytes: frameBytes });

            if (batch.length >= BATCH_SIZE || seq === range.frameCount - 1) {
              await flushBatch(batch);
              batch = [];

              const doneCount = seq + 1;
              const elapsedSec = Math.max(0.05, (performance.now() - renderStartPerf) / 1000);
              const currentFps = doneCount / elapsedSec;
              const remaining = Math.max(0, range.frameCount - doneCount);
              const etaSec = currentFps > 0 ? remaining / currentFps : 0;
              const pct = Math.max(2, Math.round((doneCount / range.frameCount) * 86));

              onProgress({
                pct,
                status: `Rendering & packing frames (${doneCount} / ${range.frameCount})`,
                phase: 'rendering',
                renderedFrames: doneCount,
                totalFrames: range.frameCount,
                fps: currentFps,
                etaSec,
              });
              callbacksRef.current.onFrameChange(absFrame);
              // Yield briefly to keep Cancel button & UI responsive
              await new Promise((r) => setTimeout(r, 0));
            }
          }

          if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');

          onProgress({
            pct: 90,
            status: config.includeAudio
              ? 'Encoding H.264 video & muxing narration audio via FFmpeg...'
              : 'Encoding H.264 video via FFmpeg...',
            phase: 'encoding',
            renderedFrames: range.frameCount,
            totalFrames: range.frameCount,
            fps: 0,
            etaSec: 0,
          });

          const finRes = await fetch(`/api/export/finish/${sessionId}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal,
            body: JSON.stringify({ fps: FPS }),
          });
          if (!finRes.ok) {
            const errJson = (await finRes.json().catch(() => ({}))) as { error?: string };
            throw new Error(errJson.error || 'FFmpeg muxing failed');
          }
          const result = (await finRes.json()) as ExportResultMeta;
          completed = true;

          onProgress({
            pct: 100,
            status: 'MP4 export complete',
            phase: 'done',
            renderedFrames: range.frameCount,
            totalFrames: range.frameCount,
            fps: 0,
            etaSec: 0,
          });
          return result;
        } finally {
          if (!completed && activeSessionId) {
            void fetch(`/api/export/${activeSessionId}`, { method: 'DELETE' }).catch(() => {});
          }
          eng.exportBusy = false;
          eng.renderer.setSize(prevW, prevH, false);
          eng.requestRender(stateRef.current.frame);
        }
      },
    }));

    return (
      <div className="relative flex items-center justify-center w-full h-full">
        <audio
          ref={audioRef}
          src={AUDIO_SRC}
          preload="auto"
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            if (stateRef.current.frame > 0) {
              el.currentTime = stateRef.current.frame / FPS;
            }
            callbacksRef.current.onAudioReady?.(el.duration);
          }}
        />
        <div
          className="relative aspect-[9/16] h-full max-h-[calc(100vh-220px)] w-auto rounded-xl overflow-hidden border border-[#2A303C] bg-[#0B0E13] shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
          data-testid="cinema-frame-container"
        >
          <canvas
            ref={webglCanvasRef}
            data-testid="taleorbit-webgl-canvas"
            className="w-full h-full block"
          />
          <canvas
            ref={overlayCanvasRef}
            width={VIDEO_WIDTH}
            height={VIDEO_HEIGHT}
            data-testid="taleorbit-canvas"
            className="absolute inset-0 w-full h-full pointer-events-none"
          />

          {/* Clickable stage overlay to Play/Pause directly on the video */}
          <button
            type="button"
            onClick={() => {
              const next = !stateRef.current.playing;
              if (next) {
                stateRef.current.clockAnchorSec = stateRef.current.frame / FPS;
                stateRef.current.clockAnchorPerfMs = performance.now();
              }
              const audioEl = audioRef.current;
              const eng = engineRef.current;
              if (!eng) return;
              if (next) {
                if (stateRef.current.frame >= TOTAL_FRAMES - 1) {
                  stateRef.current.frame = 0;
                  stateRef.current.clockAnchorSec = 0;
                }
                soundEngineRef.current?.initAndResume();
                if (audioEl) {
                  if (audioEl.readyState >= 1) {
                    audioEl.currentTime = stateRef.current.frame / FPS;
                  }
                  void audioEl.play().catch(() => {});
                }
                stateRef.current.playing = true;
                callbacksRef.current.onPlayStateChange(true);
                eng.tickPlayback();
              } else {
                stateRef.current.playing = false;
                audioEl?.pause();
                callbacksRef.current.onPlayStateChange(false);
                soundEngineRef.current?.update(evaluateTimeline(stateRef.current.frame), false);
                eng.requestRender();
              }
            }}
            aria-label={playing ? 'Pause Video' : 'Play Video'}
            className="absolute inset-0 w-full h-full flex items-center justify-center bg-transparent focus-visible:outline-2 focus-visible:outline-[#D97736] cursor-pointer group"
          >
            {!playing && (
              <span className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#141821]/85 border border-[#FAF4EC]/30 text-[#FAF4EC] shadow-xl group-hover:scale-105 group-hover:bg-[#D97736] group-hover:text-[#111318] transition-all">
                <Play className="w-7 h-7 translate-x-0.5" />
              </span>
            )}
          </button>
        </div>
      </div>
    );
  },
);
