import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  Film,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { ActiveProjectDescriptor } from '../animation/activeProject';
import {
  EXPORT_PRESETS,
  buildExportFilename,
  buildExportRange,
  formatBytes,
  formatDurationEta,
  type ExportConfig,
  type ExportPresetId,
  type ExportResultMeta,
  type ExportScope,
} from '../animation/exportSpec';
import { validateMp4ResponsePayload } from '../animation/mp4Validation';
import { FPS, SCENES, formatTimecode, type SceneId } from '../animation/timeline';
import type { ExportProgress } from './CinemaStage';

interface ExportMp4ModalProps {
  open: boolean;
  project?: ActiveProjectDescriptor;
  isEmptyProject?: boolean;
  defaultEmptyFilename?: string;
  config: ExportConfig;
  rendering: boolean;
  progress: ExportProgress;
  result: ExportResultMeta | null;
  error: string | null;
  previewRendererInfo?: { mode: 'hardware_webgl' | 'software_gl'; gpu: string } | null;
  onChangeConfig: (next: ExportConfig) => void;
  onStartRender: () => void;
  onCancelRender: () => void;
  onResetResult: () => void;
  onClearCurrentVideo?: () => void;
  onClose: () => void;
}

export function ExportMp4Modal({
  open,
  project,
  isEmptyProject = false,
  defaultEmptyFilename = 'taleorbit_untitled_project.mp4',
  config,
  rendering,
  progress,
  result,
  error,
  previewRendererInfo,
  onChangeConfig,
  onStartRender,
  onCancelRender,
  onResetResult,
  onClearCurrentVideo,
  onClose,
}: ExportMp4ModalProps) {
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  if (!open) return null;

  const scenesList = project && project.scenes.length > 0 ? project.scenes : SCENES;
  const totalFrames = project ? project.totalFrames : 2193;
  const durationSec = project ? project.durationSec : 73.09;
  const activeFps = project?.fps ?? FPS;

  const range = isEmptyProject
    ? { startFrame: 0, endFrame: 0, frameCount: 0, startSec: 0, durationSec: 0 }
    : buildExportRange(config.scope, config.sceneId, project);
  const preset = EXPORT_PRESETS[config.presetId];
  const targetFilename = isEmptyProject
    ? defaultEmptyFilename
    : buildExportFilename(config, project);

  const handleClearVideo = () => {
    setDownloadError(null);
    const vid = videoRef.current;
    if (vid) {
      vid.pause();
      vid.removeAttribute('src');
      vid.load();
    }
    if (onClearCurrentVideo) {
      onClearCurrentVideo();
    } else {
      onResetResult();
    }
  };

  const setScope = (scope: ExportScope) => onChangeConfig({ ...config, scope });
  const setSceneId = (sceneId: SceneId) => onChangeConfig({ ...config, sceneId });
  const setPresetId = (presetId: ExportPresetId) => onChangeConfig({ ...config, presetId });

  const handleVerifiedDownload = async () => {
    if (!result || downloading) return;
    setDownloadError(null);
    setDownloading(true);
    try {
      const res = await fetch(result.downloadUrl, { credentials: 'same-origin' });
      const contentType = res.headers.get('content-type');
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const check = validateMp4ResponsePayload({
        status: res.status,
        contentType,
        bytes,
        minBytes: 1024,
      });
      if (!check.ok) {
        setDownloadError(check.reason);
        return;
      }

      const blob = new Blob([bytes], { type: 'video/mp4' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = result.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(
        `MP4 download failed verification: ${(err as Error).message || 'Network error'}`,
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
        className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#2B3240] bg-[#12161F] text-[#F1ECE2] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#222936] bg-[#161B26]">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#D97736]/15 text-[#E9BE72] border border-[#D97736]/30">
              <Film className="w-4 h-4" />
            </span>
            <div>
              <h2 id="export-modal-title" className="text-sm font-semibold text-[#FAF4EC]">
                Export MP4 Video
              </h2>
              <p className="text-[11px] text-[#949EAE] font-mono-tabular">
                H.264 · {activeFps} FPS · {preset.width}×{preset.height} · Final Master Profile
              </p>
            </div>
          </div>
          {!rendering && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Export Dialog"
              className="p-1.5 rounded-lg text-[#949EAE] hover:text-white hover:bg-[#232A38] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {rendering ? (
            <div className="space-y-4 py-2" data-testid="export-rendering-state">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[#FAF4EC]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#D97736]" />
                  {progress.status}
                </span>
                <span className="font-mono-tabular font-semibold text-[#E9BE72]">
                  {progress.pct}%
                </span>
              </div>

              <div className="w-full h-2.5 rounded-full bg-[#1E2431] overflow-hidden border border-[#2A3242]">
                <div
                  className="h-full bg-[#D97736] transition-all duration-150"
                  style={{ width: `${progress.pct}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#232A37] bg-[#161B25] p-3 text-center">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#8C96A6]">Frames</div>
                  <div className="text-xs font-mono-tabular text-[#FAF4EC] mt-0.5">
                    {progress.renderedFrames} / {progress.totalFrames}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#8C96A6]">Speed</div>
                  <div className="text-xs font-mono-tabular text-[#FAF4EC] mt-0.5">
                    {progress.fps > 0 ? `${progress.fps.toFixed(1)} fps` : 'FFmpeg'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#8C96A6]">ETA</div>
                  <div className="text-xs font-mono-tabular text-[#FAF4EC] mt-0.5">
                    {progress.phase === 'encoding'
                      ? 'Muxing...'
                      : progress.etaSec > 0
                        ? formatDurationEta(progress.etaSec)
                        : '—'}
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={onCancelRender}
                  className="px-4 py-2 rounded-lg border border-[#3B2A2C] bg-[#26191B] hover:bg-[#342023] text-xs font-semibold text-[#F4B4AE] transition-colors"
                >
                  Cancel Render
                </button>
              </div>
            </div>
          ) : result ? (
            <div className="space-y-4" data-testid="export-complete-state">
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#9EE3B0]">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    MP4 rendered ({(() => {
                      const report = result.audioMixReport;
                      const tracks = report?.includedTracks ?? [];
                      if (tracks.length > 0) return tracks.join(' + ');
                      const fallback: string[] = [];
                      if (report?.narrationIncluded) fallback.push('narration');
                      if (report?.proceduralBedIncluded) fallback.push('bed');
                      return fallback.length > 0 ? fallback.join(' + ') : 'video-only';
                    })()})
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-mono-tabular text-[#9AA3B2]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#9EE3B0]" />
                  ftyp verified
                </span>
              </div>

              {result.rendererDiagnostics && result.rendererDiagnostics.limitations.length > 0 && (
                <div
                  role="status"
                  className="rounded-lg border border-[#614A25] bg-[#241C11] px-3 py-2 text-[11px] text-[#F2D399] space-y-1"
                >
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Renderer Quality Limitation Notice</span>
                  </div>
                  {result.rendererDiagnostics.limitations.map((lim) => (
                    <div key={lim}>{lim}</div>
                  ))}
                </div>
              )}

              {downloadError && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#5B2A2D] bg-[#281618] px-3.5 py-2.5 text-xs text-[#F5B4AE]"
                >
                  {downloadError}
                </div>
              )}

              <div className="flex justify-center rounded-xl border border-[#262D3B] bg-[#0B0E14] p-3">
                <video
                  ref={videoRef}
                  data-testid="exported-mp4-preview"
                  src={result.previewUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="max-h-[260px] aspect-[9/16] rounded-lg bg-black"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#232A37] bg-[#161B25] p-3 text-center">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#8C96A6]">
                    Resolution
                  </div>
                  <div className="text-xs font-mono-tabular text-[#FAF4EC] mt-0.5">
                    {result.width}×{result.height}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#8C96A6]">
                    Duration
                  </div>
                  <div className="text-xs font-mono-tabular text-[#FAF4EC] mt-0.5">
                    {result.durationSec.toFixed(2)}s
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#8C96A6]">
                    File Size
                  </div>
                  <div className="text-xs font-mono-tabular text-[#FAF4EC] mt-0.5">
                    {formatBytes(result.bytes)}
                  </div>
                </div>
              </div>

              {/* Technical QC & Hash Summary */}
              <div className="rounded-xl border border-[#232A37] bg-[#141923] p-3 text-[11px] space-y-1 text-[#B6BDC9] font-mono-tabular">
                <div className="flex justify-between gap-2">
                  <span className="text-[#8C96A6]">Renderer:</span>
                  <span className="truncate">
                    {result.rendererDiagnostics?.rendererMode ?? 'unknown'} · AA:{' '}
                    {String(result.rendererDiagnostics?.actualAntialias ?? false)} · Shadows:{' '}
                    {String(result.rendererDiagnostics?.shadowMapEnabled ?? false)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#8C96A6]">Post-FX / Physics:</span>
                  <span className="truncate">
                    {result.rendererDiagnostics?.postprocessingEnabled
                      ? result.rendererDiagnostics.activeEffects?.join(', ') || 'On'
                      : 'Off'}{' '}
                    · {result.rendererDiagnostics?.physicsEngine ?? 'analytical'}
                  </span>
                </div>
                {result.preflightQc && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#8C96A6]">Preflight QC:</span>
                    <span>
                      Continuity:{result.preflightQc.continuity.passed}/
                      {result.preflightQc.continuity.total} · Clipping:
                      {result.preflightQc.cameraClipping.ok ? 'PASS' : 'FAIL'} · Tex:
                      {result.preflightQc.texturesAndMaterials
                        ? `${result.preflightQc.texturesAndMaterials.defects.length} defect(s)`
                        : 'n/a'}
                    </span>
                  </div>
                )}
                {result.qcSummary && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#8C96A6]">QC Probes:</span>
                    <span>
                      Black:{result.qcSummary.blackIntervals} Freeze:{result.qcSummary.freezeIntervals}{' '}
                      Peak:{result.qcSummary.maxVolumeDb ?? 'n/a'} dB
                    </span>
                  </div>
                )}
                {result.sha256 && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#8C96A6]">SHA-256:</span>
                    <span className="truncate max-w-[300px]">{result.sha256}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="clear-current-video-btn"
                    onClick={handleClearVideo}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#5B2A2D] bg-[#281618] hover:bg-[#371D20] text-xs font-semibold text-[#F5B4AE] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Current Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDownloadError(null);
                      onResetResult();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2C3444] bg-[#191F2B] hover:bg-[#222938] text-xs font-medium text-[#D8D3C8] transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Render Another</span>
                  </button>
                  {result.diagnosticsUrl && (
                    <a
                      href={result.diagnosticsUrl}
                      download={`taleorbit_diagnostics_${result.sessionId}.json`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2C3444] bg-[#191F2B] hover:bg-[#222938] text-xs font-medium text-[#D8D3C8] transition-colors"
                    >
                      <FileJson className="w-3.5 h-3.5" />
                      <span>Diagnostics</span>
                    </a>
                  )}
                </div>
                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleVerifiedDownload}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D97736] hover:bg-[#E28546] disabled:opacity-60 text-[#111318] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloading ? 'Verifying MP4...' : 'Download Verified MP4'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4" data-testid="export-config-state">
              {isEmptyProject && (
                <div
                  data-testid="export-empty-project-notice"
                  className="rounded-lg border border-[#2A3242] bg-[#151A24] px-3.5 py-2.5 text-xs text-[#C6CEDB]"
                >
                  No previous rendered video is loaded. The Studio is in an empty project shell (0
                  scenes) — author or load a story project before rendering an MP4.
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#5B2A2D] bg-[#281618] px-3.5 py-2.5 text-xs text-[#F5B4AE]"
                >
                  {error}
                </div>
              )}

              {previewRendererInfo?.mode === 'software_gl' && (
                <div className="rounded-lg border border-[#4E3E22] bg-[#1F1A12] px-3.5 py-2 text-[11px] text-[#E6C78A]">
                  Preview is running on software WebGL ({previewRendererInfo.gpu}). Final export uses
                  an isolated <span className="font-mono-tabular">final_master</span> renderer with
                  shadows and MSAA requested, and records actual GPU/AA diagnostics in the manifest.
                </div>
              )}

              {/* Range Selection */}
              <fieldset className="space-y-2" disabled={isEmptyProject}>
                <legend className="text-xs font-semibold text-[#D8D3C8]">Export Range</legend>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setScope('full')}
                    aria-pressed={config.scope === 'full'}
                    className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors disabled:opacity-50 ${
                      config.scope === 'full'
                        ? 'border-[#D97736] bg-[#D97736]/12 text-[#FAF4EC]'
                        : 'border-[#252C3A] bg-[#161B25] text-[#A4AEBD] hover:border-[#364053]'
                    }`}
                  >
                    <div className="text-xs font-semibold">Full Film</div>
                    <div className="text-[11px] text-[#949EAE] font-mono-tabular mt-0.5">
                      {isEmptyProject
                        ? '0 frames · 0.00s'
                        : `${totalFrames.toLocaleString()} frames · ${durationSec.toFixed(2)}s`}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScope('scene')}
                    aria-pressed={config.scope === 'scene'}
                    className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors ${
                      config.scope === 'scene'
                        ? 'border-[#D97736] bg-[#D97736]/12 text-[#FAF4EC]'
                        : 'border-[#252C3A] bg-[#161B25] text-[#A4AEBD] hover:border-[#364053]'
                    }`}
                  >
                    <div className="text-xs font-semibold">Single Scene Clip</div>
                    <div className="text-[11px] text-[#949EAE] font-mono-tabular mt-0.5">
                      Fast chapter render
                    </div>
                  </button>
                </div>

                {config.scope === 'scene' && !isEmptyProject && (
                  <div className="pt-1">
                    <label htmlFor="export-scene-select" className="sr-only">
                      Select Scene to Export
                    </label>
                    <select
                      id="export-scene-select"
                      value={config.sceneId}
                      onChange={(e) => setSceneId(e.target.value as SceneId)}
                      className="w-full rounded-lg border border-[#2C3444] bg-[#171C26] px-3 py-2 text-xs text-[#FAF4EC] focus:outline-none focus:border-[#D97736]"
                    >
                      {scenesList.map((sc) => {
                        const cnt = sc.endFrame - sc.startFrame;
                        return (
                          <option key={sc.id} value={sc.id}>
                            Scene {sc.id} · {sc.title} ({cnt} frames ·{' '}
                            {formatTimecode(sc.startSec)}–{formatTimecode(sc.endSec)})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </fieldset>

              {/* Resolution Preset */}
              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold text-[#D8D3C8]">
                  Resolution &amp; Quality
                </legend>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['master_1080', 'draft_720'] as ExportPresetId[]).map((pid) => {
                    const p = EXPORT_PRESETS[pid];
                    const selected = config.presetId === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => setPresetId(pid)}
                        aria-pressed={selected}
                        className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors ${
                          selected
                            ? 'border-[#D97736] bg-[#D97736]/12 text-[#FAF4EC]'
                            : 'border-[#252C3A] bg-[#161B25] text-[#A4AEBD] hover:border-[#364053]'
                        }`}
                      >
                        <div className="text-xs font-semibold">{p.label}</div>
                        <div className="text-[11px] text-[#949EAE] mt-0.5">{p.description}</div>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Burn-in, FX & Audio Options */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#D8D3C8]">
                  Layers, FX &amp; Audio
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <label className="flex items-center gap-2 rounded-lg border border-[#252C3A] bg-[#161B25] px-3 py-2 text-xs text-[#D8D3C8] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.includeSubtitles}
                      onChange={(e) =>
                        onChangeConfig({ ...config, includeSubtitles: e.target.checked })
                      }
                      className="accent-[#D97736]"
                    />
                    <span>Captions</span>
                  </label>
                  <label className="flex items-center gap-2 rounded-lg border border-[#252C3A] bg-[#161B25] px-3 py-2 text-xs text-[#D8D3C8] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.includeLabels}
                      onChange={(e) =>
                        onChangeConfig({ ...config, includeLabels: e.target.checked })
                      }
                      className="accent-[#D97736]"
                    />
                    <span>Labels</span>
                  </label>
                  <label className="flex items-center gap-2 rounded-lg border border-[#252C3A] bg-[#161B25] px-3 py-2 text-xs text-[#D8D3C8] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.includeAudio}
                      onChange={(e) =>
                        onChangeConfig({ ...config, includeAudio: e.target.checked })
                      }
                      className="accent-[#D97736]"
                    />
                    <span>Full Mix</span>
                  </label>
                  <label className="flex items-center gap-2 rounded-lg border border-[#252C3A] bg-[#161B25] px-3 py-2 text-xs text-[#D8D3C8] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.enablePostprocessing !== false}
                      onChange={(e) =>
                        onChangeConfig({ ...config, enablePostprocessing: e.target.checked })
                      }
                      className="accent-[#D97736]"
                    />
                    <span>Post-FX</span>
                  </label>
                  <label className="flex items-center gap-2 rounded-lg border border-[#252C3A] bg-[#161B25] px-3 py-2 text-xs text-[#D8D3C8] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.enableRapierPhysics !== false}
                      onChange={(e) =>
                        onChangeConfig({ ...config, enableRapierPhysics: e.target.checked })
                      }
                      className="accent-[#D97736]"
                    />
                    <span>Rapier Physics</span>
                  </label>
                </div>
              </div>

              {/* Output summary & primary CTA */}
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#222936]">
                <div className="min-w-0">
                  <div className="text-[11px] text-[#949EAE] truncate font-mono-tabular">
                    {targetFilename}
                  </div>
                  <div className="text-[11px] text-[#7D8798] font-mono-tabular">
                    {range.frameCount} frames · {range.durationSec.toFixed(2)}s
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 rounded-lg border border-[#2C3444] bg-[#191F2B] hover:bg-[#222938] text-xs font-medium text-[#D8D3C8] transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={isEmptyProject}
                    onClick={onStartRender}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D97736] hover:bg-[#E28546] disabled:opacity-45 disabled:pointer-events-none text-[#111318] text-xs font-semibold transition-colors"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Start MP4 Render</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
