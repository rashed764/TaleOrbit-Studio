import { Play } from 'lucide-react';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import {
  ACTIVE_PROJECT_ID,
  buildEmptyStageWorld,
  disposeThreeSceneGraph,
  getActiveProjectDescriptor,
  type ActiveProjectDescriptor,
} from '../animation/activeProject';
import { AssetPipelineManager } from '../animation/assetPipeline';
import { isNarrationSpeakingAt } from '../animation/audioPlan';
import {
  renderCompositeFrame,
  renderOverlay2dLayer,
  renderPreparedOverlay2dLayer,
} from '../animation/compositor2d';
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
  estimatePreparedFrame,
  type PreparedProjectDetail,
} from '../animation/preparedProject';
import {
  buildPreparedWorld,
  type PreparedWorldHandles,
} from '../animation/preparedWorld';
import {
  buildAnalyticalBallisticSimulation,
  buildAnalyticalMolassesDebris,
  getOrBakeMolassesRapierSimulation,
  getOrBakeRapierSimulation,
} from '../animation/physicsSim';
import {
  DEFAULT_POSTPROCESSING_OVERRIDES,
  SHOT_POST_PRESETS,
  createTaleorbitPostPipeline,
  type PostprocessingOverrides,
  type TaleorbitPostPipeline,
} from '../animation/postprocessingPipeline';
import { isMolassesNarrationSpeakingAt } from '../animation/projects/molasses1919/audioPlan';
import { auditMolassesCameraClipping } from '../animation/projects/molasses1919/cameraChoreography';
import { renderMolassesOverlay2dLayer } from '../animation/projects/molasses1919/compositor2d';
import { runMolassesContinuityAudit } from '../animation/projects/molasses1919/continuity';
import { MOLASSES_POST_PRESETS } from '../animation/projects/molasses1919/postprocessing';
import { MOLASSES_ASSET_MANIFEST, MOLASSES_FACT_MAP } from '../animation/projects/molasses1919/provenance';
import {
  MOLASSES_SCENES,
  MOLASSES_SUBTITLE_CUES,
  evaluateMolassesTimeline,
  type MolassesTimelineEvaluation,
} from '../animation/projects/molasses1919/timeline';
import {
  buildMolassesWorld,
  type MolassesWorldHandles,
} from '../animation/projects/molasses1919/worldBuilder';
import { validateProvenanceCompleteness } from '../animation/provenance';
import { runPreflightQcAudit, type PreflightQcSummary } from '../animation/qcChecks';
import {
  QUALITY_PROFILES,
  buildFinalExportDiagnostics,
  probeGlRendererInfo,
  resolvePreviewRenderDimensions,
  type RendererDiagnostics,
} from '../animation/qualityProfiles';
import { ProceduralSoundEngine } from '../animation/soundDesign';
import {
  FPS,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  evaluateTimeline,
  type TimelineEvaluation,
} from '../animation/timeline';
import { buildTaleorbitWorld, type WorldHandles } from '../animation/worldBuilder';

type AnyWorldHandles = WorldHandles | MolassesWorldHandles | PreparedWorldHandles;

function buildProjectPreflightQc(isMolasses: boolean, scene: THREE.Scene): PreflightQcSummary {
  if (!isMolasses) return runPreflightQcAudit(scene);
  return runPreflightQcAudit(scene, {
    continuity: runMolassesContinuityAudit(MOLASSES_SCENES),
    cameraClipping: auditMolassesCameraClipping(),
    provenanceOk: validateProvenanceCompleteness(
      MOLASSES_SCENES,
      MOLASSES_SUBTITLE_CUES,
      MOLASSES_FACT_MAP,
    ).ok,
    assetManifestCount: MOLASSES_ASSET_MANIFEST.length,
  });
}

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
  getPreflightQc: () => PreflightQcSummary | null;
  clearRenderSessionMedia: () => void;
  exportMp4: (
    config: ExportConfig,
    onProgress: (progress: ExportProgress) => void,
    signal?: AbortSignal,
  ) => Promise<ExportResultMeta>;
}

interface CinemaStageProps {
  project?: ActiveProjectDescriptor;
  initialFrame: number;
  playing: boolean;
  showSubtitles: boolean;
  showLabels: boolean;
  enablePostprocessing: boolean;
  scoreMuted: boolean;
  onFrameChange: (frame: number) => void;
  onPlayStateChange: (playing: boolean) => void;
  onAudioReady?: (duration: number) => void;
  onPreviewProfileReady?: (info: { mode: 'hardware_webgl' | 'software_gl'; gpu: string }) => void;
}

function detectSoftwareGl(): { isSoftware: boolean; gpu: string } {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') as WebGL2RenderingContext | null;
    const info = probeGlRendererInfo(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return { isSoftware: info.mode === 'software_gl', gpu: info.glRendererString };
  } catch {
    return { isSoftware: true, gpu: 'Probe failed' };
  }
}

export const CinemaStage = forwardRef<CinemaStageHandle, CinemaStageProps>(
  function CinemaStage(
    {
      project = getActiveProjectDescriptor(ACTIVE_PROJECT_ID),
      initialFrame,
      playing,
      showSubtitles,
      showLabels,
      enablePostprocessing,
      scoreMuted,
      onFrameChange,
      onPlayStateChange,
      onAudioReady,
      onPreviewProfileReady,
    },
    ref,
  ) {
    const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const soundEngineRef = useRef<ProceduralSoundEngine | null>(null);
    const projectIsEmpty = project.isEmpty || project.totalFrames <= 0;
    const projectTotalFrames = project.totalFrames;
    const isMolasses = project.id === 'molasses_1919';
    const preparedDetail: PreparedProjectDetail | null = project.prepared ?? null;
    const isPrepared = Boolean(preparedDetail);
    const evalFrame = (f: number) =>
      preparedDetail
        ? estimatePreparedFrame(preparedDetail, f)
        : isMolasses
          ? evaluateMolassesTimeline(f)
          : evaluateTimeline(f);

    const stateRef = useRef({
      frame: initialFrame,
      playing: false,
      showSubtitles,
      showLabels,
      enablePostprocessing,
      scoreMuted,
      clockAnchorSec: initialFrame / FPS,
      clockAnchorPerfMs: 0,
      seekLockUntilMs: 0,
      lastReportedFrame: -1,
    });
    stateRef.current.showSubtitles = showSubtitles;
    stateRef.current.showLabels = showLabels;
    stateRef.current.enablePostprocessing = enablePostprocessing;
    stateRef.current.scoreMuted = scoreMuted;

    const callbacksRef = useRef({
      onFrameChange,
      onPlayStateChange,
      onAudioReady,
      onPreviewProfileReady,
    });
    callbacksRef.current = {
      onFrameChange,
      onPlayStateChange,
      onAudioReady,
      onPreviewProfileReady,
    };

    const engineRef = useRef<{
      renderer: THREE.WebGLRenderer;
      webglCanvas: HTMLCanvasElement;
      overlayCtx: CanvasRenderingContext2D;
      world: AnyWorldHandles;
      postPipeline: TaleorbitPostPipeline;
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
    }, [showSubtitles, showLabels, enablePostprocessing]);

    useEffect(() => {
      const webglCanvas = webglCanvasRef.current;
      const overlayCanvas = overlayCanvasRef.current;
      if (!webglCanvas || !overlayCanvas) return;
      const overlayCtx = overlayCanvas.getContext('2d');
      if (!overlayCtx) return;

      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let disposed = false;

      const probe = detectSoftwareGl();
      const isSoftwareGl = probe.isSoftware;
      const previewDims = resolvePreviewRenderDimensions(
        isSoftwareGl ? 'software_gl' : 'hardware_webgl',
      );
      callbacksRef.current.onPreviewProfileReady?.({
        mode: isSoftwareGl ? 'software_gl' : 'hardware_webgl',
        gpu: probe.gpu,
      });

      const renderer = new THREE.WebGLRenderer({
        canvas: webglCanvas,
        antialias: previewDims.antialias,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      renderer.setPixelRatio(QUALITY_PROFILES.preview_fast.pixelRatio);
      renderer.setSize(previewDims.width, previewDims.height, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = QUALITY_PROFILES.preview_fast.toneMappingExposure;
      renderer.shadowMap.enabled = previewDims.shadowMapEnabled;
      renderer.shadowMap.type = THREE.PCFShadowMap;

      const assetManager = new AssetPipelineManager();
      let envTex: THREE.Texture | null = null;
      const world: AnyWorldHandles = projectIsEmpty
        ? buildEmptyStageWorld()
        : preparedDetail
          ? buildPreparedWorld(renderer, preparedDetail, isSoftwareGl, { assetManager })
          : isMolasses
            ? buildMolassesWorld(renderer, isSoftwareGl)
            : buildTaleorbitWorld(renderer, isSoftwareGl);

      const preparedWorld = preparedDetail ? (world as PreparedWorldHandles) : null;
      if (preparedWorld) {
        void preparedWorld.assetsReady.then((report) => {
          if (disposed) return;
          if (report.failed.length > 0) {
            console.warn('[TALEORBIT prepared assets]', report.failed);
          }
          window.setTimeout(() => engineRef.current?.requestRender(), 0);
        });
      }

      if (!projectIsEmpty) {
        void assetManager.createEnvironmentMap(renderer).then(({ texture }) => {
          if (disposed) {
            texture.dispose();
            return;
          }
          envTex = texture;
          world.scene.environment = texture;
          requestRender();
        });
      }

      const postPipeline = createTaleorbitPostPipeline(renderer, world.scene, world.camera, {
        bloomObjects: world.bloomObjects,
        toneMappingExposure: QUALITY_PROFILES.preview_fast.toneMappingExposure,
        postPresets: isMolasses ? MOLASSES_POST_PRESETS : SHOT_POST_PRESETS,
      });
      postPipeline.setSize(previewDims.width, previewDims.height);

      if (!isSoftwareGl && !projectIsEmpty) {
        renderer.compile(world.scene, world.camera);
      }

      // Asynchronously bake deterministic Rapier WASM debris/ejecta only when a story project is active
      if (!projectIsEmpty && !preparedDetail) {
        const bakePromise = isMolasses
          ? getOrBakeMolassesRapierSimulation()
          : getOrBakeRapierSimulation();
        void bakePromise
          .then((baked) => {
            if (disposed) return;
            world.setPhysicsSimulation(baked);
            requestRender();
          })
          .catch(() => {
            // Keep synchronous analytical fallback
          });
      }

      const soundEngine = new ProceduralSoundEngine(
        project.audioCues,
        preparedDetail
          ? () => false
          : isMolasses
            ? isMolassesNarrationSpeakingAt
            : isNarrationSpeakingAt,
      );
      soundEngineRef.current = soundEngine;

      const drawFrame = (f: number) => {
        if (projectIsEmpty) {
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = QUALITY_PROFILES.preview_fast.toneMappingExposure;
          renderer.render(world.scene, world.camera);
          overlayCtx.clearRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
          return;
        }
        const fxActive = stateRef.current.enablePostprocessing;
        const overrides: PostprocessingOverrides = {
          ...DEFAULT_POSTPROCESSING_OVERRIDES,
          enabled: fxActive,
        };
        if (preparedDetail) {
          const ev = estimatePreparedFrame(preparedDetail, f);
          (world as PreparedWorldHandles).updateForEvaluation(ev);
          postPipeline.renderFrame(
            ev,
            overrides,
            world.dofTargetWorld,
            world.cameraLens.focusRange,
            world.cameraLens.bokehScale,
          );
          renderPreparedOverlay2dLayer(overlayCtx, world as PreparedWorldHandles, ev, {
            showSubtitles: stateRef.current.showSubtitles,
            showLabels: stateRef.current.showLabels,
            skipVignette: fxActive,
          });
          soundEngine.update(ev, stateRef.current.playing);
        } else if (isMolasses) {
          const ev = evaluateMolassesTimeline(f);
          (world as MolassesWorldHandles).updateForEvaluation(ev);
          postPipeline.renderFrame(
            ev,
            overrides,
            world.dofTargetWorld,
            world.cameraLens.focusRange,
            world.cameraLens.bokehScale,
          );
          renderMolassesOverlay2dLayer(overlayCtx, world as MolassesWorldHandles, ev, {
            showSubtitles: stateRef.current.showSubtitles,
            showLabels: stateRef.current.showLabels,
            skipVignette: fxActive,
          });
          soundEngine.update(ev, stateRef.current.playing);
        } else {
          const ev = evaluateTimeline(f);
          (world as WorldHandles).updateForEvaluation(ev);
          postPipeline.renderFrame(
            ev,
            overrides,
            world.dofTargetWorld,
            world.cameraLens.focusRange,
            world.cameraLens.bokehScale,
          );
          renderOverlay2dLayer(overlayCtx, world as WorldHandles, ev, {
            showSubtitles: stateRef.current.showSubtitles,
            showLabels: stateRef.current.showLabels,
            skipVignette: fxActive,
          });
          soundEngine.update(ev, stateRef.current.playing);
        }
        overlayCanvas.dataset.renderedFrame = String(Math.floor(f));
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

        const nextFrame = Math.min(
          Math.max(0, projectTotalFrames - 1),
          Math.max(0, Math.floor(currentSec * FPS)),
        );
        stateRef.current.frame = nextFrame;
        drawFrame(nextFrame);

        if (nextFrame !== stateRef.current.lastReportedFrame) {
          stateRef.current.lastReportedFrame = nextFrame;
          callbacksRef.current.onFrameChange(nextFrame);
        }

        if (nextFrame >= projectTotalFrames - 1) {
          stateRef.current.playing = false;
          audioEl?.pause();
          callbacksRef.current.onPlayStateChange(false);
          soundEngine.update(evalFrame(nextFrame), false);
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
        postPipeline,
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
        const audioEl = audioRef.current;
        if (audioEl) {
          audioEl.pause();
          audioEl.removeAttribute('src');
          audioEl.load();
        }
        soundEngine.dispose();
        soundEngineRef.current = null;
        postPipeline.dispose();
        disposeThreeSceneGraph(world.scene);
        world.dispose();
        assetManager.dispose();
        envTex?.dispose();
        renderer.dispose();
        engineRef.current = null;
      };
    }, [project.id, projectIsEmpty]);

    useImperativeHandle(ref, () => ({
      seekToFrame(targetFrame: number) {
        if (projectIsEmpty) return;
        const clamped = Math.max(0, Math.min(projectTotalFrames - 1, Math.floor(targetFrame)));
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
        if (projectIsEmpty) return;
        const eng = engineRef.current;
        if (!eng) return;
        const audioEl = audioRef.current;

        if (shouldPlay) {
          if (stateRef.current.frame >= projectTotalFrames - 1) {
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
          soundEngineRef.current?.update(evalFrame(stateRef.current.frame), false);
          eng.requestRender();
        }
      },

      getPreflightQc(): PreflightQcSummary | null {
        const eng = engineRef.current;
        if (!eng) return null;
        return buildProjectPreflightQc(isMolasses, eng.world.scene);
      },

      clearRenderSessionMedia() {
        stateRef.current.playing = false;
        callbacksRef.current.onPlayStateChange(false);
        const audioEl = audioRef.current;
        if (audioEl) {
          audioEl.pause();
          if (projectIsEmpty) {
            audioEl.removeAttribute('src');
            audioEl.load();
          }
        }
        const eng = engineRef.current;
        if (eng) {
          eng.exportBusy = false;
          eng.overlayCtx.clearRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
          eng.requestRender(stateRef.current.frame);
        }
      },

      capturePngDataUrl(): string | null {
        if (projectIsEmpty) return null;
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
        eng.postPipeline.setSize(VIDEO_WIDTH, VIDEO_HEIGHT);

        const fxActive = stateRef.current.enablePostprocessing;
        if (preparedDetail) {
          const ev = estimatePreparedFrame(preparedDetail, stateRef.current.frame);
          (eng.world as PreparedWorldHandles).updateForEvaluation(ev);
          eng.postPipeline.renderFrame(
            ev,
            { ...DEFAULT_POSTPROCESSING_OVERRIDES, enabled: fxActive },
            eng.world.dofTargetWorld,
            eng.world.cameraLens.focusRange,
            eng.world.cameraLens.bokehScale,
          );
          renderPreparedOverlay2dLayer(eng.overlayCtx, eng.world as PreparedWorldHandles, ev, {
            showSubtitles: stateRef.current.showSubtitles,
            showLabels: stateRef.current.showLabels,
            skipVignette: fxActive,
          });
        } else if (isMolasses) {
          const ev = evaluateMolassesTimeline(stateRef.current.frame);
          (eng.world as MolassesWorldHandles).updateForEvaluation(ev);
          eng.postPipeline.renderFrame(
            ev,
            { ...DEFAULT_POSTPROCESSING_OVERRIDES, enabled: fxActive },
            eng.world.dofTargetWorld,
            eng.world.cameraLens.focusRange,
            eng.world.cameraLens.bokehScale,
          );
          renderMolassesOverlay2dLayer(eng.overlayCtx, eng.world as MolassesWorldHandles, ev, {
            showSubtitles: stateRef.current.showSubtitles,
            showLabels: stateRef.current.showLabels,
            skipVignette: fxActive,
          });
        } else {
          const ev = evaluateTimeline(stateRef.current.frame);
          (eng.world as WorldHandles).updateForEvaluation(ev);
          eng.postPipeline.renderFrame(
            ev,
            { ...DEFAULT_POSTPROCESSING_OVERRIDES, enabled: fxActive },
            eng.world.dofTargetWorld,
            eng.world.cameraLens.focusRange,
            eng.world.cameraLens.bokehScale,
          );
          renderOverlay2dLayer(eng.overlayCtx, eng.world as WorldHandles, ev, {
            showSubtitles: stateRef.current.showSubtitles,
            showLabels: stateRef.current.showLabels,
            skipVignette: fxActive,
          });
        }
        renderCompositeFrame(exportCtx, eng.webglCanvas, overlayCanvas);

        const dataUrl = exportCanvas.toDataURL('image/png');
        eng.renderer.setSize(prevW, prevH, false);
        eng.postPipeline.setSize(prevW, prevH);
        eng.requestRender(stateRef.current.frame);
        return dataUrl;
      },

      async exportMp4(
        config: ExportConfig,
        onProgress: (progress: ExportProgress) => void,
        signal?: AbortSignal,
      ): Promise<ExportResultMeta> {
        if (projectIsEmpty || projectTotalFrames <= 0) {
          throw new Error('No active story scenes loaded in the Studio project shell.');
        }
        const eng = engineRef.current;
        const overlayCanvas = overlayCanvasRef.current;
        if (!eng || !overlayCanvas) throw new Error('Renderer not initialized');

        const preset = EXPORT_PRESETS[config.presetId];
        const range = buildExportRange(config.scope, config.sceneId, project);
        const filename = buildExportFilename(config, project);
        const fxEnabled = config.enablePostprocessing !== false;
        const useRapier = config.enableRapierPhysics !== false;
        const exportIncludesAudio = config.includeAudio && Boolean(project.audioSrc);

        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = preset.width;
        exportCanvas.height = preset.height;
        const exportCtx = exportCanvas.getContext('2d');
        if (!exportCtx) throw new Error('2D export context unavailable');

        // Dedicated final_master WebGLRenderer so preview/software-GL downgrades never leak into final export
        const finalProfile = QUALITY_PROFILES.final_master;
        const exportWebglCanvas = document.createElement('canvas');
        const exportRenderer = new THREE.WebGLRenderer({
          canvas: exportWebglCanvas,
          antialias: finalProfile.antialias,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false,
        });
        exportRenderer.setPixelRatio(finalProfile.pixelRatio);
        exportRenderer.setSize(preset.width, preset.height, false);
        exportRenderer.outputColorSpace = THREE.SRGBColorSpace;
        exportRenderer.toneMapping = THREE.ACESFilmicToneMapping;
        exportRenderer.toneMappingExposure = finalProfile.toneMappingExposure;
        exportRenderer.shadowMap.enabled = finalProfile.shadowMapEnabled;
        exportRenderer.shadowMap.type = THREE.PCFShadowMap;

        const exportAssetManager = new AssetPipelineManager();
        const { texture: exportEnvTex } = await exportAssetManager.createEnvironmentMap(exportRenderer);

        // Always build export world with full shadows enabled (isSoftwareGl=false)
        const exportWorld: AnyWorldHandles = preparedDetail
          ? buildPreparedWorld(exportRenderer, preparedDetail, false, {
              assetManager: exportAssetManager,
            })
          : isMolasses
            ? buildMolassesWorld(exportRenderer, false)
            : buildTaleorbitWorld(exportRenderer, false);
        exportWorld.scene.environment = exportEnvTex;

        if (preparedDetail) {
          const report = await (exportWorld as PreparedWorldHandles).assetsReady;
          if (report.failed.length > 0) {
            throw new Error(
              `Prepared assets failed to load before export: ${report.failed
                .map((issue) => `${issue.assetId} (${issue.message})`)
                .join('; ')}`,
            );
          }
          if (report.blocked.length > 0) {
            throw new Error(
              `Blocked prepared assets must not enter production: ${report.blocked
                .map((issue) => issue.assetId)
                .join(', ')}`,
            );
          }
        }

        if (useRapier && !preparedDetail) {
          try {
            const baked = isMolasses
              ? await getOrBakeMolassesRapierSimulation()
              : await getOrBakeRapierSimulation();
            exportWorld.setPhysicsSimulation(baked);
          } catch {
            exportWorld.setPhysicsSimulation(
              isMolasses
                ? buildAnalyticalMolassesDebris()
                : buildAnalyticalBallisticSimulation(),
            );
          }
        } else {
          exportWorld.setPhysicsSimulation(
            isMolasses
              ? buildAnalyticalMolassesDebris()
              : buildAnalyticalBallisticSimulation(),
          );
        }

        const exportPostPipeline = createTaleorbitPostPipeline(
          exportRenderer,
          exportWorld.scene,
          exportWorld.camera,
          {
            bloomObjects: exportWorld.bloomObjects,
            toneMappingExposure: finalProfile.toneMappingExposure,
            postPresets: isMolasses ? MOLASSES_POST_PRESETS : SHOT_POST_PRESETS,
          },
        );
        exportPostPipeline.setSize(preset.width, preset.height);

        const fxOverrides: PostprocessingOverrides = {
          ...DEFAULT_POSTPROCESSING_OVERRIDES,
          enabled: fxEnabled,
        };
        const sampleEv = evalFrame(range.startFrame);
        const activeEffects = exportPostPipeline.activeEffectsLabel(sampleEv, fxOverrides);
        const preflightQc = buildProjectPreflightQc(isMolasses, exportWorld.scene);

        const rendererDiagnostics: RendererDiagnostics = buildFinalExportDiagnostics({
          renderer: exportRenderer,
          width: preset.width,
          height: preset.height,
          environmentMapActive: true,
          postprocessingEnabled: fxEnabled,
          activeEffects,
          physicsEngine: exportWorld.physicsEngine,
        });

        stateRef.current.playing = false;
        audioRef.current?.pause();
        callbacksRef.current.onPlayStateChange(false);
        eng.exportBusy = true;

        const renderStartPerf = performance.now();

        try {
          if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');

          onProgress({
            pct: 1,
            status: 'Creating server render session & running preflight QC...',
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
              projectId: project.id,
              startFrame: range.startFrame,
              endFrame: range.endFrame,
              width: preset.width,
              height: preset.height,
              fps: project.fps,
              crf: preset.crf,
              includeAudio: exportIncludesAudio,
              filename,
              rendererDiagnostics,
              preflightQc,
            }),
          });
          if (!startRes.ok) throw new Error('Failed to start MP4 export session');
          const { sessionId } = (await startRes.json()) as { sessionId: string };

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
            if (preparedDetail) {
              const ev = estimatePreparedFrame(preparedDetail, absFrame);
              (exportWorld as PreparedWorldHandles).updateForEvaluation(ev);
              exportPostPipeline.renderFrame(
                ev,
                fxOverrides,
                exportWorld.dofTargetWorld,
                exportWorld.cameraLens.focusRange,
                exportWorld.cameraLens.bokehScale,
              );
              renderPreparedOverlay2dLayer(
                eng.overlayCtx,
                exportWorld as PreparedWorldHandles,
                ev,
                {
                  showSubtitles: config.includeSubtitles,
                  showLabels: config.includeLabels,
                  skipVignette: fxEnabled,
                },
              );
            } else if (isMolasses) {
              const ev = evaluateMolassesTimeline(absFrame);
              (exportWorld as MolassesWorldHandles).updateForEvaluation(ev);
              exportPostPipeline.renderFrame(
                ev,
                fxOverrides,
                exportWorld.dofTargetWorld,
                exportWorld.cameraLens.focusRange,
                exportWorld.cameraLens.bokehScale,
              );
              renderMolassesOverlay2dLayer(
                eng.overlayCtx,
                exportWorld as MolassesWorldHandles,
                ev,
                {
                  showSubtitles: config.includeSubtitles,
                  showLabels: config.includeLabels,
                  skipVignette: fxEnabled,
                },
              );
            } else {
              const ev = evaluateTimeline(absFrame);
              (exportWorld as WorldHandles).updateForEvaluation(ev);
              exportPostPipeline.renderFrame(
                ev,
                fxOverrides,
                exportWorld.dofTargetWorld,
                exportWorld.cameraLens.focusRange,
                exportWorld.cameraLens.bokehScale,
              );
              renderOverlay2dLayer(eng.overlayCtx, exportWorld as WorldHandles, ev, {
                showSubtitles: config.includeSubtitles,
                showLabels: config.includeLabels,
                skipVignette: fxEnabled,
              });
            }
            renderCompositeFrame(
              exportCtx,
              exportWebglCanvas,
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
              await new Promise((r) => setTimeout(r, 0));
            }
          }

          if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');

          onProgress({
            pct: 90,
            status: config.includeAudio
              ? 'Synthesizing procedural audio bed & muxing H.264/AAC via FFmpeg...'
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
            body: JSON.stringify({
              projectId: project.id,
              fps: project.fps,
              rendererDiagnostics,
              preflightQc,
            }),
          });
          if (!finRes.ok) {
            const errJson = (await finRes.json().catch(() => ({}))) as { error?: string };
            throw new Error(errJson.error || 'FFmpeg muxing failed');
          }
          const result = (await finRes.json()) as ExportResultMeta;

          onProgress({
            pct: 100,
            status: 'MP4 export & 8-point QC verification complete',
            phase: 'done',
            renderedFrames: range.frameCount,
            totalFrames: range.frameCount,
            fps: 0,
            etaSec: 0,
          });
          return result;
        } finally {
          exportPostPipeline.dispose();
          exportWorld.dispose();
          exportAssetManager.dispose();
          exportEnvTex.dispose();
          exportRenderer.dispose();
          exportRenderer.getContext()?.getExtension('WEBGL_lose_context')?.loseContext();
          eng.exportBusy = false;
          eng.requestRender(stateRef.current.frame);
        }
      },
    }));

    return (
      <div className="relative flex items-center justify-center w-full h-full">
        {project.audioSrc && (
          <audio
            ref={audioRef}
            src={project.audioSrc}
            preload="auto"
            onLoadedMetadata={(e) => {
              const el = e.currentTarget;
              if (stateRef.current.frame > 0) {
                el.currentTime = stateRef.current.frame / FPS;
              }
              callbacksRef.current.onAudioReady?.(el.duration);
            }}
          />
        )}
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

          {projectIsEmpty ? (
            <div
              data-testid="empty-project-shell"
              className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center select-none"
            >
              <div className="w-12 h-12 rounded-xl border border-[#2B3342] bg-[#141923] flex items-center justify-center mb-4 text-[#8D98AA]">
                <Play className="w-5 h-5 opacity-50" />
              </div>
              <h1 className="font-display text-lg font-semibold tracking-tight text-[#EDE7DB]">
                Empty Project Shell
              </h1>
              <p className="mt-1.5 text-xs text-[#8D98AA] max-w-[230px] leading-relaxed">
                Previous story unloaded. Rendering, physics, camera, audio, and QC systems are ready
                for a new creative project.
              </p>
            </div>
          ) : (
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
                  if (stateRef.current.frame >= projectTotalFrames - 1) {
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
                  soundEngineRef.current?.update(evalFrame(stateRef.current.frame), false);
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
          )}
        </div>
      </div>
    );
  },
);
