import { X } from 'lucide-react';
import { useState } from 'react';
import { CHARACTER_BIBLE, ENVIRONMENT_BIBLE, PROP_BIBLE } from '../animation/continuity';
import { SCENES, formatTimecode, type SceneId } from '../animation/timeline';

interface BibleDrawerProps {
  open: boolean;
  activeSceneId: SceneId;
  onClose: () => void;
  onJumpToScene: (frame: number) => void;
}

type TabKey = 'scenes' | 'characters' | 'environments' | 'props';

export function BibleDrawer({
  open,
  activeSceneId,
  onClose,
  onJumpToScene,
}: BibleDrawerProps) {
  const [tab, setTab] = useState<TabKey>('scenes');

  if (!open) return null;

  const char01 = CHARACTER_BIBLE['CHAR-01'];

  return (
    <aside
      aria-label="Production Bible and Timing Sheet"
      className="fixed top-14 right-4 bottom-24 z-30 w-[min(440px,92vw)] rounded-xl border border-[#2B313D] bg-[#131720] text-[#F1ECE2] shadow-2xl flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#252B36]">
        <div>
          <h2 className="font-display text-base font-semibold tracking-tight text-[#FAF4EC]">
            Production Bible &amp; Shot Sheet
          </h2>
          <p className="text-xs text-[#9AA3B2]">
            1080×1920 · 30 FPS · 73.09s Audio Master Clock
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Production Bible"
          className="p-2 rounded-lg text-[#9AA3B2] hover:text-white hover:bg-[#1E2430] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Segmented Tabs */}
      <div className="flex items-center gap-1 p-2 border-b border-[#252B36] bg-[#0F131A]">
        {(
          [
            ['scenes', 'Scenes (11)'],
            ['characters', 'Character'],
            ['environments', 'Worlds (5)'],
            ['props', 'Props (4)'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === key
                ? 'bg-[#262E3D] text-[#FAF4EC]'
                : 'text-[#8F98A8] hover:text-[#E2DDD3]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
        {tab === 'scenes' &&
          SCENES.map((sc) => {
            const isActive = sc.id === activeSceneId;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onJumpToScene(sc.startFrame)}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  isActive
                    ? 'border-[#D97736] bg-[#1C212C]'
                    : 'border-[#252B36] bg-[#161B24] hover:border-[#3A4354]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-[#FAF4EC]">
                    {sc.id}. {sc.title}
                  </span>
                  <span className="font-mono-tabular text-xs text-[#D9A760] shrink-0">
                    {formatTimecode(sc.startSec)}–{formatTimecode(sc.endSec)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#B6BDC9] leading-relaxed">
                  {sc.narrationSummary}
                </p>
                <div className="mt-2 flex items-center gap-2 text-[11px] text-[#8A93A3] font-mono-tabular">
                  <span>{sc.envId}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Frames {sc.startFrame}–{sc.endFrame}
                  </span>
                </div>
              </button>
            );
          })}

        {tab === 'characters' && (
          <div className="p-3.5 rounded-lg border border-[#252B36] bg-[#161B24] space-y-3">
            <div className="flex items-baseline justify-between">
              <h3 className="font-semibold text-[#FAF4EC]">
                {char01.id} — {char01.name}
              </h3>
              <span className="font-mono-tabular text-xs text-[#9AA3B2]">
                Lip Sync: {char01.lipSyncMode}
              </span>
            </div>
            <p className="text-xs text-[#B6BDC9] leading-relaxed">{char01.notes}</p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              {Object.entries(char01.palette).map(([key, hex]) => (
                <div key={key} className="flex items-center gap-2 text-xs text-[#C8CFD9]">
                  <span
                    className="w-4 h-4 rounded border border-white/20 shrink-0"
                    style={{ backgroundColor: hex }}
                  />
                  <span className="capitalize">{key}</span>
                  <span className="font-mono-tabular text-[11px] text-[#8A93A3] ml-auto">
                    {hex}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-xs text-[#8A93A3] pt-1">
              Appears in Scenes: {char01.appearingScenes.join(', ')}
            </p>
          </div>
        )}

        {tab === 'environments' &&
          ENVIRONMENT_BIBLE.map((env) => (
            <div
              key={env.id}
              className="p-3.5 rounded-lg border border-[#252B36] bg-[#161B24] space-y-2"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-semibold text-[#FAF4EC]">
                  {env.id} — {env.name}
                </h3>
                <span className="text-xs text-[#D9A760] shrink-0">{env.era}</span>
              </div>
              <p className="text-xs text-[#B6BDC9] leading-relaxed">{env.continuityNotes}</p>
              <ul className="text-xs text-[#8E98A8] space-y-0.5 list-disc list-inside">
                {env.landmarks.map((lm) => (
                  <li key={lm}>{lm}</li>
                ))}
              </ul>
            </div>
          ))}

        {tab === 'props' &&
          PROP_BIBLE.map((prop) => (
            <div
              key={prop.id}
              className="p-3.5 rounded-lg border border-[#252B36] bg-[#161B24] space-y-1.5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-semibold text-[#FAF4EC]">
                  {prop.id} — {prop.name}
                </h3>
                <span className="font-mono-tabular text-[11px] text-[#8A93A3]">
                  Scenes {prop.appearingScenes.join(', ')}
                </span>
              </div>
              <p className="text-xs text-[#9AA3B2]">{prop.material}</p>
              <p className="text-xs text-[#C2C8D2] leading-relaxed">{prop.stateProgression}</p>
            </div>
          ))}
      </div>
    </aside>
  );
}
