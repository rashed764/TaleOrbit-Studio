import { CheckCircle2, Download, Film, Loader2, RotateCcw, X } from 'lucide-react';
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
import { FPS, SCENES, formatTimecode, type SceneId } from '../animation/timeline';
import type { ExportProgress } from './CinemaStage';

interface ExportMp4ModalProps {
  open: boolean;
  config: ExportConfig;
  rendering: boolean;
  progress: ExportProgress;
  result: ExportResultMeta | null;
  error: string | null;
  onChangeConfig: (next: ExportConfig) => void;
  onStartRender: () => void;
  onCancelRender: () => void;
  onResetResult: () => void;
  onClose: () => void;
}

export function ExportMp4Modal({
  open,
  config,
  rendering,
  progress,
  result,
  error,
  onChangeConfig,
  onStartRender,
  onCancelRender,
  onResetResult,
  onClose,
}: ExportMp4ModalProps) {
  if (!open) return null;

  const range = buildExportRange(config.scope, config.sceneId);
  const preset = EXPORT_PRESETS[config.presetId];
  const targetFilename = buildExportFilename(config);

  const setScope = (scope: ExportScope) => onChangeConfig({ ...config, scope });
  const setSceneId = (sceneId: SceneId) => onChangeConfig({ ...config, sceneId });
  const setPresetId = (presetId: ExportPresetId) => onChangeConfig({ ...config, presetId });

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
        className="w-full max-w-lg rounded-2xl border border-[#2B3240] bg-[#12161F] text-[#F1ECE2] shadow-2xl overflow-hidden"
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
                H.264 · {FPS} FPS · {preset.width}×{preset.height}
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
        <div className="p-5 space-y-5">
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
              <div className="flex items-center gap-2 text-xs font-medium text-[#9EE3B0]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>MP4 rendered and audio muxed successfully</span>
              </div>

              <div className="flex justify-center rounded-xl border border-[#262D3B] bg-[#0B0E14] p-3">
                <video
                  data-testid="exported-mp4-preview"
                  src={result.previewUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="max-h-[300px] aspect-[9/16] rounded-lg bg-black"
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

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={onResetResult}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2C3444] bg-[#191F2B] hover:bg-[#222938] text-xs font-medium text-[#D8D3C8] transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Render Another</span>
                </button>
                <a
                  href={result.downloadUrl}
                  download={result.filename}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D97736] hover:bg-[#E28546] text-[#111318] text-xs font-semibold transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download MP4</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="space-y-4" data-testid="export-config-state">
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#5B2A2D] bg-[#281618] px-3.5 py-2.5 text-xs text-[#F5B4AE]"
                >
                  {error}
                </div>
              )}

              {/* Range Selection */}
              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold text-[#D8D3C8]">Export Range</legend>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setScope('full')}
                    aria-pressed={config.scope === 'full'}
                    className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors ${
                      config.scope === 'full'
                        ? 'border-[#D97736] bg-[#D97736]/12 text-[#FAF4EC]'
                        : 'border-[#252C3A] bg-[#161B25] text-[#A4AEBD] hover:border-[#364053]'
                    }`}
                  >
                    <div className="text-xs font-semibold">Full Film (01–11)</div>
                    <div className="text-[11px] text-[#949EAE] font-mono-tabular mt-0.5">
                      2,193 frames · 73.09s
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

                {config.scope === 'scene' && (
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
                      {SCENES.map((sc) => {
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

              {/* Burn-in & Audio Options */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#D8D3C8]">Layers &amp; Audio</div>
                <div className="grid grid-cols-3 gap-2">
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
                    <span>Narration</span>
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
                    onClick={onStartRender}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D97736] hover:bg-[#E28546] text-[#111318] text-xs font-semibold transition-colors"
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
