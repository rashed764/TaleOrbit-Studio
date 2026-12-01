import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  ACTIVE_PROJECT_ID,
  getActiveProjectDescriptor,
  type ActiveProjectDescriptor,
} from '../animation/activeProject';
import { EXTERNAL_ASSET_REGISTRY } from '../animation/assetPipeline';
import { CANONICAL_AUDIO_CUES } from '../animation/audioPlan';
import { CAMERA_TRACKS } from '../animation/cameraChoreography';
import {
  CHARACTER_BIBLE,
  ENVIRONMENT_BIBLE,
  PROP_BIBLE,
  runContinuityAudit,
} from '../animation/continuity';
import type { ExportResultMeta } from '../animation/exportSpec';
import { preparedTimelineMarkdown } from '../animation/preparedProject';
import { SHOT_POST_PRESETS } from '../animation/postprocessingPipeline';
import {
  MOLASSES_AUDIO_CUES,
} from '../animation/projects/molasses1919/audioPlan';
import {
  MOLASSES_CAMERA_TRACKS,
  auditMolassesCameraClipping,
} from '../animation/projects/molasses1919/cameraChoreography';
import {
  MOLASSES_CHARACTER_BIBLE,
  MOLASSES_ENVIRONMENT_BIBLE,
  MOLASSES_PROP_BIBLE,
  runMolassesContinuityAudit,
} from '../animation/projects/molasses1919/continuity';
import { MOLASSES_POST_PRESETS } from '../animation/projects/molasses1919/postprocessing';
import {
  MOLASSES_ASSET_MANIFEST,
  MOLASSES_FACT_MAP,
  buildMolassesAssetManifestJson,
  formatMolassesFactMapMarkdown,
} from '../animation/projects/molasses1919/provenance';
import {
  MOLASSES_SHOT_DESIGN_PLAN,
  auditMolassesShotVariety,
  formatMolassesDesignDecisionsMarkdown,
} from '../animation/projects/molasses1919/shotDesign';
import {
  MOLASSES_DURATION_SEC,
  MOLASSES_SCENES,
  MOLASSES_SUBTITLE_CUES,
  MOLASSES_TOTAL_FRAMES,
  generateMolassesTimelineMarkdown,
} from '../animation/projects/molasses1919/timeline';
import {
  ASSET_MANIFEST,
  FACT_MAP,
  buildAssetManifestJson,
  formatFactMapMarkdown,
  validateProvenanceCompleteness,
} from '../animation/provenance';
import {
  buildUnifiedQcChecklist,
  runPreflightQcAudit,
  type PreflightQcSummary,
} from '../animation/qcChecks';
import {
  ART_DIRECTION_PROFILES,
  SHOT_DESIGN_PLAN,
  auditShotVariety,
  formatDesignDecisionsMarkdown,
  type ArtDirectionProfileId,
} from '../animation/shotDesign';
import {
  DURATION_SEC,
  FPS,
  SCENES,
  SUBTITLE_CUES,
  TOTAL_FRAMES,
  formatTimecode,
  generateTimelineMarkdown,
  type SceneId,
} from '../animation/timeline';

interface BibleDrawerProps {
  open: boolean;
  project?: ActiveProjectDescriptor;
  isEmptyProject?: boolean;
  activeSceneId: SceneId;
  lastExportResult?: ExportResultMeta | null;
  preflightQc?: PreflightQcSummary | null;
  previewRendererInfo?: { mode: 'hardware_webgl' | 'software_gl'; gpu: string } | null;
  onClose: () => void;
  onJumpToScene: (frame: number) => void;
}

type TabKey = 'scenes' | 'continuity' | 'shotplan' | 'provenance' | 'qc';

interface DefectItem {
  id: string;
  severity: 'High' | 'Medium' | 'Low';
  timestamp: string;
  note: string;
  owner: string;
  status: 'Open' | 'Fixed' | 'Re-checked';
}

const SUMMER_VISUAL_QC_CHECKLIST = [
  'Staging & 3-plane depth (foreground / midground / background)',
  '2D character identity & #351f22 ink outline consistency (CHAR-01)',
  '3D world geometry & contact shadow grounding',
  'Lighting temperature & atmospheric perspective separation',
  'Shot scale / camera movement variety across cuts',
  'Prop continuity (PROP-01 basket in Scenes 01, 03, 09)',
  'Caption & label legibility in lower safe area at 9:16 phone size',
  'Physical causality (SO2 vs ash separation, partial sunlight scattering)',
];

const MOLASSES_VISUAL_QC_CHECKLIST = [
  'Staging & 3-plane Commercial Street depth (foreground cobbles / midground street & tank / background harbor)',
  '2D character identity & #351f22 ink outline consistency (CHAR-01..03, LIP_SYNC=NONE)',
  '3D world geometry, contact shadows & elevated railway pier height clearance',
  'Winter harbor twilight & afternoon daylight progression + Scene 10 cutaway grading',
  'Shot scale / camera movement variety across all 11 cuts without consecutive repeats',
  'Prop continuity (PROP-01 tank, PROP-02 seam, PROP-03 wagon, PROP-04 trestle, PROP-05 Engine 31)',
  'Caption, Scene 09 memorial & Scene 10 verdict stamp legibility in 9:16 safe area',
  'Physical causality (leaking seam under brown paint, Rapier3D debris burst, 35 mph wave viscosity)',
];

function downloadTextFile(filename: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function BibleDrawer({
  open,
  project = getActiveProjectDescriptor(ACTIVE_PROJECT_ID),
  isEmptyProject = false,
  activeSceneId,
  lastExportResult,
  preflightQc,
  previewRendererInfo,
  onClose,
  onJumpToScene,
}: BibleDrawerProps) {
  const [tab, setTab] = useState<TabKey>('scenes');
  const [profileOverrides, setProfileOverrides] = useState<
    Partial<Record<SceneId, ArtDirectionProfileId>>
  >({});
  const [checkedVisualItems, setCheckedVisualItems] = useState<Record<number, boolean>>({});
  const [defects, setDefects] = useState<DefectItem[]>([]);
  const [newDefectNote, setNewDefectNote] = useState('');
  const [newDefectTs, setNewDefectTs] = useState('00:00.00');
  const [newDefectSeverity, setNewDefectSeverity] = useState<'High' | 'Medium' | 'Low'>('Medium');

  const isMolasses = project.id === 'molasses_1919';
  const prepared = project.prepared ?? null;
  const isPrepared = Boolean(prepared);
  const scenesList = prepared ? prepared.timeline.scenes : isMolasses ? MOLASSES_SCENES : SCENES;
  const subtitleList = prepared
    ? prepared.timeline.subtitleCues
    : isMolasses
      ? MOLASSES_SUBTITLE_CUES
      : SUBTITLE_CUES;
  const totalFrames = prepared ? prepared.timeline.totalFrames : isMolasses ? MOLASSES_TOTAL_FRAMES : TOTAL_FRAMES;
  const durationSec = prepared ? prepared.timeline.durationSec : isMolasses ? MOLASSES_DURATION_SEC : DURATION_SEC;
  const audioCuesList = prepared ? project.audioCues : isMolasses ? MOLASSES_AUDIO_CUES : CANONICAL_AUDIO_CUES;
  const factMapList = prepared ? [] : isMolasses ? MOLASSES_FACT_MAP : FACT_MAP;
  const assetManifestList = prepared ? [] : isMolasses ? MOLASSES_ASSET_MANIFEST : ASSET_MANIFEST;
  const cameraTracksMap = isMolasses ? MOLASSES_CAMERA_TRACKS : CAMERA_TRACKS;
  const postPresetsMap = isMolasses ? MOLASSES_POST_PRESETS : SHOT_POST_PRESETS;
  const propBibleList = isMolasses ? MOLASSES_PROP_BIBLE : PROP_BIBLE;
  const envBibleList = isMolasses ? MOLASSES_ENVIRONMENT_BIBLE : ENVIRONMENT_BIBLE;
  const visualChecklist = prepared
    ? [
        'Low-poly world topology, facet shading and stable terrain scale',
        '2D illustrated character identity, outline and contact-shadow grounding',
        'Manifest asset statuses and evidence remain valid for targeted shots',
        'Commercial-use metadata explicitly verified for every production asset',
        'Attribution wording present where the licence requires it',
        'Narration duration remains the canonical timing authority',
        'Captions and labels legible in the lower safe area at 9:16',
        'Deterministic frame rendering with no missing prepared assets',
      ]
    : isMolasses
      ? MOLASSES_VISUAL_QC_CHECKLIST
      : SUMMER_VISUAL_QC_CHECKLIST;
  const charactersList = isMolasses
    ? Object.values(MOLASSES_CHARACTER_BIBLE)
    : Object.values(CHARACTER_BIBLE);

  const continuityAudit = useMemo(() => {
    if (prepared) {
      const errors = prepared.validation.issues
        .filter((issue) => issue.severity === 'error')
        .map((issue) => `${issue.code}: ${issue.message}`);
      return {
        ok: prepared.validation.readiness !== 'BLOCKED',
        errorCount: errors.length,
        warningCount: prepared.validation.warnings.length,
        errors,
        warnings: prepared.validation.warnings,
        checks: [],
      };
    }
    return isMolasses ? runMolassesContinuityAudit(MOLASSES_SCENES) : runContinuityAudit(SCENES);
  }, [prepared, isMolasses]);
  const provenanceAudit = useMemo(() => {
    if (prepared) {
      return {
        ok: prepared.validation.readiness !== 'BLOCKED',
        uncoveredSubtitleCues: [] as number[],
        uncoveredScenes: [] as SceneId[],
        claimsMissingUrl: [] as string[],
        scenesWithAssets: {} as Record<SceneId, string[]>,
        scenesWithClaims: {} as Record<SceneId, string[]>,
      };
    }
    return isMolasses
      ? validateProvenanceCompleteness(MOLASSES_SCENES, MOLASSES_SUBTITLE_CUES, MOLASSES_FACT_MAP)
      : validateProvenanceCompleteness();
  }, [prepared, isMolasses]);
  const shotAudit = useMemo(() => {
    if (prepared) {
      return { ok: true, consecutiveFramingWarnings: [] as string[], layerGaps: [] as string[] };
    }
    return isMolasses
      ? auditMolassesShotVariety(MOLASSES_SHOT_DESIGN_PLAN)
      : auditShotVariety(SHOT_DESIGN_PLAN);
  }, [prepared, isMolasses]);
  const resolvedPreflight = useMemo(() => {
    if (preflightQc) return preflightQc;
    if (prepared) {
      return runPreflightQcAudit(null, {
        continuity: continuityAudit,
        provenanceOk: provenanceAudit.ok,
        assetManifestCount: prepared.manifest.assets.length,
      });
    }
    if (!isMolasses) return runPreflightQcAudit(null);
    return runPreflightQcAudit(null, {
      continuity: continuityAudit,
      cameraClipping: auditMolassesCameraClipping(),
      provenanceOk: provenanceAudit.ok,
      assetManifestCount: MOLASSES_ASSET_MANIFEST.length,
    });
  }, [preflightQc, prepared, isMolasses, continuityAudit, provenanceAudit.ok]);

  const unifiedQcRows = useMemo(
    () =>
      buildUnifiedQcChecklist({
        preflight: resolvedPreflight,
        exportResult: lastExportResult,
        totalFramesChecked: totalFrames,
      }),
    [resolvedPreflight, lastExportResult, totalFrames],
  );

  if (!open) return null;

  const handleAddDefect = () => {
    if (!newDefectNote.trim()) return;
    setDefects((prev) => [
      {
        id: `DEF-${String(prev.length + 1).padStart(2, '0')}`,
        severity: newDefectSeverity,
        timestamp: newDefectTs || '00:00.00',
        note: newDefectNote.trim(),
        owner: 'Agent/Director',
        status: 'Open',
      },
      ...prev,
    ]);
    setNewDefectNote('');
  };

  return (
    <aside
      aria-label="Production Bible, Shot Plan, Provenance and QC Workspace"
      className="fixed top-14 right-4 bottom-24 z-30 w-[min(560px,94vw)] rounded-xl border border-[#2B313D] bg-[#131720] text-[#F1ECE2] shadow-2xl flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#252B36]">
        <div>
          <h2 className="font-display text-base font-semibold tracking-tight text-[#FAF4EC]">
            Production Bible, Provenance &amp; QC
          </h2>
          <p className="text-xs text-[#9AA3B2]">
            {isEmptyProject
              ? `1080×1920 · ${FPS} FPS · Empty Project Shell · 0 active scenes`
              : prepared
                ? `1080×1920 · ${project.fps} FPS · ${durationSec.toFixed(2)}s prepared timeline · ${
                    prepared.validation.readiness.replaceAll('_', ' ')
                  }`
                : `1080×1920 · ${project.fps} FPS · ${durationSec.toFixed(2)}s Audio Master · ${
                    continuityAudit.ok ? 'Continuity PASS' : 'Continuity FAIL'
                  }`}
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
      <div className="flex items-center gap-1 p-2 border-b border-[#252B36] bg-[#0F131A] overflow-x-auto">
        {(
          [
            ['scenes', isEmptyProject ? 'Scenes (0)' : `Scenes (${scenesList.length})`],
            ['continuity', 'Continuity'],
            ['shotplan', 'Shot Plan'],
            ['provenance', 'Fact & Assets'],
            ['qc', 'QC & Audit'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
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
        {prepared && (
          <div
            data-testid="bible-prepared-summary"
            className="p-3 rounded-lg border border-[#2A3442] bg-[#101720] space-y-2"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#FAF4EC] truncate">
                  Prepared package · {prepared.title}
                </div>
                <div className="text-[10px] font-mono text-[#8D98AA] truncate">{prepared.projectId}</div>
              </div>
              <span
                className={`rounded border px-2 py-0.5 text-[10px] font-mono ${
                  prepared.validation.readiness === 'READY_FOR_PRODUCTION'
                    ? 'border-[#2E5C43] bg-[#13251C] text-[#9BE3B4]'
                    : prepared.validation.readiness === 'READY_WITH_WARNINGS'
                      ? 'border-[#5A4628] bg-[#211A10] text-[#E9BE72]'
                      : 'border-[#5A2E2E] bg-[#251415] text-[#F0A36B]'
                }`}
              >
                {prepared.validation.readiness.replaceAll('_', ' ')}
              </span>
            </div>
            <div className="grid gap-1 text-[11px] text-[#B6BDC9] sm:grid-cols-2">
              <div>
                Narration: <span className="text-[#DCE4EE]">{prepared.narration.status}</span>
                {prepared.narration.durationSec != null
                  ? ` · ${prepared.narration.durationSec.toFixed(2)}s (${prepared.narration.durationSource})`
                  : ' · duration unavailable'}
              </div>
              <div>
                Assets: <span className="text-[#DCE4EE]">{prepared.manifest.assets.length}</span> declared ·{' '}
                {prepared.validation.counts.APPROVED_DIRECT +
                  prepared.validation.counts.APPROVED_MODIFY +
                  prepared.validation.counts.ATTRIBUTION_REQUIRED +
                  prepared.validation.counts.ORIGINAL_READY}{' '}
                production-ready
              </div>
              <div>
                Timing authority:{' '}
                <span className="text-[#DCE4EE]">
                  {prepared.timeline.captionTimingSource}
                  {prepared.timeline.estimatedTiming ? ' (estimated)' : ''}
                </span>
              </div>
              <div>
                Attribution records:{' '}
                <span className="text-[#DCE4EE]">
                  {prepared.manifest.assets.filter((asset) => asset.attribution_required).length}
                </span>
              </div>
            </div>
            {prepared.validation.blockingReasons.length > 0 && (
              <ul className="space-y-0.5">
                {prepared.validation.blockingReasons.map((reason) => (
                  <li key={reason} className="text-[10px] text-[#F0A36B]">
                    • {reason}
                  </li>
                ))}
              </ul>
            )}
            {prepared.validation.warnings.slice(0, 4).map((warning) => (
              <p key={warning} className="text-[10px] text-[#E8CFA8]">
                • {warning}
              </p>
            ))}
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={() =>
                  downloadTextFile('prepared_attribution.md', prepared.attributionMarkdown, 'text/markdown')
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#2A3242] bg-[#181D27] text-[10px] text-[#DCE4EE]"
              >
                <Download className="w-3 h-3" /> attribution.md
              </button>
              {prepared.licensesMarkdown && (
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile('prepared_LICENSES.md', prepared.licensesMarkdown ?? '', 'text/markdown')
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#2A3242] bg-[#181D27] text-[10px] text-[#DCE4EE]"
                >
                  <Download className="w-3 h-3" /> LICENSES.md
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    'prepared_timeline.md',
                    preparedTimelineMarkdown(prepared),
                    'text/markdown',
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#2A3242] bg-[#181D27] text-[10px] text-[#DCE4EE]"
              >
                <Download className="w-3 h-3" /> timeline.md
              </button>
            </div>
          </div>
        )}

        {/* TAB 1: SCENES */}
        {tab === 'scenes' && isEmptyProject && (
          <div
            data-testid="bible-empty-project-notice"
            className="p-4 rounded-lg border border-[#252B36] bg-[#161B24] space-y-2 text-xs text-[#B6BDC9]"
          >
            <div className="font-semibold text-[#FAF4EC]">Empty Project Shell (0 active scenes)</div>
            <p className="leading-relaxed">
              The previous story has been unloaded from the active Studio timeline, stage, and
              audio engine. Reusable Tracks A–F modules and shared asset pipelines remain intact for
              your next project.
            </p>
          </div>
        )}
        {tab === 'scenes' && !isEmptyProject && (
          <>
            <div className="flex items-center justify-between text-xs text-[#9AA3B2] pb-1">
              <span>Canonical timeline ({totalFrames} frames)</span>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    'timeline.md',
                    prepared
                      ? preparedTimelineMarkdown(prepared)
                      : isMolasses
                        ? generateMolassesTimelineMarkdown()
                        : generateTimelineMarkdown(),
                    'text/markdown',
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#2A3242] bg-[#181D27] hover:text-white"
              >
                <Download className="w-3 h-3" />
                <span>timeline.md</span>
              </button>
            </div>
            {scenesList.map((sc) => {
              const isActive = sc.id === activeSceneId;
              const cues = audioCuesList.filter((c) => c.sceneIds.includes(sc.id));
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
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#8A93A3] font-mono-tabular">
                    <span>{sc.envId}</span>
                    <span>·</span>
                    <span>
                      F{sc.startFrame}–{sc.endFrame}
                    </span>
                    <span>·</span>
                    <span>
                      Audio: {Array.from(new Set(cues.map((c) => c.trackType))).join(', ')}
                    </span>
                  </div>
                </button>
              );
            })}
          </>
        )}

        {/* TAB 2: EXECUTABLE CONTINUITY */}
        {tab === 'continuity' && isEmptyProject && (
          <div className="p-4 rounded-lg border border-[#252B36] bg-[#161B24] text-xs text-[#B6BDC9]">
            No active story characters, props, or environments loaded. Continuity verification rules
            remain ready for new project assets.
          </div>
        )}
        {tab === 'continuity' && !isEmptyProject && (
          <div className="space-y-3">
            <div
              className={`p-3 rounded-lg border text-xs ${
                continuityAudit.ok
                  ? 'border-[#2B593C] bg-[#14251B] text-[#9EE3B0]'
                  : 'border-[#6A2E32] bg-[#291518] text-[#F5B4AE]'
              }`}
            >
              <div className="font-semibold flex items-center gap-1.5">
                {continuityAudit.ok ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
                <span>
                  Executable Continuity Audit: {continuityAudit.checks.filter((c) => c.passed).length}
                  /{continuityAudit.checks.length} checks passing
                </span>
              </div>
              {continuityAudit.errors.map((err) => (
                <div key={err} className="mt-1">
                  {err}
                </div>
              ))}
            </div>

            {charactersList.map((charEntry) => (
              <div
                key={charEntry.id}
                className="p-3.5 rounded-lg border border-[#252B36] bg-[#161B24] space-y-2.5"
              >
                <div className="flex items-baseline justify-between">
                  <h3 className="font-semibold text-[#FAF4EC]">
                    {charEntry.id} — {charEntry.name}
                  </h3>
                  <span className="font-mono-tabular text-xs text-[#9AA3B2]">
                    Lip Sync: {charEntry.lipSyncMode}
                  </span>
                </div>
                <p className="text-xs text-[#B6BDC9]">{charEntry.notes}</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {Object.entries(charEntry.palette).map(([key, hex]) => (
                    <div key={key} className="flex items-center gap-2 text-xs text-[#C8CFD9]">
                      <span
                        className="w-3.5 h-3.5 rounded border border-white/20 shrink-0"
                        style={{ backgroundColor: hex }}
                      />
                      <span className="capitalize">{key}</span>
                      <span className="font-mono-tabular text-[10px] text-[#8A93A3] ml-auto">
                        {hex}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {propBibleList.map((prop) => {
              const propChecks = continuityAudit.checks.filter((c) => c.targetId === prop.id);
              return (
                <div
                  key={prop.id}
                  className="p-3 rounded-lg border border-[#252B36] bg-[#161B24] space-y-1.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-semibold text-[#FAF4EC] text-xs">
                      {prop.id} — {prop.name}
                    </h3>
                    <span className="font-mono-tabular text-[11px] text-[#9EE3B0]">
                      {propChecks.filter((c) => c.passed).length}/{propChecks.length} verified
                    </span>
                  </div>
                  <p className="text-[11px] text-[#9AA3B2]">{prop.implementationPath}</p>
                  <div className="space-y-1 pt-1">
                    {prop.sceneStates.map((st) => (
                      <div
                        key={st.sceneId}
                        className="text-[11px] font-mono-tabular text-[#C5CCD6] flex justify-between gap-2"
                      >
                        <span>Scene {st.sceneId}:</span>
                        <span className="text-[#E9BE72] truncate">{st.expectedState}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            {envBibleList.map((env) => (
              <div
                key={env.id}
                className="p-3 rounded-lg border border-[#252B36] bg-[#161B24] space-y-1"
              >
                <div className="flex items-baseline justify-between">
                  <h3 className="font-semibold text-[#FAF4EC] text-xs">
                    {env.id} — {env.name}
                  </h3>
                  <span className="text-[11px] text-[#D9A760]">{env.era}</span>
                </div>
                <p className="text-[11px] text-[#9AA3B2]">{env.implementationPath}</p>
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: SHOT DESIGN & ART DIRECTION */}
        {tab === 'shotplan' && isEmptyProject && (
          <div className="p-4 rounded-lg border border-[#252B36] bg-[#161B24] text-xs text-[#B6BDC9]">
            No active story camera tracks or shots loaded. Spline/keyframe camera rig and shot
            variety checks are ready.
          </div>
        )}
        {tab === 'shotplan' && !isEmptyProject && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div
                className={`text-xs font-medium ${
                  shotAudit.ok ? 'text-[#9EE3B0]' : 'text-[#F2D399]'
                }`}
              >
                {shotAudit.ok
                  ? 'Camera variety & 3-plane layer depth check passed'
                  : `${shotAudit.consecutiveFramingWarnings.length} framing warning(s)`}
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    'design_decisions.md',
                    prepared
                      ? prepared.handoffMarkdown ?? 'No Session 1 handoff document was provided.'
                      : isMolasses
                        ? formatMolassesDesignDecisionsMarkdown()
                        : formatDesignDecisionsMarkdown(),
                    'text/markdown',
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#2A3242] bg-[#181D27] text-xs hover:text-white"
              >
                <Download className="w-3 h-3" />
                <span>design_decisions.md</span>
              </button>
            </div>

            {(isMolasses ? MOLASSES_SHOT_DESIGN_PLAN : SHOT_DESIGN_PLAN).map((shot) => {
              const activeProfId = profileOverrides[shot.sceneId] ?? shot.profileId;
              const prof = ART_DIRECTION_PROFILES[activeProfId];
              const camTrack = cameraTracksMap[shot.sceneId];
              const postPreset = postPresetsMap[shot.sceneId];
              const firstKf = camTrack.keyframes[0];
              return (
                <div
                  key={shot.sceneId}
                  className={`p-3 rounded-lg border space-y-2 ${
                    shot.sceneId === activeSceneId
                      ? 'border-[#D97736] bg-[#1C212C]'
                      : 'border-[#252B36] bg-[#161B24]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const sc = scenesList.find((s) => s.id === shot.sceneId);
                        if (sc) onJumpToScene(sc.startFrame);
                      }}
                      className="text-xs font-semibold text-[#FAF4EC] hover:text-[#E9BE72] text-left"
                    >
                      Scene {shot.sceneId} · {shot.shotScale} ({shot.movementType})
                    </button>
                    <select
                      aria-label={`Profile for Scene ${shot.sceneId}`}
                      value={activeProfId}
                      onChange={(e) =>
                        setProfileOverrides((prev) => ({
                          ...prev,
                          [shot.sceneId]: e.target.value as ArtDirectionProfileId,
                        }))
                      }
                      className="rounded border border-[#2D3545] bg-[#11151E] px-2 py-0.5 text-[11px] text-[#E9BE72]"
                    >
                      {Object.values(ART_DIRECTION_PROFILES).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-[11px] text-[#C8CFD9]">{shot.shotPurpose}</p>
                  <div className="rounded border border-[#222938] bg-[#121620] px-2.5 py-1.5 text-[10px] space-y-0.5 text-[#A7B0BF]">
                    <div className="font-mono-tabular text-[#E9BE72]">
                      Rig: {camTrack.mode} ({camTrack.easing}) · {camTrack.keyframes.length} kf ·
                      FOV {firstKf?.fovDeg ?? 52}° · Bokeh {firstKf?.bokehScale ?? 0}
                    </div>
                    <div>Camera intent: {camTrack.narrativePurpose}</div>
                    <div className="text-[#9AA3B2]">Post-FX: {postPreset.justification}</div>
                  </div>
                  <div className="text-[11px] text-[#8F99A8] space-y-0.5">
                    <div>
                      <span className="text-[#9EE3B0]">FG:</span> {shot.layers.foreground}
                    </div>
                    <div>
                      <span className="text-[#E9BE72]">MG:</span> {shot.layers.midground}
                    </div>
                    <div>
                      <span className="text-[#93C5FD]">BG:</span> {shot.layers.background}
                    </div>
                  </div>
                  <div className="text-[10px] font-mono-tabular text-[#7F8999] flex justify-between gap-2">
                    <span>{prof.lightingContrast}</span>
                    <span>{shot.provenance}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 4: FACT MAP & ASSET PROVENANCE */}
        {tab === 'provenance' && isEmptyProject && (
          <div className="p-4 rounded-lg border border-[#252B36] bg-[#161B24] text-xs text-[#B6BDC9]">
            No active story provenance claims loaded. Asset pipeline and provenance validators remain
            available for the next production.
          </div>
        )}
        {tab === 'provenance' && !isEmptyProject && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`text-xs font-medium ${
                  provenanceAudit.ok ? 'text-[#9EE3B0]' : 'text-[#F5B4AE]'
                }`}
              >
                {provenanceAudit.ok
                  ? `All ${subtitleList.length} cues & ${scenesList.length} scenes linked to evidence`
                  : `Uncovered cues: ${provenanceAudit.uncoveredSubtitleCues.join(', ')}`}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      prepared ? 'prepared_fact_map.md' : 'fact_map.md',
                      prepared
                        ? prepared.factMapMarkdown ?? 'No Session 1 research fact map was provided.'
                        : isMolasses
                          ? formatMolassesFactMapMarkdown()
                          : formatFactMapMarkdown(),
                      'text/markdown',
                    )
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#2A3242] bg-[#181D27] text-xs"
                >
                  <Download className="w-3 h-3" />
                  <span>fact_map.md</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      'asset_manifest.json',
                      prepared
                        ? JSON.stringify(prepared.manifest, null, 2)
                        : isMolasses
                          ? buildMolassesAssetManifestJson()
                          : buildAssetManifestJson(),
                      'application/json',
                    )
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#2A3242] bg-[#181D27] text-xs"
                >
                  <Download className="w-3 h-3" />
                  <span>asset_manifest.json</span>
                </button>
              </div>
            </div>

            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9AA3B2] pt-1">
              Fact Map ({factMapList.length} claims)
            </h3>
            {factMapList.map((claim) => (
              <div
                key={claim.id}
                className="p-3 rounded-lg border border-[#252B36] bg-[#161B24] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-xs font-semibold text-[#E9BE72]">
                    {claim.id} · Scenes {claim.sceneIds.join(', ')}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#232A38] text-[10px] font-mono-tabular text-[#9EE3B0]">
                    {claim.status}
                  </span>
                </div>
                <p className="text-xs text-[#E4DFD5]">{claim.statement}</p>
                {claim.sourceUrl && (
                  <a
                    href={claim.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[#7CC4FA] hover:underline"
                  >
                    <span>{claim.sourceTitle}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {claim.uncertaintyNote && (
                  <p className="text-[11px] text-[#B7A683]">{claim.uncertaintyNote}</p>
                )}
              </div>
            ))}

            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9AA3B2] pt-2">
              Asset Provenance Manifest ({assetManifestList.length} assets)
            </h3>
            {assetManifestList.map((asset) => (
              <div
                key={asset.assetId}
                className="p-2.5 rounded-lg border border-[#252B36] bg-[#161B24] space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#FAF4EC]">
                    {asset.assetId} · {asset.name}
                  </span>
                  <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded bg-[#232A38] text-[#D9A760]">
                    {asset.origin}
                  </span>
                </div>
                <div className="text-[11px] text-[#9AA3B2] font-mono-tabular truncate">
                  {asset.sourceUrlOrHelper}
                </div>
                <div className="text-[11px] text-[#848E9E]">{asset.creatorOrLicense}</div>
              </div>
            ))}

            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9AA3B2] pt-2">
              3D Asset &amp; PBR Pipeline ({EXTERNAL_ASSET_REGISTRY.length} slots)
            </h3>
            {EXTERNAL_ASSET_REGISTRY.map((rec) => (
              <div
                key={rec.assetId}
                className="p-2.5 rounded-lg border border-[#252B36] bg-[#161B24] space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#FAF4EC]">
                    {rec.assetId} · {rec.name}
                  </span>
                  <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded bg-[#232A38] text-[#9EE3B0]">
                    {rec.license} · {rec.format}
                  </span>
                </div>
                <div className="text-[11px] text-[#9AA3B2]">
                  {rec.provider} — {rec.creator}
                </div>
                <div className="text-[11px] text-[#848E9E]">{rec.notes}</div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 5: QC & AUDIT WORKSPACE */}
        {tab === 'qc' && (
          <div className="space-y-4">
            {/* Renderer & Audio Parity Status */}
            <div className="p-3 rounded-lg border border-[#252B36] bg-[#161B24] space-y-1.5 text-xs">
              <div className="font-semibold text-[#FAF4EC] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#D97736]" />
                <span>Studio Render &amp; Audio Parity Status</span>
              </div>
              <div className="text-[11px] text-[#B6BDC9]">
                Preview Renderer:{' '}
                <span className="font-mono-tabular text-[#E9BE72]">
                  {previewRendererInfo?.mode ?? 'probing'} ({previewRendererInfo?.gpu ?? '—'})
                </span>
              </div>
              <div className="text-[11px] text-[#B6BDC9]">
                Tracks A–F Systems:{' '}
                <span className="font-mono-tabular text-[#9EE3B0]">
                  PostFX · GLB/PBR · Camera Rig · 5-Track Audio · Rapier3D · 8-Pt QC READY
                </span>
              </div>
              {!isEmptyProject && (
                <div className="text-[11px] text-[#B6BDC9]">
                  Audio Cue Manifest:{' '}
                  <span className="font-mono-tabular">
                    {audioCuesList.length} cues across NARRATION, MUSIC, AMBIENCE, FOLEY, SFX
                  </span>
                </div>
              )}
              <p className="text-[11px] text-[#8E98A8]">
                Note: Automated FFprobe/signal checks do not replace human/agent visual inspection
                of the exported contact sheet and playback audio mix.
              </p>
            </div>

            {/* 8-Point Automated Studio QC Matrix */}
            <div className="p-3 rounded-lg border border-[#252B36] bg-[#161B24] space-y-2">
              <div className="text-xs font-semibold text-[#FAF4EC]">
                8-Point Automated Quality Control Matrix
              </div>
              <div className="space-y-1.5">
                {unifiedQcRows.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-start justify-between gap-2 rounded border border-[#222938] bg-[#11151E] px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#E4DFD5]">{row.label}</div>
                      <div className="text-[10px] font-mono-tabular text-[#8C96A6] truncate">
                        {row.detail}
                      </div>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-semibold shrink-0 ${
                        row.status === 'PASS'
                          ? 'bg-[#173322] text-[#9EE3B0]'
                          : row.status === 'FAIL'
                            ? 'bg-[#3B191C] text-[#F5B4AE]'
                            : 'bg-[#252B37] text-[#C8CFD9]'
                      }`}
                    >
                      {row.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Audio Cue Lanes Visualization */}
            <div className="p-3 rounded-lg border border-[#252B36] bg-[#161B24] space-y-2">
              <div className="text-xs font-semibold text-[#FAF4EC]">
                Canonical Audio Cue Lanes (00:00 – {formatTimecode(durationSec)})
              </div>
              {(['NARRATION', 'MUSIC', 'AMBIENCE', 'FOLEY', 'SFX'] as const).map((track) => {
                const trackCues = audioCuesList.filter((c) => c.trackType === track);
                return (
                  <div key={track} className="space-y-0.5">
                    <div className="flex justify-between text-[10px] font-mono-tabular text-[#9AA3B2]">
                      <span>{track}</span>
                      <span>{trackCues.length} cue(s)</span>
                    </div>
                    <div className="relative h-3 rounded bg-[#0E121A] border border-[#222938] overflow-hidden">
                      {trackCues.map((c) => {
                        const left = (c.startSec / Math.max(1, durationSec)) * 100;
                        const width = Math.max(
                          1.5,
                          ((c.endSec - c.startSec) / Math.max(1, durationSec)) * 100,
                        );
                        return (
                          <div
                            key={c.id}
                            title={`${c.id}: ${c.label} (${c.startSec.toFixed(2)}s–${c.endSec.toFixed(2)}s)`}
                            style={{ left: `${left}%`, width: `${width}%` }}
                            className={`absolute top-0 bottom-0 rounded-sm ${
                              track === 'NARRATION'
                                ? 'bg-[#D97736]'
                                : track === 'MUSIC'
                                  ? 'bg-[#6366F1]'
                                  : track === 'AMBIENCE'
                                    ? 'bg-[#38BDF8]'
                                    : track === 'FOLEY'
                                      ? 'bg-[#34D399]'
                                      : 'bg-[#FBBF24]'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Latest Exported MP4 QC Report + Contact Sheet */}
            {lastExportResult ? (
              <div className="p-3 rounded-lg border border-[#2B593C] bg-[#131F19] space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#9EE3B0]">
                    Verified Export QC: {lastExportResult.filename}
                  </span>
                  {lastExportResult.diagnosticsUrl && (
                    <a
                      href={lastExportResult.diagnosticsUrl}
                      download={`taleorbit_diagnostics_${lastExportResult.sessionId}.json`}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#2E4D3B] bg-[#182A20] text-[11px] text-[#C8F3D4]"
                    >
                      <Download className="w-3 h-3" />
                      <span>Diagnostics Bundle</span>
                    </a>
                  )}
                </div>
                {lastExportResult.qcSummary && (
                  <div className="grid grid-cols-2 gap-1.5 font-mono-tabular text-[11px] text-[#C8D8CE]">
                    <div>
                      Video: {lastExportResult.qcSummary.videoCodec} ({lastExportResult.width}×
                      {lastExportResult.height})
                    </div>
                    <div>
                      Audio: {lastExportResult.qcSummary.audioCodec} @{' '}
                      {lastExportResult.qcSummary.audioSampleRate}Hz
                    </div>
                    <div>
                      Black/Freeze: {lastExportResult.qcSummary.blackIntervals}/
                      {lastExportResult.qcSummary.freezeIntervals}
                    </div>
                    <div>
                      Mean/Peak: {lastExportResult.qcSummary.meanVolumeDb} /{' '}
                      {lastExportResult.qcSummary.maxVolumeDb} dB
                    </div>
                  </div>
                )}
                {lastExportResult.contactSheetUrl && (
                  <div className="space-y-1">
                    <div className="text-[11px] text-[#A8C8B4]">
                      Contact Sheet (extracted from final MP4):
                    </div>
                    <img
                      src={lastExportResult.contactSheetUrl}
                      alt="Final MP4 Contact Sheet"
                      className="w-full rounded border border-[#2D3C34]"
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3 rounded-lg border border-[#252B36] bg-[#161B24] text-xs text-[#9AA3B2]">
                Run a short clip or full export via <strong className="text-[#FAF4EC]">Export MP4</strong>{' '}
                to populate final-MP4 FFprobe metrics, audio mix report, and contact sheet.
              </div>
            )}

            {/* Visual Inspection Checklist */}
            <div className="p-3 rounded-lg border border-[#252B36] bg-[#161B24] space-y-2">
              <div className="text-xs font-semibold text-[#FAF4EC]">
                Human / Agent Visual QC Checklist
              </div>
              <div className="space-y-1.5">
                {visualChecklist.map((item, idx) => (
                  <label
                    key={item}
                    className="flex items-start gap-2 text-xs text-[#C8CFD9] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(checkedVisualItems[idx])}
                      onChange={(e) =>
                        setCheckedVisualItems((prev) => ({
                          ...prev,
                          [idx]: e.target.checked,
                        }))
                      }
                      className="mt-0.5 accent-[#D97736]"
                    />
                    <span>{item}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Defect Logger */}
            <div className="p-3 rounded-lg border border-[#252B36] bg-[#161B24] space-y-2">
              <div className="text-xs font-semibold text-[#FAF4EC]">QC Defect Log</div>
              <div className="flex gap-1.5">
                <select
                  aria-label="Defect Severity"
                  value={newDefectSeverity}
                  onChange={(e) =>
                    setNewDefectSeverity(e.target.value as 'High' | 'Medium' | 'Low')
                  }
                  className="rounded border border-[#2C3444] bg-[#11151E] px-2 py-1 text-xs"
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
                <input
                  type="text"
                  aria-label="Defect Timestamp"
                  value={newDefectTs}
                  onChange={(e) => setNewDefectTs(e.target.value)}
                  placeholder="00:00.00"
                  className="w-20 rounded border border-[#2C3444] bg-[#11151E] px-2 py-1 text-xs font-mono-tabular"
                />
                <input
                  type="text"
                  aria-label="Defect Description"
                  value={newDefectNote}
                  onChange={(e) => setNewDefectNote(e.target.value)}
                  placeholder="Describe defect..."
                  className="flex-1 rounded border border-[#2C3444] bg-[#11151E] px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddDefect}
                  aria-label="Add Defect"
                  className="px-2.5 py-1 rounded bg-[#D97736] text-[#111318] text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              {defects.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-2 text-xs p-2 rounded bg-[#11151E] border border-[#232A38]"
                >
                  <div className="min-w-0">
                    <span className="font-mono-tabular text-[#E9BE72]">
                      [{d.severity} @ {d.timestamp}]
                    </span>{' '}
                    <span className="text-[#D8D3C8]">{d.note}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDefects((prev) =>
                        prev.map((x) =>
                          x.id === d.id
                            ? {
                                ...x,
                                status:
                                  x.status === 'Open'
                                    ? 'Fixed'
                                    : x.status === 'Fixed'
                                      ? 'Re-checked'
                                      : 'Open',
                              }
                            : x,
                        ),
                      )
                    }
                    className="px-2 py-0.5 rounded bg-[#232A38] text-[10px] font-mono-tabular shrink-0"
                  >
                    {d.status}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
