import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Eye,
  FileArchive,
  FolderOpen,
  LoaderCircle,
  Package,
  Pencil,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  PreparedAsset,
  PreparedAssetStatus,
  PreparedImportSummary,
  PreparedProjectDetail,
  PreparedProjectSummary,
} from '../animation/preparedProject';
import { PreparedAssetPreview } from './PreparedAssetPreview';

export interface PreparedProjectPanelProps {
  open: boolean;
  activeProjectId: string;
  onClose: () => void;
  onOpenProject: (projectId: string) => void;
  onProjectUpdated?: (projectId: string) => void;
}

type EditableAsset = PreparedAsset;

interface AssetEditState {
  asset: EditableAsset;
  status: string;
  license: string;
  license_version: string;
  license_url: string;
  creator: string;
  source_url: string;
  commercial_use: '' | 'true' | 'false';
  modification_allowed: '' | 'true' | 'false';
  attribution_required: boolean;
  attribution_text: string;
  raw_asset_redistribution: string;
  evidence_file: string;
  file: string;
  category: string;
  notes: string;
  reason: string;
}

function readinessStyle(readiness: string): string {
  if (readiness === 'READY_FOR_PRODUCTION') return 'border-[#2E5C43] bg-[#13251C] text-[#9BE3B4]';
  if (readiness === 'READY_WITH_WARNINGS') return 'border-[#5A4628] bg-[#211A10] text-[#E9BE72]';
  return 'border-[#5A2E2E] bg-[#251415] text-[#F0A36B]';
}

function statusStyle(status: string): string {
  if (status === 'APPROVED_DIRECT' || status === 'ORIGINAL_READY') {
    return 'border-[#2E5C43] bg-[#13251C] text-[#9BE3B4]';
  }
  if (status === 'APPROVED_MODIFY' || status === 'ATTRIBUTION_REQUIRED') {
    return 'border-[#4C4527] bg-[#1E1B10] text-[#E9BE72]';
  }
  if (status === 'REVIEW_REQUIRED' || status === 'UNKNOWN') {
    return 'border-[#5A4628] bg-[#211A10] text-[#F0A36B]';
  }
  return 'border-[#5A2E2E] bg-[#251415] text-[#F2A4A4]';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fromAsset(asset: EditableAsset): AssetEditState {
  return {
    asset,
    status: asset.status,
    license: asset.license ?? '',
    license_version: asset.license_version ?? '',
    license_url: asset.license_url ?? '',
    creator: asset.creator ?? '',
    source_url: asset.source_url ?? '',
    commercial_use: asset.commercial_use === true ? 'true' : asset.commercial_use === false ? 'false' : '',
    modification_allowed:
      asset.modification_allowed === true ? 'true' : asset.modification_allowed === false ? 'false' : '',
    attribution_required: asset.attribution_required === true,
    attribution_text: asset.attribution_text ?? '',
    raw_asset_redistribution: asset.raw_asset_redistribution ?? '',
    evidence_file: asset.evidence_file ?? '',
    file: asset.file,
    category: asset.category,
    notes: asset.notes ?? '',
    reason: '',
  };
}

export function PreparedProjectPanel({
  open,
  activeProjectId,
  onClose,
  onOpenProject,
  onProjectUpdated,
}: PreparedProjectPanelProps) {
  const [projects, setProjects] = useState<PreparedProjectSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PreparedProjectDetail | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [folderPath, setFolderPath] = useState('');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<PreparedImportSummary | null>(null);
  const [previewAsset, setPreviewAsset] = useState<PreparedAsset | null>(null);
  const [editState, setEditState] = useState<AssetEditState | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [packaging, setPackaging] = useState(false);

  const activePreparedId = activeProjectId.startsWith('prepared_')
    ? activeProjectId.slice('prepared_'.length)
    : null;

  const selectedSummary = useMemo(
    () => projects.find((project) => project.projectId === selectedId) ?? null,
    [projects, selectedId],
  );

  const refreshList = useCallback(async () => {
    setLoadingList(true);
    setError(null);
    try {
      const response = await fetch('/api/prepared-projects');
      if (!response.ok) throw new Error(`Could not list prepared projects (${response.status})`);
      const body = (await response.json()) as { projects?: PreparedProjectSummary[] };
      const next = body.projects ?? [];
      setProjects(next);
      setSelectedId((current) => {
        if (current && next.some((project) => project.projectId === current)) return current;
        if (activePreparedId && next.some((project) => project.projectId === activePreparedId)) {
          return activePreparedId;
        }
        return next[0]?.projectId ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingList(false);
    }
  }, [activePreparedId]);

  const loadDetail = useCallback(async (projectId: string) => {
    setLoadingDetail(true);
    setError(null);
    try {
      const response = await fetch(`/api/prepared-projects/${encodeURIComponent(projectId)}`);
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? `Could not load prepared project (${response.status})`);
      }
      setDetail((await response.json()) as PreparedProjectDetail);
    } catch (err) {
      setDetail(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void refreshList();
  }, [open, refreshList]);

  useEffect(() => {
    if (!open || !selectedId) {
      setDetail(null);
      return;
    }
    void loadDetail(selectedId);
  }, [open, selectedId, loadDetail]);

  const handleFolderImport = useCallback(async () => {
    if (!folderPath.trim() || importing) return;
    setImporting(true);
    setError(null);
    setImportResult(null);
    try {
      const response = await fetch('/api/prepared-projects/import-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folderPath: folderPath.trim() }),
      });
      const body = (await response.json()) as PreparedImportSummary & { error?: string };
      if (!response.ok) throw new Error(body.error ?? `Import failed (${response.status})`);
      setImportResult(body);
      await refreshList();
      setSelectedId(body.projectId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setImporting(false);
    }
  }, [folderPath, importing, refreshList]);

  const handleZipImport = useCallback(async (file: File) => {
    if (importing) return;
    setImporting(true);
    setError(null);
    setImportResult(null);
    try {
      const response = await fetch('/api/prepared-projects/import-zip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/zip',
          'X-Source-Label': file.name.slice(0, 180),
        },
        body: await file.arrayBuffer(),
      });
      const body = (await response.json()) as PreparedImportSummary & { error?: string };
      if (!response.ok) throw new Error(body.error ?? `ZIP import failed (${response.status})`);
      setImportResult(body);
      await refreshList();
      setSelectedId(body.projectId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setImporting(false);
    }
  }, [importing, refreshList]);

  const handlePackageExport = useCallback(async () => {
    if (!detail || packaging) return;
    setPackaging(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/prepared-projects/${encodeURIComponent(detail.projectId)}/package`,
        { method: 'POST' },
      );
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'Package export failed');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${detail.projectId}_prepared_package.zip`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPackaging(false);
    }
  }, [detail, packaging]);

  const handleSaveEdit = useCallback(async () => {
    if (!editState || savingEdit || !detail) return;
    setSavingEdit(true);
    setError(null);
    try {
      const patch = {
        status: editState.status,
        license: editState.license,
        license_version: editState.license_version || null,
        license_url: editState.license_url || null,
        creator: editState.creator,
        source_url: editState.source_url || null,
        commercial_use:
          editState.commercial_use === 'true' ? true : editState.commercial_use === 'false' ? false : null,
        modification_allowed:
          editState.modification_allowed === 'true'
            ? true
            : editState.modification_allowed === 'false'
              ? false
              : null,
        attribution_required: editState.attribution_required,
        attribution_text: editState.attribution_text || null,
        raw_asset_redistribution: editState.raw_asset_redistribution || null,
        evidence_file: editState.evidence_file || null,
        file: editState.file,
        category: editState.category,
        notes: editState.notes || null,
      };
      const response = await fetch(
        `/api/prepared-projects/${encodeURIComponent(detail.projectId)}/assets/${encodeURIComponent(editState.asset.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patch, reason: editState.reason || 'Studio metadata correction' }),
        },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? 'Metadata update failed');
      setEditState(null);
      await loadDetail(detail.projectId);
      await refreshList();
      onProjectUpdated?.(detail.projectId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingEdit(false);
    }
  }, [detail, editState, loadDetail, onProjectUpdated, refreshList, savingEdit]);

  const copyAttribution = useCallback(async () => {
    if (!detail?.attributionMarkdown) return;
    await navigator.clipboard?.writeText(detail.attributionMarkdown);
  }, [detail]);

  if (!open) return null;

  const counts = detail?.validation.counts;
  const errors = detail?.validation.issues.filter((issue) => issue.severity === 'error') ?? [];
  const warnings = detail?.validation.warnings ?? [];

  return (
    <div className="fixed inset-0 z-[80] flex items-stretch justify-center bg-black/65 backdrop-blur-sm p-3 md:p-6">
      <div className="w-full max-w-7xl min-h-0 overflow-hidden rounded-2xl border border-[#2A303C] bg-[#0E131A] shadow-2xl flex flex-col">
        <header className="shrink-0 flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#242C39]">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#334052] bg-[#141B24] text-[#E9BE72]">
              <FolderOpen className="w-4 h-4" />
            </span>
            <div>
              <h1 className="text-sm font-semibold text-[#EDE7DB]">Prepared Projects</h1>
              <p className="text-[10px] text-[#8D98AA]">Session 1 package intake → validation → production handoff</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshList()}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-[#2A303C] text-[11px] text-[#A7B1C0] hover:text-white"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close prepared projects"
              className="p-2 rounded-lg border border-[#2A303C] text-[#A7B1C0] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[300px_1fr]">
          <aside className="min-h-0 border-b lg:border-b-0 lg:border-r border-[#242C39] flex flex-col">
            <div className="p-3 border-b border-[#242C39]">
              <label className="block text-[10px] uppercase tracking-[0.14em] text-[#8D98AA] mb-1.5">
                Import folder (server path)
              </label>
              <div className="flex gap-2">
                <input
                  value={folderPath}
                  onChange={(event) => setFolderPath(event.target.value)}
                  placeholder="C:\path\to\PROJECT_NAME"
                  className="min-w-0 flex-1 rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[11px] text-[#DCE4EE] outline-none focus:border-[#E9BE72]"
                />
                <button
                  type="button"
                  onClick={() => void handleFolderImport()}
                  disabled={!folderPath.trim() || importing}
                  className="px-2.5 rounded-lg bg-[#FAF4EC] text-[#11141B] disabled:opacity-40"
                  aria-label="Import prepared folder"
                >
                  {importing ? <LoaderCircle className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                </button>
              </div>
              <label className="mt-2 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-dashed border-[#354152] text-[11px] text-[#A7B1C0] hover:border-[#E9BE72] cursor-pointer">
                <FileArchive className="w-3.5 h-3.5" />
                Import prepared ZIP
                <input
                  type="file"
                  accept=".zip,application/zip"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) void handleZipImport(file);
                  }}
                />
              </label>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5">
              {loadingList && projects.length === 0 ? (
                <p className="p-3 text-xs text-[#8D98AA]">Loading prepared projects…</p>
              ) : projects.length === 0 ? (
                <div className="p-3 rounded-xl border border-[#28303C] bg-[#0B1016]">
                  <p className="text-xs font-medium text-[#DCE4EE]">No prepared packages yet</p>
                  <p className="mt-1 text-[11px] text-[#8D98AA] leading-relaxed">
                    Import a Session 1 folder or ZIP. Required: asset_manifest.json. Handoff, licenses,
                    narration and research are optional but reported.
                  </p>
                </div>
              ) : (
                projects.map((project) => (
                  <button
                    key={project.projectId}
                    type="button"
                    onClick={() => setSelectedId(project.projectId)}
                    className={`w-full text-left rounded-xl border p-3 transition-colors ${
                      project.projectId === selectedId
                        ? 'border-[#5B4C31] bg-[#191710]'
                        : 'border-[#28303C] bg-[#0B1016] hover:border-[#3B4658]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-[#EDE7DB] leading-snug">{project.title}</span>
                      <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-mono ${readinessStyle(project.readiness)}`}>
                        {project.readiness.replaceAll('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] text-[#8D98AA] font-mono truncate">{project.projectId}</p>
                    <p className="mt-1.5 text-[10px] text-[#A7B1C0]">
                      {project.assetCount} assets · {project.readyAssetCount} ready
                      {project.blockedAssetCount > 0 ? ` · ${project.blockedAssetCount} blocked` : ''}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#758195]">
                      {project.durationSec > 0 ? `${project.durationSec.toFixed(1)}s` : 'no measured duration'} ·{' '}
                      {project.narrationStatus.toLowerCase().replaceAll('_', ' ')}
                    </p>
                  </button>
                ))
              )}
            </div>
          </aside>

          <main className="min-h-0 overflow-y-auto">
            {error && (
              <div className="m-4 rounded-xl border border-[#5A2E2E] bg-[#251415] p-3 text-xs text-[#F2A4A4] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="break-words">{error}</span>
              </div>
            )}

            {importResult && (
              <div className="m-4 rounded-xl border border-[#2E4A5C] bg-[#101C24] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-semibold text-[#DCE4EE]">
                      Import {importResult.created ? 'created' : importResult.updated ? 'updated' : 'completed'}: {importResult.title}
                    </h3>
                    <p className="mt-1 text-[10px] text-[#8D98AA]">
                      {importResult.filesImported} files · {formatBytes(importResult.bytesImported)} ·{' '}
                      {importResult.readyAssetCount} ready · {importResult.reviewAssetCount} review ·{' '}
                      {importResult.narrationStatus.toLowerCase().replaceAll('_', ' ')}
                    </p>
                  </div>
                  <button type="button" onClick={() => setImportResult(null)} className="text-[#8D98AA] hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {importResult.skippedUnsupported.length > 0 && (
                  <p className="mt-2 text-[10px] text-[#E9BE72]">
                    Unsupported: {importResult.skippedUnsupported.slice(0, 6).join(', ')}
                    {importResult.skippedUnsupported.length > 6 ? '…' : ''}
                  </p>
                )}
                {importResult.warnings.slice(0, 5).map((warning) => (
                  <p key={warning} className="mt-1 text-[10px] text-[#E8CFA8]">• {warning}</p>
                ))}
              </div>
            )}

            {loadingDetail ? (
              <div className="p-8 text-xs text-[#8D98AA] inline-flex items-center gap-2">
                <LoaderCircle className="w-4 h-4 animate-spin" /> Loading package…
              </div>
            ) : !detail ? (
              <div className="p-8 text-center">
                <Package className="w-8 h-8 text-[#566374] mx-auto" />
                <p className="mt-3 text-sm text-[#DCE4EE]">Select a prepared project</p>
                <p className="mt-1 text-xs text-[#8D98AA]">
                  Import a Session 1 package to inspect narration, provenance and low-poly assets.
                </p>
              </div>
            ) : (
              <div className="p-4 md:p-5 space-y-4">
                <section className="rounded-2xl border border-[#2A3442] bg-[#0B1016] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold text-[#EDE7DB]">{detail.title}</h2>
                        <span className={`rounded border px-2 py-0.5 text-[10px] font-mono ${readinessStyle(detail.validation.readiness)}`}>
                          {detail.validation.readiness.replaceAll('_', ' ')}
                        </span>
                        {detail.timeline.estimatedTiming && (
                          <span className="rounded border border-[#5A4628] bg-[#211A10] px-2 py-0.5 text-[10px] text-[#E9BE72]">
                            estimated timing
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] font-mono text-[#8D98AA]">{detail.projectId}</p>
                      <p className="mt-1 text-[11px] text-[#A7B1C0]">
                        {detail.sourceLabel ? `Imported from ${detail.sourceLabel} · ` : ''}
                        Updated {new Date(detail.updatedAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenProject(detail.projectId)}
                        disabled={detail.validation.readiness === 'BLOCKED'}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FAF4EC] text-[#11141B] text-xs font-semibold disabled:opacity-40"
                        title={detail.validation.readiness === 'BLOCKED' ? 'Resolve blocking issues before production' : 'Open in production workspace'}
                      >
                        <Play className="w-3.5 h-3.5" /> Open Production
                      </button>
                      <button
                        type="button"
                        onClick={() => void handlePackageExport()}
                        disabled={packaging}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#344052] text-xs text-[#DCE4EE] hover:border-[#E9BE72] disabled:opacity-40"
                      >
                        {packaging ? <LoaderCircle className="w-3.5 h-3.5 animate-spin" /> : <FileArchive className="w-3.5 h-3.5" />}
                        Export Package
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(['APPROVED_DIRECT', 'APPROVED_MODIFY', 'ATTRIBUTION_REQUIRED', 'ORIGINAL_READY', 'REVIEW_REQUIRED', 'REJECTED', 'UNKNOWN'] as PreparedAssetStatus[]).map((status) => (
                      <span key={status} className={`rounded border px-2 py-0.5 text-[10px] ${statusStyle(status)}`}>
                        {status.replaceAll('_', ' ')} {counts?.[status] ?? 0}
                      </span>
                    ))}
                  </div>
                </section>

                <div className="grid gap-3 md:grid-cols-2">
                  <section className="rounded-2xl border border-[#2A3442] bg-[#0B1016] p-4">
                    <h3 className="text-[10px] uppercase tracking-[0.18em] text-[#8D98AA] flex items-center gap-2">
                      {detail.narration.status === 'AVAILABLE' ? <CheckCircle2 className="w-3.5 h-3.5 text-[#8FD7A4]" /> : <AlertTriangle className="w-3.5 h-3.5 text-[#E9BE72]" />}
                      Narration authority
                    </h3>
                    <dl className="mt-2 space-y-1.5 text-xs">
                      <div className="flex justify-between gap-3"><dt className="text-[#8D98AA]">Status</dt><dd className="text-[#DCE4EE]">{detail.narration.status}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-[#8D98AA]">Duration</dt><dd className="text-[#DCE4EE]">{detail.narration.durationSec != null ? `${detail.narration.durationSec.toFixed(3)}s` : 'Unavailable'}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-[#8D98AA]">Source</dt><dd className="text-[#DCE4EE]">{detail.narration.durationSource}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-[#8D98AA]">File</dt><dd className="text-[#DCE4EE] text-right break-all">{detail.narration.path ?? 'Not generated'}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-[#8D98AA]">Script</dt><dd className="text-[#DCE4EE] text-right break-all">{detail.narration.scriptPath ?? 'Missing'}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-[#8D98AA]">Caption timing</dt><dd className="text-[#DCE4EE]">{detail.timeline.captionTimingSource}{detail.timeline.estimatedTiming ? ' (estimated)' : ''}</dd></div>
                    </dl>
                    {detail.timeline.timingWarnings.length > 0 && (
                      <ul className="mt-2 space-y-1 text-[10px] text-[#E8CFA8]">
                        {detail.timeline.timingWarnings.slice(0, 4).map((warning) => <li key={warning}>• {warning}</li>)}
                      </ul>
                    )}
                  </section>

                  <section className="rounded-2xl border border-[#2A3442] bg-[#0B1016] p-4">
                    <h3 className="text-[10px] uppercase tracking-[0.18em] text-[#8D98AA] flex items-center gap-2">
                      {detail.validation.readiness === 'BLOCKED' ? <ShieldAlert className="w-3.5 h-3.5 text-[#F0A36B]" /> : <ShieldCheck className="w-3.5 h-3.5 text-[#8FD7A4]" />}
                      Readiness & validation
                    </h3>
                    <p className="mt-2 text-xs text-[#DCE4EE]">
                      {detail.timeline.totalFrames} frames @ {detail.timeline.fps} FPS · {detail.timeline.durationSec.toFixed(2)}s
                    </p>
                    {detail.validation.blockingReasons.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {detail.validation.blockingReasons.map((reason) => (
                          <p key={reason} className="text-[10px] text-[#F0A36B]">• {reason}</p>
                        ))}
                      </div>
                    )}
                    {warnings.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {warnings.slice(0, 6).map((warning) => (
                          <p key={warning} className="text-[10px] text-[#E8CFA8]">• {warning}</p>
                        ))}
                      </div>
                    )}
                    {errors.length > 0 && (
                      <p className="mt-2 text-[10px] text-[#F0A36B]">{errors.length} manifest errors recorded.</p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void copyAttribution()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#344052] px-2.5 py-1.5 text-[10px] text-[#DCE4EE] hover:border-[#E9BE72]"
                      >
                        <Copy className="w-3 h-3" /> Copy attribution block
                      </button>
                      <a
                        href={`/api/prepared-projects/${encodeURIComponent(detail.projectId)}/file/project_notes/package_manifest.json`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#344052] px-2.5 py-1.5 text-[10px] text-[#DCE4EE] hover:border-[#E9BE72]"
                      >
                        <Package className="w-3 h-3" /> Package manifest
                      </a>
                    </div>
                  </section>
                </div>

                <section className="rounded-2xl border border-[#2A3442] bg-[#0B1016] overflow-hidden">
                  <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#242C39]">
                    <div>
                      <h3 className="text-xs font-semibold text-[#EDE7DB]">Low-poly asset inventory</h3>
                      <p className="text-[10px] text-[#8D98AA]">
                        {detail.runtimeAssets.length} assets · production gate is enforced from the manifest status and declared evidence.
                      </p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px] text-left text-[11px]">
                      <thead className="bg-[#0D131B] text-[9px] uppercase tracking-[0.12em] text-[#7F8B9C]">
                        <tr>
                          <th className="px-3 py-2.5">Asset</th>
                          <th className="px-3 py-2.5">Category</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5">Origin / creator</th>
                          <th className="px-3 py-2.5">License</th>
                          <th className="px-3 py-2.5">Shots</th>
                          <th className="px-3 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.runtimeAssets.map((entry) => {
                          const asset = entry.asset;
                          const assetValidation = detail.validation.assets.find((item) => item.asset.id === asset.id);
                          return (
                            <tr key={asset.id} className="border-t border-[#1E2632] align-top">
                              <td className="px-3 py-3">
                                <div className="flex items-center gap-2.5">
                                  {entry.thumbnailUrl ? (
                                    <img src={entry.thumbnailUrl} alt="" className="w-10 h-10 rounded object-cover border border-[#2C3644]" />
                                  ) : (
                                    <span className="w-10 h-10 rounded border border-[#2C3644] bg-[#111821] flex items-center justify-center text-[#596577]">
                                      <Package className="w-4 h-4" />
                                    </span>
                                  )}
                                  <div className="min-w-0">
                                    <p className="font-mono text-[10px] text-[#E9BE72]">{asset.id}</p>
                                    <p className="font-medium text-[#DCE4EE] max-w-[210px] truncate">{asset.name}</p>
                                    <p className="text-[9px] text-[#758195] max-w-[230px] truncate">{asset.file}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-3 text-[#B7C2D0]">{asset.category}<div className="text-[9px] text-[#758195]">{asset.format}</div></td>
                              <td className="px-3 py-3">
                                <span className={`inline-block rounded border px-1.5 py-0.5 text-[9px] ${statusStyle(asset.status)}`}>
                                  {asset.status.replaceAll('_', ' ')}
                                </span>
                                {assetValidation && !assetValidation.fileExists && (
                                  <p className="mt-1 text-[9px] text-[#F0A36B]">file missing</p>
                                )}
                                {assetValidation?.license.requiresAttribution && (
                                  <p className="mt-1 text-[9px] text-[#E9BE72]">attribution required</p>
                                )}
                              </td>
                              <td className="px-3 py-3 text-[#B7C2D0]">
                                <div>{asset.origin_type}</div>
                                <div className="text-[9px] text-[#758195]">{asset.creator || '—'}</div>
                                {asset.source_url && (
                                  <a href={asset.source_url} target="_blank" rel="noreferrer" className="text-[9px] text-[#8FB8D8] hover:underline">
                                    source page
                                  </a>
                                )}
                              </td>
                              <td className="px-3 py-3 text-[#B7C2D0]">
                                <div>{asset.license || 'Not declared'}{asset.license_version ? ` ${asset.license_version}` : ''}</div>
                                <div className="text-[9px] text-[#758195]">
                                  commercial {asset.commercial_use === true ? 'verified' : 'not verified'} · modify {asset.modification_allowed === true ? 'yes' : 'no/unknown'}
                                </div>
                                {entry.evidenceUrl && (
                                  <a href={entry.evidenceUrl} target="_blank" rel="noreferrer" className="text-[9px] text-[#8FB8D8] hover:underline">
                                    evidence
                                  </a>
                                )}
                              </td>
                              <td className="px-3 py-3 text-[#B7C2D0]">
                                {asset.target_shots.length ? asset.target_shots.join(', ') : <span className="text-[#E9BE72]">none</span>}
                              </td>
                              <td className="px-3 py-3">
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setPreviewAsset(asset)}
                                    className="p-1.5 rounded border border-[#2F3A49] text-[#A7B1C0] hover:text-white"
                                    title="Preview asset"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditState(fromAsset(asset))}
                                    className="p-1.5 rounded border border-[#2F3A49] text-[#A7B1C0] hover:text-white"
                                    title="Correct metadata"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="rounded-2xl border border-[#2A3442] bg-[#0B1016] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-[10px] uppercase tracking-[0.18em] text-[#8D98AA]">Attribution summary</h3>
                    <button type="button" onClick={() => void copyAttribution()} className="text-[10px] text-[#E9BE72] hover:underline">
                      Copy
                    </button>
                  </div>
                  <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-[#080C11] p-3 text-[10px] text-[#B7C2D0]">{detail.attributionMarkdown || 'No attribution records.'}</pre>
                </section>
              </div>
            )}
          </main>
        </div>
      </div>

      {previewAsset && (
        <PreparedAssetPreview
          asset={previewAsset}
          fileUrl={detail?.runtimeAssets.find((entry) => entry.asset.id === previewAsset.id)?.fileUrl ?? null}
          thumbnailUrl={detail?.runtimeAssets.find((entry) => entry.asset.id === previewAsset.id)?.thumbnailUrl ?? null}
          onClose={() => setPreviewAsset(null)}
        />
      )}

      {editState && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/75">
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#2A3442] bg-[#10151D] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#EDE7DB]">Correct metadata — {editState.asset.id}</h3>
                <p className="mt-1 text-[11px] text-[#8D98AA]">
                  Changes are recorded with a reason in the package audit log. Declared evidence is not legal verification.
                </p>
              </div>
              <button type="button" onClick={() => setEditState(null)} className="text-[#8D98AA] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 text-[11px]">
              <label className="block">
                <span className="text-[#8D98AA]">Status</span>
                <select
                  value={editState.status}
                  onChange={(event) => setEditState({ ...editState, status: event.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[#DCE4EE]"
                >
                  {['APPROVED_DIRECT', 'APPROVED_MODIFY', 'ATTRIBUTION_REQUIRED', 'ORIGINAL_READY', 'REVIEW_REQUIRED', 'REJECTED', 'UNKNOWN'].map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[#8D98AA]">Category</span>
                <input value={editState.category} onChange={(event) => setEditState({ ...editState, category: event.target.value })} className="mt-1 w-full rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[#DCE4EE]" />
              </label>
              <label className="block">
                <span className="text-[#8D98AA]">Asset file (project-relative)</span>
                <input value={editState.file} onChange={(event) => setEditState({ ...editState, file: event.target.value })} className="mt-1 w-full rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[#DCE4EE]" />
              </label>
              <label className="block">
                <span className="text-[#8D98AA]">Evidence file</span>
                <input value={editState.evidence_file} onChange={(event) => setEditState({ ...editState, evidence_file: event.target.value })} className="mt-1 w-full rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[#DCE4EE]" />
              </label>
              <label className="block">
                <span className="text-[#8D98AA]">License</span>
                <input value={editState.license} onChange={(event) => setEditState({ ...editState, license: event.target.value })} className="mt-1 w-full rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[#DCE4EE]" />
              </label>
              <label className="block">
                <span className="text-[#8D98AA]">License version</span>
                <input value={editState.license_version} onChange={(event) => setEditState({ ...editState, license_version: event.target.value })} className="mt-1 w-full rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[#DCE4EE]" />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[#8D98AA]">License URL</span>
                <input value={editState.license_url} onChange={(event) => setEditState({ ...editState, license_url: event.target.value })} className="mt-1 w-full rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[#DCE4EE]" />
              </label>
              <label className="block">
                <span className="text-[#8D98AA]">Creator</span>
                <input value={editState.creator} onChange={(event) => setEditState({ ...editState, creator: event.target.value })} className="mt-1 w-full rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[#DCE4EE]" />
              </label>
              <label className="block">
                <span className="text-[#8D98AA]">Source page URL</span>
                <input value={editState.source_url} onChange={(event) => setEditState({ ...editState, source_url: event.target.value })} className="mt-1 w-full rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[#DCE4EE]" />
              </label>
              <label className="block">
                <span className="text-[#8D98AA]">Commercial use</span>
                <select value={editState.commercial_use} onChange={(event) => setEditState({ ...editState, commercial_use: event.target.value as AssetEditState['commercial_use'] })} className="mt-1 w-full rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[#DCE4EE]">
                  <option value="">Unknown / not verified</option>
                  <option value="true">Yes — declared verified</option>
                  <option value="false">No</option>
                </select>
              </label>
              <label className="block">
                <span className="text-[#8D98AA]">Modification allowed</span>
                <select value={editState.modification_allowed} onChange={(event) => setEditState({ ...editState, modification_allowed: event.target.value as AssetEditState['modification_allowed'] })} className="mt-1 w-full rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[#DCE4EE]">
                  <option value="">Unknown</option>
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </select>
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2">
                <input type="checkbox" checked={editState.attribution_required} onChange={(event) => setEditState({ ...editState, attribution_required: event.target.checked })} />
                <span className="text-[#DCE4EE]">Attribution required</span>
              </label>
              <label className="block">
                <span className="text-[#8D98AA]">Raw asset redistribution</span>
                <input value={editState.raw_asset_redistribution} onChange={(event) => setEditState({ ...editState, raw_asset_redistribution: event.target.value })} className="mt-1 w-full rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[#DCE4EE]" />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[#8D98AA]">Exact attribution wording</span>
                <textarea value={editState.attribution_text} onChange={(event) => setEditState({ ...editState, attribution_text: event.target.value })} rows={2} className="mt-1 w-full rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[#DCE4EE]" />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[#8D98AA]">Notes</span>
                <textarea value={editState.notes} onChange={(event) => setEditState({ ...editState, notes: event.target.value })} rows={2} className="mt-1 w-full rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[#DCE4EE]" />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[#8D98AA]">Reason for correction (audit log)</span>
                <input value={editState.reason} onChange={(event) => setEditState({ ...editState, reason: event.target.value })} placeholder="e.g. License page re-checked; exact CC BY 4.0 wording confirmed" className="mt-1 w-full rounded-lg border border-[#2D3747] bg-[#0A0F15] px-2.5 py-2 text-[#DCE4EE]" />
              </label>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setEditState(null)} className="px-3 py-2 rounded-lg border border-[#344052] text-xs text-[#A7B1C0]">Cancel</button>
              <button type="button" onClick={() => void handleSaveEdit()} disabled={savingEdit} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#FAF4EC] text-[#11141B] text-xs font-semibold disabled:opacity-40">
                {savingEdit && <LoaderCircle className="w-3.5 h-3.5 animate-spin" />} Save & re-validate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
