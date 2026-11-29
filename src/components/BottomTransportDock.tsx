import {
  Camera,
  Captions,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Pause,
  Play,
  Sparkles,
  Tag,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ActiveProjectDescriptor } from '../animation/activeProject';
import {
  DURATION_SEC,
  FPS,
  SCENES,
  TOTAL_FRAMES,
  formatTimecode,
  type SceneId,
} from '../animation/timeline';

interface BottomTransportDockProps {
  project?: ActiveProjectDescriptor;
  frame: number;
  activeSceneId: SceneId;
  activeSceneTitle: string;
  playing: boolean;
  collapsed: boolean;
  showSubtitles: boolean;
  showLabels: boolean;
  enablePostprocessing: boolean;
  scoreMuted: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onSeekFrame: (frame: number) => void;
  onToggleSubtitles: () => void;
  onToggleLabels: () => void;
  onTogglePostprocessing: () => void;
  onToggleScoreMute: () => void;
  onSnapshotPng: () => void;
}

export function BottomTransportDock({
  project,
  frame,
  activeSceneId,
  activeSceneTitle,
  playing,
  collapsed,
  showSubtitles,
  showLabels,
  enablePostprocessing,
  scoreMuted,
  onToggleCollapse,
  onTogglePlay,
  onSeekFrame,
  onToggleSubtitles,
  onToggleLabels,
  onTogglePostprocessing,
  onToggleScoreMute,
  onSnapshotPng,
}: BottomTransportDockProps) {
  const isEmpty = project?.isEmpty ?? false;
  const scenesList = project ? project.scenes : SCENES;
  const totalFrames = project ? project.totalFrames : TOTAL_FRAMES;
  const totalDurationSec = project ? project.durationSec : DURATION_SEC;
  const currentSec = isEmpty ? 0 : frame / FPS;
  const maxSlider = Math.max(0, totalFrames - 1);
  const pct = totalFrames > 1 ? (frame / (totalFrames - 1)) * 100 : 0;

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(940px,95vw)] flex flex-col items-center pointer-events-none">
      {/* Collapse / Expand toggle tab */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Show Controls' : 'Hide Controls'}
        className="pointer-events-auto mb-1 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-t-lg border border-b-0 border-[#2A303C] bg-[#141821] text-[11px] font-medium text-[#C8CFD9] hover:text-white transition-colors"
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        <span>{collapsed ? 'Show Controls' : 'Hide Controls'}</span>
      </button>

      {!collapsed && (
        <div
          className="pointer-events-auto w-full rounded-xl border border-[#2A303C] bg-[#141821]/95 px-4 py-2.5 shadow-[0_16px_48px_rgba(0,0,0,0.6)] space-y-2"
          data-testid="bottom-transport-dock"
        >
          {/* Row 1: Play/Step + Scrubber + Timecode + Layer Toggles */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={isEmpty}
                onClick={() => onSeekFrame(Math.max(0, frame - 1))}
                aria-label="Previous Frame"
                className="p-2 rounded-lg text-[#B8C0CC] hover:text-white hover:bg-[#222836] disabled:opacity-35 disabled:pointer-events-none transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={isEmpty}
                onClick={onTogglePlay}
                aria-label={playing ? 'Pause' : 'Play'}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D97736] hover:bg-[#E28546] disabled:opacity-35 disabled:pointer-events-none text-[#111318] text-xs font-semibold transition-colors whitespace-nowrap"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{playing ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                disabled={isEmpty}
                onClick={() => onSeekFrame(Math.min(maxSlider, frame + 1))}
                aria-label="Next Frame"
                className="p-2 rounded-lg text-[#B8C0CC] hover:text-white hover:bg-[#222836] disabled:opacity-35 disabled:pointer-events-none transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Timeline Scrubber */}
            <div className="flex-1 min-w-[180px] flex items-center gap-3">
              <input
                type="range"
                aria-label="Timeline Frame Scrubber"
                disabled={isEmpty}
                min={0}
                max={maxSlider}
                value={isEmpty ? 0 : frame}
                onChange={(e) => onSeekFrame(Number(e.target.value))}
                style={{
                  background: `linear-gradient(to right, #D97736 0%, #D97736 ${pct}%, #272E3B ${pct}%, #272E3B 100%)`,
                }}
                className="studio-scrubber w-full h-1.5 rounded-full disabled:opacity-40"
              />
            </div>

            {/* Timecode & Frame Readout */}
            <div className="font-mono-tabular text-xs text-[#D8D3C8] shrink-0 whitespace-nowrap">
              <span>{formatTimecode(currentSec)}</span>
              <span className="text-[#6E7787] mx-1">/</span>
              <span className="text-[#9AA3B2]">{formatTimecode(totalDurationSec)}</span>
              <span className="text-[#6E7787] mx-1.5">·</span>
              <span className="text-[#9AA3B2]">F{String(isEmpty ? 0 : frame).padStart(4, '0')}</span>
            </div>

            {/* Quick Layer Toggles */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onToggleSubtitles}
                aria-pressed={showSubtitles}
                aria-label="Toggle Captions"
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  showSubtitles
                    ? 'bg-[#252D3B] text-[#FAF4EC]'
                    : 'text-[#848D9D] hover:text-[#D8D3C8]'
                }`}
              >
                <Captions className="w-3.5 h-3.5" />
                <span>Captions</span>
              </button>
              <button
                type="button"
                onClick={onToggleLabels}
                aria-pressed={showLabels}
                aria-label="Toggle Labels"
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  showLabels
                    ? 'bg-[#252D3B] text-[#FAF4EC]'
                    : 'text-[#848D9D] hover:text-[#D8D3C8]'
                }`}
              >
                <Tag className="w-3.5 h-3.5" />
                <span>Labels</span>
              </button>
              <button
                type="button"
                onClick={onTogglePostprocessing}
                aria-pressed={enablePostprocessing}
                aria-label="Toggle Postprocessing FX"
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  enablePostprocessing
                    ? 'bg-[#D97736]/25 text-[#F6C88A] border border-[#D97736]/40'
                    : 'text-[#848D9D] hover:text-[#D8D3C8]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>FX</span>
              </button>
              <button
                type="button"
                onClick={onToggleScoreMute}
                aria-pressed={!scoreMuted}
                aria-label={scoreMuted ? 'Unmute Ambient Score' : 'Mute Ambient Score'}
                className={`p-1.5 rounded-md transition-colors ${
                  !scoreMuted ? 'bg-[#252D3B] text-[#FAF4EC]' : 'text-[#848D9D] hover:text-[#D8D3C8]'
                }`}
              >
                {scoreMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onSnapshotPng}
                aria-label="Save Frame PNG"
                className="p-1.5 rounded-md text-[#B8C0CC] hover:text-white hover:bg-[#252D3B] transition-colors"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Row 2: Scene Jump Bar + Active Beat */}
          <div className="flex items-center justify-between gap-3 pt-1 border-t border-[#222833]">
            {isEmpty ? (
              <>
                <div className="text-[11px] font-mono-tabular text-[#8A93A3]">
                  0 active scenes · Timeline cleared
                </div>
                <div className="hidden sm:block text-xs text-[#9AA3B2] truncate max-w-[300px]">
                  Empty Project Shell
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-1 overflow-x-auto py-0.5">
                  {scenesList.map((sc) => {
                    const isActive = sc.id === activeSceneId;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => onSeekFrame(sc.startFrame)}
                        aria-label={`Scene ${sc.id}: ${sc.title}`}
                        className={`px-2 py-1 rounded text-[11px] font-mono-tabular font-medium transition-colors whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'bg-[#D97736] text-[#111318] font-semibold'
                            : 'bg-[#1C222D] text-[#A2ABB9] hover:text-white hover:bg-[#252D3C]'
                        }`}
                      >
                        {sc.id}
                      </button>
                    );
                  })}
                </div>
                <div className="hidden sm:block text-xs text-[#B6BDC9] truncate max-w-[300px]">
                  Scene {activeSceneId} · {activeSceneTitle}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
