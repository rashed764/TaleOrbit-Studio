import { BookOpen, Film, FolderOpen, PlayCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  EMPTY_PROJECT_SHELL,
  clearCachedProjectPreviewData,
  getActiveProjectDescriptor,
  resolveActiveProjectIdFromUrl,
  type ActiveProjectDescriptor,
} from './animation/activeProject';
import type { ExportConfig, ExportResultMeta } from './animation/exportSpec';
import {
  buildPreparedProjectDescriptor,
  estimatePreparedFrame,
  isPreparedProjectUrlId,
  preparedProjectIdFromUrlId,
} from './animation/preparedProject';
import { runPreflightQcAudit, type PreflightQcSummary } from './animation/qcChecks';
import { evaluateTimeline } from './animation/timeline';
import { BibleDrawer } from './components/BibleDrawer';
import { BottomTransportDock } from './components/BottomTransportDock';
import { CinemaStage, type CinemaStageHandle, type ExportProgress } from './components/CinemaStage';
import { ExportMp4Modal } from './components/ExportMp4Modal';
import { PreparedProjectPanel } from './components/PreparedProjectPanel';

function getInitialFrameFromUrl(project: ActiveProjectDescriptor): number {
  if (project.isEmpty || project.totalFrames <= 0) return 0;
  const params = new URLSearchParams(window.location.search);
  const sceneParam = params.get('scene');
  if (sceneParam) {
    const matched = project.scenes.find((s) => s.id === sceneParam.padStart(2, '0'));
    if (matched) return matched.startFrame;
  }
  const frameParam = Number(params.get('frame'));
  if (Number.isFinite(frameParam) && frameParam >= 0 && frameParam < project.totalFrames) {
    return Math.floor(frameParam);
  }
  return 0;
}

function getInitialFxPreference(): { initial: boolean; explicit: boolean } {
  const params = new URLSearchParams(window.location.search);
  const fx = params.get('fx');
  if (fx === '1' || fx === 'true') return { initial: true, explicit: true };
  if (fx === '0' || fx === 'false') return { initial: false, explicit: true };
  return { initial: false, explicit: false };
}

function buildFallbackPreflightQc(_project: ActiveProjectDescriptor): PreflightQcSummary {
  return runPreflightQcAudit(null);
}

export default function App() {
  const initialProjectIdRef = useRef<ReturnType<typeof resolveActiveProjectIdFromUrl>>(
    typeof window !== 'undefined' && !new URLSearchParams(window.location.search).has('project')
      ? 'prepared_LIGHTHOUSE-KEEPER-NOBODY-RESPECTED'
      : resolveActiveProjectIdFromUrl(),
  );
  const initialProjectId = initialProjectIdRef.current;
  const initialPreparedProjectId = preparedProjectIdFromUrlId(initialProjectId);
  const [activeProject, setActiveProject] = useState<ActiveProjectDescriptor>(() =>
    initialPreparedProjectId ? EMPTY_PROJECT_SHELL : getActiveProjectDescriptor(initialProjectId),
  );
  const [projectLoading, setProjectLoading] = useState(Boolean(initialPreparedProjectId));
  const [projectLoadError, setProjectLoadError] = useState<string | null>(null);
  const [projectsPanelOpen, setProjectsPanelOpen] = useState(false);
  const projectLoadRequestRef = useRef(0);
  const requestedPreparedIdRef = useRef<string | null>(initialPreparedProjectId);
  const stageRef = useRef<CinemaStageHandle | null>(null);
  const [frame, setFrame] = useState<number>(() =>
    initialPreparedProjectId ? 0 : getInitialFrameFromUrl(activeProject),
  );
  const [playing, setPlaying] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [bibleOpen, setBibleOpen] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(!activeProject.isEmpty);
  const [showLabels, setShowLabels] = useState(!activeProject.isEmpty);
  const initialFx = useMemo(() => getInitialFxPreference(), []);
  const fxUserLockedRef = useRef(initialFx.explicit);
  const [enablePostprocessing, setEnablePostprocessing] = useState(initialFx.initial);
  const [scoreMuted, setScoreMuted] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportConfig, setExportConfig] = useState<ExportConfig>({
    scope: 'full',
    sceneId: '01',
    presetId: 'master_1080',
    includeSubtitles: true,
    includeLabels: true,
    includeAudio: true,
    enablePostprocessing: true,
    enableRapierPhysics: true,
  });
  const [exportRendering, setExportRendering] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress>({
    pct: 0,
    status: '',
    phase: 'preparing',
    renderedFrames: 0,
    totalFrames: activeProject.totalFrames,
    fps: 0,
    etaSec: 0,
  });
  const [exportResult, setExportResult] = useState<ExportResultMeta | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [preflightQc, setPreflightQc] = useState<PreflightQcSummary | null>(null);
  const [previewRendererInfo, setPreviewRendererInfo] = useState<{
    mode: 'hardware_webgl' | 'software_gl';
    gpu: string;
  } | null>(null);
  const [latestRender, setLatestRender] = useState<{
    filename: string;
    bytes: number;
    previewUrl: string;
    downloadUrl: string;
  } | null>(null);
  const [previewMode, setPreviewMode] = useState<'stage' | 'mp4'>('stage');

  const refreshLatestRender = useCallback(async () => {
    try {
      const res = await fetch('/api/renders/latest');
      if (!res.ok) return;
      const data = (await res.json()) as {
        available?: boolean;
        filename?: string;
        bytes?: number;
        previewUrl?: string;
        downloadUrl?: string;
      };
      if (data.available && data.previewUrl && data.filename) {
        setLatestRender({
          filename: data.filename,
          bytes: data.bytes ?? 0,
          previewUrl: data.previewUrl,
          downloadUrl: data.downloadUrl ?? data.previewUrl,
        });
      } else {
        setLatestRender(null);
      }
    } catch {
      // ignore optional latest-render probe failure
    }
  }, []);

  useEffect(() => {
    void refreshLatestRender();
  }, [refreshLatestRender]);

  const loadPreparedProject = useCallback(async (
    rawProjectId: string,
    options: { preserveFrame?: boolean; updateUrl?: boolean } = {},
  ) => {
    const projectId = preparedProjectIdFromUrlId(rawProjectId) ?? rawProjectId;
    const requestId = ++projectLoadRequestRef.current;
    requestedPreparedIdRef.current = projectId;
    setProjectLoading(true);
    setProjectLoadError(null);
    try {
      const response = await fetch(`/api/prepared-projects/${encodeURIComponent(projectId)}`);
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? `Prepared project could not be loaded (${response.status})`);
      }
      const detail = await response.json();
      if (requestId !== projectLoadRequestRef.current) return;
      const descriptor = buildPreparedProjectDescriptor(detail);
      setActiveProject(descriptor);
      setProjectLoading(false);
      setPlaying(false);
      setPreflightQc(null);
      setShowSubtitles(true);
      setShowLabels(detail.projectId !== 'LIGHTHOUSE-KEEPER-NOBODY-RESPECTED');
      if (!options.preserveFrame) {
        const nextFrame = getInitialFrameFromUrl(descriptor);
        setFrame(nextFrame);
        requestAnimationFrame(() => stageRef.current?.seekToFrame(nextFrame));
      }
      if (options.updateUrl !== false) {
        const url = new URL(window.location.href);
        url.searchParams.set('project', descriptor.id);
        window.history.replaceState(null, '', url.toString());
      }
    } catch (err) {
      if (requestId !== projectLoadRequestRef.current) return;
      setProjectLoadError(err instanceof Error ? err.message : String(err));
      setProjectLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialPreparedProjectId) {
      void loadPreparedProject(initialPreparedProjectId);
    }
  }, [initialPreparedProjectId, loadPreparedProject]);

  const handleOpenPreparedProject = useCallback((projectId: string) => {
    setProjectsPanelOpen(false);
    void loadPreparedProject(projectId);
  }, [loadPreparedProject]);

  const handlePreparedProjectUpdated = useCallback((projectId: string) => {
    if (activeProject.id !== `prepared_${projectId}`) return;
    void loadPreparedProject(projectId, { preserveFrame: true, updateUrl: false });
  }, [activeProject.id, loadPreparedProject]);

  useEffect(() => {
    if (activeProject.isEmpty) {
      clearCachedProjectPreviewData();
    }
  }, [activeProject.isEmpty]);

  const evalNow = useMemo(
    () =>
      activeProject.prepared
        ? estimatePreparedFrame(activeProject.prepared, frame)
        : evaluateTimeline(frame),
    [activeProject, frame],
  );

  const handlePreviewProfileReady = useCallback(
    (info: { mode: 'hardware_webgl' | 'software_gl'; gpu: string }) => {
      setPreviewRendererInfo(info);
      if (!fxUserLockedRef.current) {
        setEnablePostprocessing(info.mode === 'hardware_webgl');
      }
      setPreflightQc(
        stageRef.current?.getPreflightQc() ?? buildFallbackPreflightQc(activeProject),
      );
    },
    [activeProject],
  );

  const handleTogglePostprocessing = useCallback(() => {
    fxUserLockedRef.current = true;
    setEnablePostprocessing((prev) => !prev);
  }, []);

  useEffect(() => {
    if (bibleOpen) {
      setPreflightQc(
        stageRef.current?.getPreflightQc() ?? buildFallbackPreflightQc(activeProject),
      );
    }
  }, [bibleOpen, activeProject]);

  const handleSeekFrame = useCallback((targetFrame: number) => {
    stageRef.current?.seekToFrame(targetFrame);
  }, []);

  const handleTogglePlay = useCallback(() => {
    stageRef.current?.setPlaying(!playing);
  }, [playing]);

  const handleSnapshotPng = useCallback(() => {
    const dataUrl = stageRef.current?.capturePngDataUrl();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `taleorbit_scene${evalNow.scene.id}_f${String(frame).padStart(4, '0')}.png`;
    link.click();
  }, [evalNow.scene.id, frame]);

  const handleOpenExportModal = useCallback(() => {
    if (activeProject.prepared?.validation.readiness === 'BLOCKED') {
      setExportError('This prepared package is BLOCKED. Resolve the listed validation errors before production export.');
      setExportModalOpen(true);
      return;
    }
    if (!exportRendering && !exportResult) {
      setExportConfig((prev) => ({
        ...prev,
        sceneId: evalNow.scene.id,
        includeSubtitles: showSubtitles,
        includeLabels: showLabels,
      }));
      setExportError(null);
    }
    setExportModalOpen(true);
  }, [activeProject.prepared, exportRendering, exportResult, evalNow.scene.id, showSubtitles, showLabels]);

  const handleStartExport = useCallback(async () => {
    if (!stageRef.current || exportRendering) return;
    if (activeProject.prepared?.validation.readiness === 'BLOCKED') {
      setExportError('Blocked prepared package: resolve validation errors before export.');
      return;
    }
    const ac = new AbortController();
    abortControllerRef.current = ac;
    setExportRendering(true);
    setExportError(null);
    setExportResult(null);
    setExportProgress({
      pct: 0,
      status: 'Initializing render...',
      phase: 'preparing',
      renderedFrames: 0,
      totalFrames: activeProject.totalFrames,
      fps: 0,
      etaSec: 0,
    });

    try {
      const res = await stageRef.current.exportMp4(exportConfig, setExportProgress, ac.signal);
      setExportResult(res);
      void refreshLatestRender();
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setExportError((err as Error).message || 'MP4 export failed');
      }
    } finally {
      abortControllerRef.current = null;
      setExportRendering(false);
    }
  }, [activeProject.prepared, activeProject.totalFrames, exportConfig, exportRendering]);

  const handleCancelExport = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const handleResetExportResult = useCallback(() => {
    if (exportResult?.sessionId) {
      void fetch(`/api/export/${exportResult.sessionId}`, { method: 'DELETE' }).catch(() => {});
    }
    setExportResult(null);
    setExportError(null);
  }, [exportResult]);

  const handleClearCurrentVideo = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    stageRef.current?.clearRenderSessionMedia();
    if (exportResult?.sessionId) {
      void fetch(`/api/export/${exportResult.sessionId}`, { method: 'DELETE' }).catch(() => {});
    }
    setExportRendering(false);
    setExportResult(null);
    setExportError(null);
    setExportProgress({
      pct: 0,
      status: '',
      phase: 'preparing',
      renderedFrames: 0,
      totalFrames: activeProject.totalFrames,
      fps: 0,
      etaSec: 0,
    });
  }, [exportResult, activeProject.totalFrames]);

  // Keyboard shortcuts: Space = Play/Pause, H = Hide/Show dock, ArrowLeft/Right = Step frame
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code === 'Space' && !exportModalOpen) {
        e.preventDefault();
        stageRef.current?.setPlaying(!playing);
      } else if ((e.key === 'h' || e.key === 'H') && !exportModalOpen) {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'ArrowLeft' && !exportModalOpen) {
        e.preventDefault();
        stageRef.current?.seekToFrame(Math.max(0, frame - 1));
      } else if (e.key === 'ArrowRight' && !exportModalOpen) {
        e.preventDefault();
        stageRef.current?.seekToFrame(
          Math.min(Math.max(0, activeProject.totalFrames - 1), frame + 1),
        );
      } else if (e.key === 'Escape') {
        if (exportModalOpen && !exportRendering) setExportModalOpen(false);
        else if (bibleOpen) setBibleOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playing, frame, bibleOpen, exportModalOpen, exportRendering, activeProject.totalFrames]);

  return (
    <div
      className="h-screen w-screen overflow-hidden bg-[#0C0F14] text-[#F1ECE2] flex flex-col"
      data-state={playing ? 'playing' : 'paused'}
      data-project={activeProject.id}
      data-scene={activeProject.isEmpty ? 'none' : evalNow.scene.id}
    >
      {/* Top Bar Contract: 3 zones — Wordmark | Concise Nav Links | 1 Primary CTA */}
      <header className="h-14 shrink-0 px-6 border-b border-[#1E2430] bg-[#0E1219] flex items-center justify-between gap-8 z-20">
        <a
          href="/"
          className="font-display text-lg font-bold tracking-tight text-[#FAF4EC] whitespace-nowrap shrink-0"
        >
          TALEORBIT
        </a>

        <nav
          aria-label="Story Chapters"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#A4AEBD]"
        >
          {activeProject.isEmpty ? (
            <span className="text-xs font-mono-tabular text-[#8C96A6]">
              {projectLoading ? 'Loading prepared package…' : 'Empty Project Shell · 0 active scenes'}
            </span>
          ) : activeProject.prepared ? (
            <>
              {activeProject.scenes.slice(0, 3).map((scene) => (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => handleSeekFrame(scene.startFrame)}
                  className="hover:text-white transition-colors whitespace-nowrap shrink-0 max-w-[150px] truncate"
                  title={scene.title}
                >
                  {scene.title}
                </button>
              ))}
              <span
                className={`rounded border px-2 py-1 text-[10px] font-mono whitespace-nowrap ${
                  activeProject.prepared.validation.readiness === 'READY_FOR_PRODUCTION'
                    ? 'border-[#2E5C43] bg-[#13251C] text-[#9BE3B4]'
                    : activeProject.prepared.validation.readiness === 'READY_WITH_WARNINGS'
                      ? 'border-[#5A4628] bg-[#211A10] text-[#E9BE72]'
                      : 'border-[#5A2E2E] bg-[#251415] text-[#F0A36B]'
                }`}
              >
                {activeProject.prepared.validation.readiness.replaceAll('_', ' ')}
              </span>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleSeekFrame(activeProject.scenes[0]?.startFrame ?? 0)}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                New England
              </button>
              <button
                type="button"
                onClick={() => handleSeekFrame(activeProject.scenes[4]?.startFrame ?? 0)}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Mount Tambora
              </button>
              <button
                type="button"
                onClick={() => handleSeekFrame(activeProject.scenes[6]?.startFrame ?? 0)}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Aerosols
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setBibleOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              bibleOpen ? 'text-[#E9BE72]' : 'hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Production Bible</span>
          </button>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setProjectsPanelOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2A303C] bg-[#161B24] text-xs font-medium text-[#E2DDD3] hover:text-white whitespace-nowrap shrink-0"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Projects</span>
          </button>
          <button
            type="button"
            onClick={() => setBibleOpen((prev) => !prev)}
            aria-label="Toggle Production Bible"
            className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2A303C] bg-[#161B24] text-xs font-medium text-[#E2DDD3] hover:text-white whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Bible</span>
          </button>
          {latestRender && !activeProject.isEmpty && (
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setPreviewMode((prev) => (prev === 'mp4' ? 'stage' : 'mp4'));
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                previewMode === 'mp4'
                  ? 'border-[#D97736] bg-[#D97736]/15 text-[#FAF4EC]'
                  : 'border-[#2A303C] bg-[#161B24] text-[#E2DDD3] hover:text-white'
              }`}
            >
              <PlayCircle className="w-3.5 h-3.5 text-[#E9BE72]" />
              <span>{previewMode === 'mp4' ? 'Live Stage' : 'Rendered MP4'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenExportModal}
            disabled={projectLoading}
            title={projectLoading ? 'Prepared project is still loading' : undefined}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FAF4EC] hover:bg-white text-[#11141B] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
          >
            <Film className="w-3.5 h-3.5" />
            <span>{exportRendering ? `Rendering ${exportProgress.pct}%` : 'Export MP4'}</span>
          </button>
        </div>
      </header>

      {/* Main Unobstructed 9:16 Cinema Viewport */}
      <main className="relative flex-1 min-h-0 flex items-center justify-center px-4 pt-3 pb-36">
        {projectLoading ? (
          <div className="text-center">
            <div className="mx-auto w-10 h-10 rounded-xl border border-[#2B3342] bg-[#141923] flex items-center justify-center text-[#E9BE72] animate-pulse">
              <FolderOpen className="w-5 h-5" />
            </div>
            <h1 className="mt-3 font-display text-base font-semibold text-[#EDE7DB]">Loading prepared project…</h1>
            <p className="mt-1 text-xs text-[#8D98AA]">Reading narration, manifest, license records and low-poly assets.</p>
          </div>
        ) : projectLoadError ? (
          <div className="max-w-md rounded-2xl border border-[#5A2E2E] bg-[#1C1214] p-6 text-center">
            <h1 className="text-base font-semibold text-[#F3E4E0]">Prepared project could not be loaded</h1>
            <p className="mt-2 text-xs text-[#F0A36B] break-words">{projectLoadError}</p>
            <div className="mt-4 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setProjectsPanelOpen(true)}
                className="px-3 py-2 rounded-lg bg-[#FAF4EC] text-[#11141B] text-xs font-semibold"
              >
                Open Projects
              </button>
              <button
                type="button"
                onClick={() => {
                  const projectId = requestedPreparedIdRef.current;
                  if (projectId) void loadPreparedProject(projectId);
                }}
                className="px-3 py-2 rounded-lg border border-[#3A4658] text-xs text-[#DCE4EE]"
              >
                Retry
              </button>
            </div>
          </div>
        ) : previewMode === 'mp4' && latestRender ? (
          <div className="relative flex items-center justify-center w-full h-full">
            <video
              data-testid="preview-rendered-mp4"
              src={latestRender.previewUrl}
              controls
              playsInline
              preload="metadata"
              className="aspect-[9/16] h-full max-h-[calc(100vh-220px)] w-auto rounded-xl border border-[#2A303C] bg-black shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
            />
          </div>
        ) : (
          <CinemaStage
            ref={stageRef}
            project={activeProject}
            initialFrame={frame}
            playing={playing}
            showSubtitles={showSubtitles}
            showLabels={showLabels}
            enablePostprocessing={enablePostprocessing}
            scoreMuted={scoreMuted}
            onFrameChange={setFrame}
            onPlayStateChange={setPlaying}
            onPreviewProfileReady={handlePreviewProfileReady}
          />
        )}
      </main>

      {/* Export MP4 Studio Modal */}
      <ExportMp4Modal
        open={exportModalOpen}
        project={activeProject}
        isEmptyProject={activeProject.isEmpty}
        defaultEmptyFilename={activeProject.defaultFilename}
        config={exportConfig}
        rendering={exportRendering}
        progress={exportProgress}
        result={exportResult}
        error={exportError}
        previewRendererInfo={previewRendererInfo}
        onChangeConfig={setExportConfig}
        onStartRender={handleStartExport}
        onCancelRender={handleCancelExport}
        onResetResult={handleResetExportResult}
        onClearCurrentVideo={handleClearCurrentVideo}
        onClose={() => {
          if (!exportRendering) setExportModalOpen(false);
        }}
      />

      {/* Collapsible Production Bible Drawer */}
      <BibleDrawer
        open={bibleOpen}
        project={activeProject}
        isEmptyProject={activeProject.isEmpty}
        activeSceneId={evalNow.scene.id}
        lastExportResult={exportResult}
        preflightQc={preflightQc}
        previewRendererInfo={previewRendererInfo}
        onClose={() => setBibleOpen(false)}
        onJumpToScene={(targetFrame) => {
          handleSeekFrame(targetFrame);
        }}
      />

      {/* Prepared Session 1 project intake & validation */}
      <PreparedProjectPanel
        open={projectsPanelOpen}
        activeProjectId={activeProject.id}
        onClose={() => setProjectsPanelOpen(false)}
        onOpenProject={handleOpenPreparedProject}
        onProjectUpdated={handlePreparedProjectUpdated}
      />

      {/* Unified Collapsible Bottom Transport Dock */}
      {!projectLoading && !projectLoadError && (
        <BottomTransportDock
        project={activeProject}
        frame={frame}
        activeSceneId={evalNow.scene.id}
        activeSceneTitle={evalNow.scene.title}
        playing={playing}
        collapsed={dockCollapsed}
        showSubtitles={showSubtitles}
        showLabels={showLabels}
        enablePostprocessing={enablePostprocessing}
        scoreMuted={scoreMuted}
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
        onTogglePlay={handleTogglePlay}
        onSeekFrame={handleSeekFrame}
        onToggleSubtitles={() => setShowSubtitles((prev) => !prev)}
        onToggleLabels={() => setShowLabels((prev) => !prev)}
        onTogglePostprocessing={handleTogglePostprocessing}
        onToggleScoreMute={() => setScoreMuted((prev) => !prev)}
        onSnapshotPng={handleSnapshotPng}
        />
      )}
    </div>
  );
}