import type { ActiveProjectDescriptor } from './activeProject';
import type { AudioCue } from './audioPlan';
import {
  LIGHTHOUSE_AUDIO_CUES,
  LIGHTHOUSE_DURATION_SEC,
  LIGHTHOUSE_PROJECT_ID,
  LIGHTHOUSE_SENTENCE_TIMINGS,
  LIGHTHOUSE_TOTAL_FRAMES,
} from './lighthouseTimeline';
import {
  FPS,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  clamp01,
  type SceneDefinition,
  type SceneId,
  type SubtitleCue,
  type TimelineEvaluation,
} from './timeline';

/**
 * Prepared-project contract shared by the browser and the server.
 *
 * This module deliberately contains no filesystem access. It validates declared
 * metadata and available evidence; it does not perform legal verification and
 * never infers a licence from a marketplace, domain or download badge.
 */

export const PREPARED_SCHEMA_VERSION = 1;
export const PREPARED_ART_DIRECTION = '2D human/animal characters + low-poly 3D world';
export const PREPARED_MAX_SCENES = 11;

export type PreparedAssetStatus =
  | 'APPROVED_DIRECT'
  | 'APPROVED_MODIFY'
  | 'ATTRIBUTION_REQUIRED'
  | 'ORIGINAL_READY'
  | 'REVIEW_REQUIRED'
  | 'REJECTED'
  | 'UNKNOWN';

export const PREPARED_ASSET_STATUSES: readonly PreparedAssetStatus[] = [
  'APPROVED_DIRECT',
  'APPROVED_MODIFY',
  'ATTRIBUTION_REQUIRED',
  'ORIGINAL_READY',
  'REVIEW_REQUIRED',
  'REJECTED',
  'UNKNOWN',
];

export type PreparedAssetOriginType =
  | 'external_download'
  | 'modified_external'
  | 'original_modeled'
  | 'original_procedural'
  | 'user_supplied'
  | 'studio_library';

export const PREPARED_ORIGIN_TYPES: readonly PreparedAssetOriginType[] = [
  'external_download',
  'modified_external',
  'original_modeled',
  'original_procedural',
  'user_supplied',
  'studio_library',
];

export interface PreparedAsset {
  id: string;
  name: string;
  category: string;
  file: string;
  editable_source?: string | null;
  format: string;
  origin_type: PreparedAssetOriginType | string;
  creator: string;
  source_url?: string | null;
  license: string;
  license_version?: string | null;
  license_url?: string | null;
  commercial_use: boolean | null;
  modification_allowed: boolean | null;
  attribution_required: boolean;
  attribution_text?: string | null;
  raw_asset_redistribution?: string | null;
  status: PreparedAssetStatus | string;
  target_shots: string[];
  dimensions_m?: [number, number, number] | null;
  forward_axis?: string | null;
  up_axis?: string | null;
  pivot_notes?: string | null;
  modifications: string[];
  evidence_file?: string | null;
  notes?: string | null;
  thumbnail?: string | null;
  tags?: string[];
  animation_clips?: string[];
}

export interface PreparedManifest {
  project_id: string;
  schema_version: number;
  art_direction: string;
  title?: string;
  assets: PreparedAsset[];
}

export interface PreparedValidationIssue {
  code: string;
  message: string;
  severity: 'error' | 'warning';
  fatal: boolean;
  assetId?: string;
  path?: string;
}

export interface PreparedLicenseGate {
  allowedForProduction: boolean;
  allowedForModification: boolean;
  requiresAttribution: boolean;
  attributionText: string | null;
  rawRedistributionRestricted: boolean;
  reasons: string[];
  warnings: string[];
}

export interface PreparedAssetValidation {
  asset: PreparedAsset;
  fileExists: boolean | null;
  evidenceExists: boolean | null;
  fileSupported: boolean;
  errors: PreparedValidationIssue[];
  warnings: PreparedValidationIssue[];
  license: PreparedLicenseGate;
}

export interface PreparedManifestValidation {
  ok: boolean;
  manifest: PreparedManifest | null;
  issues: PreparedValidationIssue[];
  assets: PreparedAssetValidation[];
  counts: Record<PreparedAssetStatus, number>;
  attributionMarkdown: string;
}

export type PreparedReadiness = 'READY_FOR_PRODUCTION' | 'READY_WITH_WARNINGS' | 'BLOCKED';

export interface PreparedValidationReport {
  ok: boolean;
  readiness: PreparedReadiness;
  issues: PreparedValidationIssue[];
  assets: PreparedAssetValidation[];
  counts: Record<PreparedAssetStatus, number>;
  attributionMarkdown: string;
  blockingReasons: string[];
  warnings: string[];
}

export interface PreparedSentenceTime {
  id: number;
  text: string;
  startSec: number;
  endSec: number;
}

export interface PreparedShotTime {
  id: string;
  startSec: number;
  endSec: number;
}

export interface PreparedSceneLayoutInstance {
  assetId: string;
  position?: [number, number, number];
  rotationDeg?: [number, number, number];
  scale?: number | [number, number, number];
  note?: string;
}

export interface PreparedSceneLayout {
  shots: Record<string, PreparedSceneLayoutInstance[]>;
}

export interface PreparedTimeline {
  durationSec: number;
  totalFrames: number;
  fps: number;
  scenes: SceneDefinition[];
  subtitleCues: SubtitleCue[];
  sceneShots: Record<string, string[]>;
  shotIds: string[];
  durationSource: 'measured_audio' | 'declared_audio_info' | 'estimated_script' | 'none';
  captionTimingSource:
    | 'sentence_times'
    | 'estimated_from_script'
    | 'none';
  estimatedTiming: boolean;
  timingWarnings: string[];
}

export interface PreparedNarrationInfo {
  status: 'AVAILABLE' | 'NOT_GENERATED' | 'MISSING';
  path: string | null;
  durationSec: number | null;
  durationSource: 'measured_wav' | 'audio_info' | 'estimated_script' | 'unavailable';
  format: string | null;
  sampleRate: number | null;
  channels: number | null;
  bitsPerSample: number | null;
  scriptPath: string | null;
  scriptText: string | null;
  sentenceTimesPath: string | null;
  sentenceTimingEstimated: boolean;
}

export interface PreparedRuntimeAsset {
  asset: PreparedAsset;
  fileUrl: string | null;
  thumbnailUrl: string | null;
  evidenceUrl: string | null;
  license: PreparedLicenseGate;
  fileExists: boolean | null;
}

export interface PreparedPackageFile {
  path: string;
  bytes: number;
  kind: 'manifest' | 'handoff' | 'license' | 'narration' | 'research' | 'asset' | 'source' | 'reference' | 'notes' | 'other';
}

export interface PreparedProjectDetail {
  projectId: string;
  title: string;
  manifest: PreparedManifest;
  timeline: PreparedTimeline;
  narration: PreparedNarrationInfo;
  validation: PreparedValidationReport;
  runtimeAssets: PreparedRuntimeAsset[];
  attributionMarkdown: string;
  licensesMarkdown: string | null;
  handoffMarkdown: string | null;
  factMapMarkdown: string | null;
  sourceListMarkdown: string | null;
  sceneLayout: PreparedSceneLayout | null;
  files: PreparedPackageFile[];
  importedAt: string;
  updatedAt: string;
  sourceLabel: string | null;
}

export interface PreparedProjectSummary {
  projectId: string;
  title: string;
  readiness: PreparedReadiness;
  assetCount: number;
  readyAssetCount: number;
  blockedAssetCount: number;
  narrationStatus: PreparedNarrationInfo['status'];
  durationSec: number;
  importedAt: string;
  updatedAt: string;
  sourceLabel: string | null;
}

export interface PreparedImportSummary {
  projectId: string;
  title: string;
  created: boolean;
  updated: boolean;
  readiness: PreparedReadiness;
  filesImported: number;
  bytesImported: number;
  skippedUnsupported: string[];
  missingFiles: string[];
  licenseIssues: string[];
  narrationStatus: PreparedNarrationInfo['status'];
  durationSec: number;
  readyAssetCount: number;
  reviewAssetCount: number;
  warnings: string[];
}

export interface PreparedManifestValidationOptions {
  fileExists?: (relativePath: string) => boolean;
  knownShotIds?: readonly string[];
  monetizedUse?: boolean;
  requireEvidenceForExternal?: boolean;
}

const STATUS_SET = new Set<string>(PREPARED_ASSET_STATUSES);
const ORIGIN_SET = new Set<string>(PREPARED_ORIGIN_TYPES);
const KNOWN_SHOT_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const SUPPORTED_RUNTIME_ASSET_FORMATS = new Set([
  'glb',
  'gltf',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'avif',
  'ktx2',
]);

function emptyStatusCounts(): Record<PreparedAssetStatus, number> {
  return {
    APPROVED_DIRECT: 0,
    APPROVED_MODIFY: 0,
    ATTRIBUTION_REQUIRED: 0,
    ORIGINAL_READY: 0,
    REVIEW_REQUIRED: 0,
    REJECTED: 0,
    UNKNOWN: 0,
  };
}

function issue(
  code: string,
  message: string,
  severity: 'error' | 'warning',
  extra: Partial<Pick<PreparedValidationIssue, 'fatal' | 'assetId' | 'path'>> = {},
): PreparedValidationIssue {
  return {
    code,
    message,
    severity,
    fatal: extra.fatal ?? false,
    assetId: extra.assetId,
    path: extra.path,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function nullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Normalize and validate a path relative to the prepared-project root.
 * Throws on any path that could escape the root or point outside the package.
 */
export function normalizePreparedPath(rawPath: string, fieldName = 'path'): string {
  if (typeof rawPath !== 'string' || rawPath.trim().length === 0) {
    throw new Error(`${fieldName} is empty.`);
  }
  if (rawPath.includes('\0')) {
    throw new Error(`${fieldName} contains a NUL byte.`);
  }
  const slashNormalized = rawPath.replace(/\\/g, '/');
  if (slashNormalized.startsWith('/') || /^[a-zA-Z]:/.test(slashNormalized)) {
    throw new Error(`${fieldName} must be relative to the project root.`);
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(slashNormalized)) {
    throw new Error(`${fieldName} must be a local relative path, not a URL.`);
  }
  const parts = slashNormalized.split('/');
  if (parts.some((part) => part === '' || part === '.')) {
    throw new Error(`${fieldName} contains an empty or dot segment.`);
  }
  if (parts.some((part) => part === '..')) {
    throw new Error(`${fieldName} attempts to escape the project root.`);
  }
  if (parts.some((part) => /^[a-zA-Z]:$/.test(part))) {
    throw new Error(`${fieldName} contains a drive letter.`);
  }
  return parts.join('/');
}

export function isSafePreparedPath(rawPath: string): boolean {
  try {
    normalizePreparedPath(rawPath);
    return true;
  } catch {
    return false;
  }
}

function normalizeLicense(value: string): string {
  return value.toLowerCase().replace(/[_\s]+/g, ' ').trim();
}

function licenseLooksNonCommercial(value: string): boolean {
  const text = normalizeLicense(value);
  return /(^|[^a-z])nc([^a-z]|$)/.test(text)
    || text.includes('noncommercial')
    || text.includes('non-commercial')
    || text.includes('non commercial')
    || text.includes('editorial use only')
    || text.includes('all rights reserved')
    || text.includes('no commercial');
}

function licenseLooksNoDerivatives(value: string): boolean {
  const text = normalizeLicense(value);
  return /(^|[^a-z])nd([^a-z]|$)/.test(text)
    || text.includes('no derivatives')
    || text.includes('no modification')
    || text.includes('no-derivatives');
}

function licenseLooksCC0(value: string): boolean {
  const text = normalizeLicense(value);
  return text.includes('cc0') || text.includes('public domain') || text.includes('creative commons zero');
}

function licenseLooksAttribution(value: string): boolean {
  if (licenseLooksCC0(value)) return false;
  const text = normalizeLicense(value);
  return text.includes('cc by')
    || text.includes('creative commons attribution')
    || text.includes('attribution');
}

function licenseLooksShareAlike(value: string): boolean {
  const text = normalizeLicense(value);
  return text.includes('share-alike') || text.includes('share alike') || text.includes('sa 4.0') || text.includes('by-sa');
}

function rawRedistributionRestricted(asset: PreparedAsset): boolean {
  const text = normalizeLicense(asset.raw_asset_redistribution ?? '');
  if (!text) {
    // Unknown redistribution rights are handled conservatively for packaging.
    if (asset.status === 'ORIGINAL_READY') return false;
    if (licenseLooksCC0(asset.license)) return false;
    return asset.origin_type === 'external_download' || asset.origin_type === 'modified_external';
  }
  if (
    text.includes('forbidden')
    || text.includes('prohibited')
    || text.includes('not allowed')
    || text.includes('not permitted')
    || text.includes('no redistribution')
    || text.includes('project-internal')
    || text.includes('project internal')
    || text.includes('internal only')
    || text.includes('restricted')
    || text.includes('no resale')
  ) {
    return true;
  }
  return !(
    text.includes('allowed')
    || text.includes('permitted')
    || text.includes('unrestricted')
    || text.includes('may be redistributed')
  );
}

export function evaluatePreparedLicenseGate(
  asset: PreparedAsset,
  options: {
    monetizedUse?: boolean;
    evidenceExists?: boolean | null;
    fileSupported?: boolean;
    requireEvidenceForExternal?: boolean;
  } = {},
): PreparedLicenseGate {
  const monetizedUse = options.monetizedUse ?? true;
  const requireEvidence = options.requireEvidenceForExternal ?? true;
  const reasons: string[] = [];
  const warnings: string[] = [];
  const status = String(asset.status) as PreparedAssetStatus;
  const isOriginal = status === 'ORIGINAL_READY';
  const isOriginalOrigin =
    asset.origin_type === 'original_modeled'
    || asset.origin_type === 'original_procedural'
    || asset.origin_type === 'studio_library';
  const isExternal =
    asset.origin_type === 'external_download'
    || asset.origin_type === 'modified_external';

  if (!STATUS_SET.has(status)) {
    reasons.push(`Unknown asset status "${String(asset.status)}".`);
  }
  if (status === 'REVIEW_REQUIRED') reasons.push('Asset is marked REVIEW_REQUIRED.');
  if (status === 'REJECTED') reasons.push('Asset is marked REJECTED.');
  if (status === 'UNKNOWN') reasons.push('Asset licence status is UNKNOWN.');
  if (options.fileSupported === false) reasons.push('Asset file format is not supported by the production pipeline.');
  if (isOriginal && !isOriginalOrigin) {
    reasons.push('ORIGINAL_READY requires an original or studio-library origin type.');
  }
  if (!isOriginal && isOriginalOrigin && status.startsWith('APPROVED')) {
    warnings.push('An original asset is marked with an external approval status; consider ORIGINAL_READY.');
  }

  if (!isOriginal && STATUS_SET.has(status) && (status.startsWith('APPROVED') || status === 'ATTRIBUTION_REQUIRED')) {
    if (monetizedUse && asset.commercial_use !== true) {
      reasons.push('Commercial use is not verified; null/false/unknown never counts as approval.');
    }
    if (!asset.license || normalizeLicense(asset.license) === 'unknown') {
      reasons.push('Licence name/version is missing or unknown.');
    }
    if (licenseLooksNonCommercial(asset.license)) {
      reasons.push('Declared licence is non-commercial/editorial and cannot approve monetized use.');
    }
    if (licenseLooksNoDerivatives(asset.license)) {
      reasons.push('Declared licence forbids derivatives.');
    }
    if (isExternal && requireEvidence) {
      if (!asset.evidence_file) {
        reasons.push('External asset has no saved licence evidence file.');
      } else if (options.evidenceExists === false) {
        reasons.push('Declared licence evidence file does not exist in the package.');
      }
      if (!asset.source_url) {
        reasons.push('External asset has no source page URL.');
      }
    }
    if (isExternal && asset.license === 'original_project_asset') {
      reasons.push('An external asset cannot claim original_project_asset as its licence.');
    }
    if (status === 'APPROVED_MODIFY' && asset.modification_allowed !== true) {
      reasons.push('APPROVED_MODIFY requires modification_allowed: true.');
    }
    if (status === 'APPROVED_DIRECT' && asset.attribution_required) {
      reasons.push('Asset requires attribution but is not marked ATTRIBUTION_REQUIRED.');
    }
    if (status === 'APPROVED_DIRECT' && licenseLooksAttribution(asset.license)) {
      reasons.push('Declared licence requires attribution; use ATTRIBUTION_REQUIRED with exact wording.');
    }
    if (
      status === 'APPROVED_DIRECT'
      && licenseLooksShareAlike(asset.license)
    ) {
      reasons.push('Share-alike terms require attribution/share-alike review.');
    }
    if (status === 'ATTRIBUTION_REQUIRED') {
      if (!asset.attribution_required) {
        reasons.push('ATTRIBUTION_REQUIRED must set attribution_required: true.');
      }
      if (!asset.attribution_text || asset.attribution_text.trim().length === 0) {
        reasons.push('ATTRIBUTION_REQUIRED needs exact attribution wording.');
      }
    }
  }

  if (asset.modification_allowed !== true) {
    warnings.push('Modification is not permitted by the declared licence.');
  }
  if (status === 'APPROVED_MODIFY' && asset.modifications.length === 0) {
    warnings.push('APPROVED_MODIFY has no recorded modifications yet.');
  }
  if (isExternal && !asset.license_version) {
    warnings.push('Licence version is not recorded.');
  }
  if (isExternal && !asset.license_url) {
    warnings.push('Licence text URL is not recorded.');
  }
  if (asset.commercial_use === false) {
    warnings.push('Declared commercial_use is false.');
  }

  const allowedForProduction = reasons.length === 0;
  const requiresAttribution =
    status === 'ATTRIBUTION_REQUIRED'
    || asset.attribution_required
    || licenseLooksAttribution(asset.license)
    || licenseLooksShareAlike(asset.license);

  return {
    allowedForProduction,
    allowedForModification:
      allowedForProduction && asset.modification_allowed === true,
    requiresAttribution,
    attributionText: asset.attribution_text?.trim() || null,
    rawRedistributionRestricted: rawRedistributionRestricted(asset),
    reasons,
    warnings,
  };
}

function normalizeAsset(raw: unknown, index: number): { asset: PreparedAsset; issues: PreparedValidationIssue[] } {
  const issues: PreparedValidationIssue[] = [];
  if (!isPlainObject(raw)) {
    const asset = {
      id: '',
      name: '',
      category: '',
      file: '',
      format: '',
      origin_type: 'unknown',
      creator: '',
      license: '',
      commercial_use: null,
      modification_allowed: null,
      attribution_required: false,
      status: 'UNKNOWN',
      target_shots: [],
      modifications: [],
    } as PreparedAsset;
    issues.push(issue('INVALID_ASSET_ENTRY', `Asset entry ${index + 1} is not an object.`, 'error', { fatal: true }));
    return { asset, issues };
  }

  const id = stringValue(raw.id);
  const name = stringValue(raw.name);
  const category = stringValue(raw.category);
  const file = stringValue(raw.file);
  const format = stringValue(raw.format).toLowerCase();
  const originType = stringValue(raw.origin_type);
  const creator = stringValue(raw.creator);
  const license = stringValue(raw.license);
  const status = stringValue(raw.status) || 'UNKNOWN';
  const targetShots = Array.from(new Set(stringArray(raw.target_shots)));

  const asset: PreparedAsset = {
    id,
    name,
    category,
    file,
    editable_source: nullableString(raw.editable_source),
    format,
    origin_type: originType,
    creator,
    source_url: nullableString(raw.source_url),
    license,
    license_version: nullableString(raw.license_version),
    license_url: nullableString(raw.license_url),
    commercial_use: typeof raw.commercial_use === 'boolean' ? raw.commercial_use : null,
    modification_allowed:
      typeof raw.modification_allowed === 'boolean' ? raw.modification_allowed : null,
    attribution_required: raw.attribution_required === true,
    attribution_text: nullableString(raw.attribution_text),
    raw_asset_redistribution: nullableString(raw.raw_asset_redistribution),
    status,
    target_shots: targetShots,
    dimensions_m: null,
    forward_axis: nullableString(raw.forward_axis),
    up_axis: nullableString(raw.up_axis),
    pivot_notes: nullableString(raw.pivot_notes),
    modifications: stringArray(raw.modifications),
    evidence_file: nullableString(raw.evidence_file),
    notes: nullableString(raw.notes),
    thumbnail: nullableString(raw.thumbnail),
    tags: stringArray(raw.tags),
    animation_clips: stringArray(raw.animation_clips),
  };

  if (Array.isArray(raw.dimensions_m) && raw.dimensions_m.length === 3) {
    const dims = raw.dimensions_m.map((value) => Number(value));
    if (dims.every((value) => Number.isFinite(value) && value > 0)) {
      asset.dimensions_m = [dims[0], dims[1], dims[2]];
    } else {
      issues.push(issue('INVALID_DIMENSIONS', `Asset ${id || index + 1} has invalid dimensions_m.`, 'warning', { assetId: id }));
    }
  } else if (raw.dimensions_m != null) {
    issues.push(issue('INVALID_DIMENSIONS', `Asset ${id || index + 1} dimensions_m must be three positive numbers.`, 'warning', { assetId: id }));
  }

  for (const field of [
    ['id', id],
    ['name', name],
    ['category', category],
    ['file', file],
    ['format', format],
    ['origin_type', originType],
    ['creator', creator],
    ['license', license],
  ] as const) {
    if (!field[1]) {
      issues.push(issue('MISSING_FIELD', `Asset ${id || index + 1} is missing required field "${field[0]}".`, 'error', { assetId: id || undefined }));
    }
  }

  if (!STATUS_SET.has(status)) {
    issues.push(issue('INVALID_STATUS', `Asset ${id || index + 1} has unsupported status "${status}".`, 'error', { assetId: id }));
  }
  if (originType && !ORIGIN_SET.has(originType)) {
    issues.push(issue('INVALID_ORIGIN', `Asset ${id || index + 1} has unsupported origin_type "${originType}".`, 'warning', { assetId: id }));
  }
  if (targetShots.length !== (Array.isArray(raw.target_shots) ? raw.target_shots.length : 0)) {
    issues.push(issue('DUPLICATE_TARGET_SHOT', `Asset ${id || index + 1} has duplicate target_shots entries.`, 'warning', { assetId: id }));
  }
  for (const shot of targetShots) {
    if (!KNOWN_SHOT_RE.test(shot)) {
      issues.push(issue('INVALID_SHOT_ID', `Asset ${id || index + 1} references invalid shot ID "${shot}".`, 'warning', { assetId: id }));
    }
  }

  for (const [field, rawPath] of [
    ['file', asset.file],
    ['editable_source', asset.editable_source],
    ['evidence_file', asset.evidence_file],
    ['thumbnail', asset.thumbnail],
  ] as const) {
    if (!rawPath) continue;
    try {
      const normalized = normalizePreparedPath(rawPath, `${field}`);
      if (field === 'file') asset.file = normalized;
      else if (field === 'editable_source') asset.editable_source = normalized;
      else if (field === 'evidence_file') asset.evidence_file = normalized;
      else asset.thumbnail = normalized;
    } catch (err) {
      issues.push(issue('UNSAFE_PATH', `Asset ${id || index + 1} ${field}: ${(err as Error).message}`, 'error', { fatal: true, assetId: id, path: rawPath }));
    }
  }

  if (asset.editable_source && asset.file && asset.editable_source === asset.file) {
    issues.push(issue('SAME_EDITABLE_SOURCE', `Asset ${id || index + 1} editable_source should differ from the runtime file.`, 'warning', { assetId: id }));
  }

  const isCharacter = /(^|[-_])char(acter)?([-_]|$)|character|human|animal/i.test(`${asset.id} ${asset.category} ${asset.name}`);
  const is3d = asset.format === 'glb' || asset.format === 'gltf';
  if (isCharacter && is3d) {
    issues.push(issue('CHARACTER_MUST_BE_2D', `Asset ${id || index + 1} looks like a human/animal character but is a 3D model. TALEORBIT characters must stay illustrated 2D.`, 'error', { assetId: id }));
  }

  return { asset, issues };
}

export function parsePreparedManifest(input: unknown): {
  manifest: PreparedManifest | null;
  issues: PreparedValidationIssue[];
} {
  const issues: PreparedValidationIssue[] = [];
  if (!isPlainObject(input)) {
    return {
      manifest: null,
      issues: [issue('INVALID_MANIFEST_ROOT', 'asset_manifest.json must contain a JSON object.', 'error', { fatal: true })],
    };
  }

  const projectId = stringValue(input.project_id);
  const schemaVersion = Number(input.schema_version);
  const artDirection = stringValue(input.art_direction);
  const assetsRaw = input.assets;

  if (!projectId) {
    issues.push(issue('MISSING_PROJECT_ID', 'Manifest is missing project_id.', 'error', { fatal: true }));
  } else if (projectId.length > 80 || !/^[A-Za-z0-9][A-Za-z0-9 _.-]*$/.test(projectId)) {
    issues.push(issue('INVALID_PROJECT_ID', 'project_id must use letters, numbers, spaces, dots, underscores or hyphens.', 'error', { fatal: true }));
  }
  if (!Number.isInteger(schemaVersion) || schemaVersion < 1) {
    issues.push(issue('INVALID_SCHEMA_VERSION', 'schema_version must be a positive integer.', 'error', { fatal: true }));
  } else if (schemaVersion !== PREPARED_SCHEMA_VERSION) {
    issues.push(issue(
      'UNSUPPORTED_SCHEMA_VERSION',
      `Manifest schema_version ${schemaVersion} is not supported by this Studio build (expected ${PREPARED_SCHEMA_VERSION}). No silent migration was applied.`,
      'error',
      { fatal: true },
    ));
  }
  if (!artDirection) {
    issues.push(issue('MISSING_ART_DIRECTION', 'Manifest is missing art_direction.', 'error', { fatal: true }));
  } else if (artDirection !== PREPARED_ART_DIRECTION) {
    issues.push(issue(
      'ART_DIRECTION_MISMATCH',
      `Manifest art_direction is "${artDirection}" instead of the TALEORBIT hybrid direction.`,
      'warning',
    ));
  }
  if (!Array.isArray(assetsRaw)) {
    issues.push(issue('INVALID_ASSETS', 'Manifest assets must be an array.', 'error', { fatal: true }));
    return { manifest: null, issues };
  }
  if (assetsRaw.length === 0) {
    issues.push(issue('EMPTY_ASSETS', 'Manifest has no assets.', 'warning'));
  }

  const assets: PreparedAsset[] = [];
  const seen = new Set<string>();
  const duplicateIds = new Set<string>();
  assetsRaw.forEach((raw, index) => {
    const normalized = normalizeAsset(raw, index);
    issues.push(...normalized.issues);
    const { asset } = normalized;
    if (asset.id) {
      if (seen.has(asset.id)) duplicateIds.add(asset.id);
      seen.add(asset.id);
    }
    assets.push(asset);
  });
  for (const id of duplicateIds) {
    issues.push(issue('DUPLICATE_ASSET_ID', `Asset ID "${id}" is declared more than once.`, 'error', { fatal: true, assetId: id }));
  }

  const manifest: PreparedManifest = {
    project_id: projectId,
    schema_version: schemaVersion,
    art_direction: artDirection,
    title: nullableString(input.title) ?? undefined,
    assets,
  };

  return { manifest, issues };
}

function buildAttributionMarkdown(assets: readonly PreparedAssetValidation[]): string {
  const required = assets.filter((entry) => entry.license.requiresAttribution);
  const lines = ['# Attribution', '']; 
  if (required.length === 0) {
    lines.push('No attribution is required by the declared asset manifest records.', '');
    return lines.join('\n');
  }
  lines.push('Include this information in the video description/credits where the licence requires it.', '');
  for (const entry of required) {
    const { asset } = entry;
    lines.push(`## ${asset.id} — ${asset.name}`);
    lines.push('');
    lines.push(`- Creator: ${asset.creator || 'not recorded'}`);
    lines.push(`- Licence: ${asset.license || 'not recorded'}${asset.license_version ? ` ${asset.license_version}` : ''}`);
    if (asset.license_url) lines.push(`- Licence URL: ${asset.license_url}`);
    if (asset.source_url) lines.push(`- Source: ${asset.source_url}`);
    lines.push(`- Required credit: ${asset.attribution_text || 'MISSING — review before publication'}`);
    lines.push('');
  }
  return lines.join('\n');
}

export function validatePreparedManifest(
  input: unknown,
  options: PreparedManifestValidationOptions = {},
): PreparedManifestValidation {
  const parsed = parsePreparedManifest(input);
  const issues = [...parsed.issues];
  const counts = emptyStatusCounts();
  const assets: PreparedAssetValidation[] = [];
  const knownShots = options.knownShotIds ? new Set(options.knownShotIds) : null;
  const fileExists = options.fileExists;

  for (const asset of parsed.manifest?.assets ?? []) {
    const assetIssues: PreparedValidationIssue[] = [];
    const assetWarnings: PreparedValidationIssue[] = [];
    const status = String(asset.status) as PreparedAssetStatus;
    if (STATUS_SET.has(status)) counts[status]++;

    let exists: boolean | null = null;
    if (fileExists && asset.file && isSafePreparedPath(asset.file)) {
      exists = fileExists(asset.file);
      if (!exists) {
        assetIssues.push(issue('MISSING_ASSET_FILE', `Asset ${asset.id} file is missing: ${asset.file}`, 'error', { assetId: asset.id, path: asset.file }));
      }
    }

    let evidenceExists: boolean | null = null;
    if (fileExists && asset.evidence_file && isSafePreparedPath(asset.evidence_file)) {
      evidenceExists = fileExists(asset.evidence_file);
      if (!evidenceExists) {
        assetWarnings.push(issue('MISSING_EVIDENCE_FILE', `Asset ${asset.id} evidence file is missing: ${asset.evidence_file}`, 'warning', { assetId: asset.id, path: asset.evidence_file }));
      }
    }

    const fileSupported = !asset.format || SUPPORTED_RUNTIME_ASSET_FORMATS.has(asset.format);
    if (!fileSupported) {
      assetIssues.push(issue(
        'UNSUPPORTED_FORMAT',
        `Asset ${asset.id} format "${asset.format}" is not loadable by the production pipeline. Export as GLB/GLTF or a supported image.`,
        'error',
        { assetId: asset.id, path: asset.file },
      ));
    }

    if (knownShots) {
      for (const shot of asset.target_shots) {
        if (!knownShots.has(shot)) {
          assetIssues.push(issue('UNKNOWN_TARGET_SHOT', `Asset ${asset.id} references target shot "${shot}" which is not in the shot manifest.`, 'error', { assetId: asset.id }));
        }
      }
    }

    for (const field of ['forward_axis', 'up_axis'] as const) {
      const axis = asset[field];
      if (axis && !/^[+-][XYZ]$/i.test(axis)) {
        assetWarnings.push(issue('INVALID_AXIS', `Asset ${asset.id} ${field} "${axis}" is not an axis such as +Y or +Z.`, 'warning', { assetId: asset.id }));
      }
    }

    const license = evaluatePreparedLicenseGate(asset, {
      monetizedUse: options.monetizedUse ?? true,
      evidenceExists,
      fileSupported,
      requireEvidenceForExternal: options.requireEvidenceForExternal ?? true,
    });
    for (const reason of license.reasons) {
      assetIssues.push(issue('LICENSE_GATE', `Asset ${asset.id}: ${reason}`, 'error', { assetId: asset.id }));
    }
    for (const warning of license.warnings) {
      assetWarnings.push(issue('LICENSE_WARNING', `Asset ${asset.id}: ${warning}`, 'warning', { assetId: asset.id }));
    }
    if (asset.target_shots.length === 0) {
      assetWarnings.push(issue('NO_TARGET_SHOTS', `Asset ${asset.id} has no target_shots; it will not be auto-placed in production.`, 'warning', { assetId: asset.id }));
    }

    assets.push({
      asset,
      fileExists: exists,
      evidenceExists,
      fileSupported,
      errors: assetIssues,
      warnings: assetWarnings,
      license,
    });
    issues.push(...assetIssues, ...assetWarnings);
  }

  const fatal = issues.some((item) => item.fatal);
  return {
    ok: !fatal,
    manifest: parsed.manifest,
    issues,
    assets,
    counts,
    attributionMarkdown: buildAttributionMarkdown(assets),
  };
}

export function rawRedistributionIsRestricted(asset: PreparedAsset): boolean {
  return rawRedistributionRestricted(asset);
}

export function buildPreparedReadiness(
  validation: Pick<PreparedManifestValidation, 'ok' | 'issues' | 'assets' | 'counts'>,
  timeline: Pick<PreparedTimeline, 'durationSec'>,
  narration: Pick<PreparedNarrationInfo, 'status' | 'scriptText'>,
  packageIssues: readonly PreparedValidationIssue[] = [],
): PreparedValidationReport {
  const issues = [...validation.issues, ...packageIssues];
  const blockingReasons: string[] = [];
  const warnings: string[] = [];

  if (!validation.ok) blockingReasons.push('Manifest is structurally invalid; import is refused or project cannot enter production.');
  for (const item of issues) {
    if (item.fatal) blockingReasons.push(item.message);
    else if (item.severity === 'warning') warnings.push(item.message);
  }
  if (timeline.durationSec <= 0) {
    blockingReasons.push('No usable narration duration. Provide voiceover.wav/audio_info.json or script timing before production.');
  }
  if (!narration.scriptText && narration.status !== 'AVAILABLE') {
    blockingReasons.push('Narration script and audio are both missing.');
  }
  if (narration.status === 'NOT_GENERATED' || narration.status === 'MISSING') {
    if (narration.scriptText) warnings.push('Voiceover is not available; Studio will use estimated script timing until audio is supplied.');
    else blockingReasons.push('Narration audio is unavailable and no script exists.');
  } else if (narration.status === 'AVAILABLE') {
    // Available audio remains the timing authority.
  }

  const targetedAssets = validation.assets.filter((entry) => entry.asset.target_shots.length > 0);
  const productionReadyTargeted = targetedAssets.filter((entry) => entry.license.allowedForProduction && entry.fileExists !== false && entry.fileSupported);
  for (const entry of targetedAssets) {
    if (entry.fileExists === false) {
      blockingReasons.push(`Targeted asset ${entry.asset.id} file is missing.`);
    }
    if (!entry.fileSupported) {
      blockingReasons.push(`Targeted asset ${entry.asset.id} uses an unsupported format.`);
    }
    if (!entry.license.allowedForProduction) {
      blockingReasons.push(`Targeted asset ${entry.asset.id} is blocked: ${entry.license.reasons[0] || 'licence not approved'}.`);
    }
  }
  if (targetedAssets.length > 0 && productionReadyTargeted.length === 0) {
    blockingReasons.push('No targeted asset is ready for production.');
  }
  for (const entry of validation.assets) {
    if (entry.asset.target_shots.length === 0 && !entry.license.allowedForProduction) {
      warnings.push(`${entry.asset.id} is not approved and is not assigned to a target shot; it will remain unavailable.`);
    }
    for (const warning of entry.warnings) warnings.push(warning.message);
  }
  if (validation.counts.REVIEW_REQUIRED + validation.counts.REJECTED + validation.counts.UNKNOWN > 0) {
    warnings.push('Some assets are unresolved or rejected; they are blocked from production use.');
  }
  if (!validation.issues.some((item) => item.code === 'ART_DIRECTION_MISMATCH')) {
    // no-op; the manifest is checked separately
  } else {
    warnings.push('Manifest art direction does not exactly match the TALEORBIT hybrid direction.');
  }

  const uniqueBlocking = Array.from(new Set(blockingReasons));
  const uniqueWarnings = Array.from(new Set(warnings));
  const readiness: PreparedReadiness = uniqueBlocking.length > 0
    ? 'BLOCKED'
    : uniqueWarnings.length > 0
      ? 'READY_WITH_WARNINGS'
      : 'READY_FOR_PRODUCTION';

  return {
    ok: validation.ok,
    readiness,
    issues,
    assets: validation.assets,
    counts: validation.counts,
    attributionMarkdown: buildAttributionMarkdown(validation.assets),
    blockingReasons: uniqueBlocking,
    warnings: uniqueWarnings,
  };
}

/**
 * Parse a WAV header without relying on browser audio APIs. Returns the
 * measured duration when the file is PCM WAV; otherwise null.
 */
export function parseWavInfo(bytes: Uint8Array): {
  durationSec: number;
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  format: string;
} | null {
  if (bytes.byteLength < 44) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const wave = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff !== 'RIFF' || wave !== 'WAVE') return null;

  let offset = 12;
  let sampleRate = 0;
  let channels = 0;
  let bitsPerSample = 0;
  let byteRate = 0;
  let audioFormat = 0;
  let dataSize: number | null = null;
  while (offset + 8 <= bytes.byteLength) {
    const chunkId = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    const chunkSize = view.getUint32(offset + 4, true);
    const dataStart = offset + 8;
    if (chunkId === 'fmt ' && dataStart + 16 <= bytes.byteLength) {
      audioFormat = view.getUint16(dataStart, true);
      channels = view.getUint16(dataStart + 2, true);
      sampleRate = view.getUint32(dataStart + 4, true);
      byteRate = view.getUint32(dataStart + 8, true);
      bitsPerSample = view.getUint16(dataStart + 14, true);
    } else if (chunkId === 'data') {
      dataSize = chunkSize;
      if (chunkSize === 0xffffffff) {
        dataSize = bytes.byteLength - dataStart;
      }
      break;
    }
    offset = dataStart + chunkSize + (chunkSize % 2);
    if (chunkSize > bytes.byteLength) break;
  }

  if (!dataSize || !byteRate || !sampleRate || !channels) return null;
  return {
    durationSec: dataSize / byteRate,
    sampleRate,
    channels,
    bitsPerSample,
    format: audioFormat === 3 ? 'wav_float' : 'wav_pcm',
  };
}

export function splitScriptIntoSentences(script: string): string[] {
  return script
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}|(?<=[.!?])\s+(?=[A-Z0-9“"'])/g)
    .map((line) => line.replace(/^[-*#>\d.\s]+/, '').trim())
    .filter((line) => line.length > 0);
}

function estimateSentenceTimes(script: string, durationSec: number): PreparedSentenceTime[] {
  const sentences = splitScriptIntoSentences(script);
  if (sentences.length === 0 || durationSec <= 0) return [];
  const weights = sentences.map((sentence) => Math.max(1, sentence.replace(/\s+/g, ' ').trim().length));
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const estimatedDuration = Math.max(0.8, durationSec);
  let cursor = 0;
  return sentences.map((text, index) => {
    const span = (weights[index] / totalWeight) * estimatedDuration;
    const start = cursor;
    const end = index === sentences.length - 1 ? estimatedDuration : Math.min(estimatedDuration, start + span);
    cursor = end;
    return { id: index + 1, text, startSec: start, endSec: end };
  });
}

function normalizeSentenceTimes(raw: unknown): PreparedSentenceTime[] | null {
  const source: unknown[] | null = Array.isArray(raw)
    ? raw
    : isPlainObject(raw) && Array.isArray((raw as Record<string, unknown>).sentences)
      ? (raw as Record<string, unknown>).sentences as unknown[]
      : isPlainObject(raw) && Array.isArray((raw as Record<string, unknown>).segments)
        ? (raw as Record<string, unknown>).segments as unknown[]
        : isPlainObject(raw) && Array.isArray((raw as Record<string, unknown>).cues)
          ? (raw as Record<string, unknown>).cues as unknown[]
          : null;
  if (!source) return null;
  const result: PreparedSentenceTime[] = [];
  for (let index = 0; index < source.length; index++) {
    const entry = source[index];
    if (!isPlainObject(entry)) return null;
    const text = stringValue(entry.text ?? entry.sentence ?? entry.transcript);
    const start = Number(entry.start_sec ?? entry.startSec ?? entry.start ?? entry.start_time);
    const end = Number(entry.end_sec ?? entry.endSec ?? entry.end ?? entry.end_time);
    if (!text || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
    result.push({ id: index + 1, text, startSec: start, endSec: end });
  }
  return result.length > 0 ? result : null;
}

export function parseSentenceTimesJson(raw: unknown): PreparedSentenceTime[] | null {
  return normalizeSentenceTimes(raw);
}

function normalizeShotTimes(raw: unknown): PreparedShotTime[] | null {
  const source: unknown[] | null = Array.isArray(raw)
    ? raw
    : isPlainObject(raw) && Array.isArray((raw as Record<string, unknown>).shots)
      ? (raw as Record<string, unknown>).shots as unknown[]
      : null;
  if (!source) return null;
  const result: PreparedShotTime[] = [];
  for (let index = 0; index < source.length; index++) {
    const entry = source[index];
    if (!isPlainObject(entry)) return null;
    const id = stringValue(entry.id ?? entry.shot_id ?? entry.shotId);
    const start = Number(entry.start_sec ?? entry.startSec ?? entry.start ?? entry.start_time);
    const end = Number(entry.end_sec ?? entry.endSec ?? entry.end ?? entry.end_time);
    if (!id || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
    result.push({ id, startSec: start, endSec: end });
  }
  return result.length > 0 ? result : null;
}

export function parseShotTimesJson(raw: unknown): PreparedShotTime[] | null {
  return normalizeShotTimes(raw);
}

export function parseSceneLayoutJson(raw: unknown): PreparedSceneLayout | null {
  if (!isPlainObject(raw) || !isPlainObject(raw.shots)) return null;
  const shots: Record<string, PreparedSceneLayoutInstance[]> = {};
  for (const [shotId, entries] of Object.entries(raw.shots)) {
    if (!KNOWN_SHOT_RE.test(shotId) || !Array.isArray(entries)) continue;
    const normalized: PreparedSceneLayoutInstance[] = [];
    for (const entry of entries) {
      if (!isPlainObject(entry)) continue;
      const assetId = stringValue(entry.assetId ?? entry.asset_id);
      if (!assetId) continue;
      const position = Array.isArray(entry.position) && entry.position.length === 3
        ? entry.position.map(Number) as [number, number, number]
        : undefined;
      const rotationDeg = Array.isArray(entry.rotationDeg) && entry.rotationDeg.length === 3
        ? entry.rotationDeg.map(Number) as [number, number, number]
        : undefined;
      const rawScale = entry.scale;
      const scale = typeof rawScale === 'number'
        ? rawScale
        : Array.isArray(rawScale) && rawScale.length === 3
          ? rawScale.map(Number) as [number, number, number]
          : undefined;
      normalized.push({ assetId, position, rotationDeg, scale });
    }
    shots[shotId] = normalized;
  }
  return { shots };
}

function chunkEvenly<T>(items: readonly T[], maxGroups: number): T[][] {
  if (items.length === 0) return [];
  const groupCount = Math.min(maxGroups, items.length);
  const groups: T[][] = Array.from({ length: groupCount }, () => []);
  items.forEach((item, index) => {
    const groupIndex = Math.min(groupCount - 1, Math.floor((index / items.length) * groupCount));
    groups[groupIndex].push(item);
  });
  return groups.filter((group) => group.length > 0);
}

function sceneLabelForShots(shots: readonly string[], index: number): string {
  if (shots.length === 0) return `Scene ${String(index + 1).padStart(2, '0')}`;
  if (shots.length === 1) return shots[0];
  return `${shots[0]}–${shots[shots.length - 1]}`;
}

export interface PreparedTimelineInput {
  manifest: PreparedManifest;
  durationSec?: number | null;
  durationSource?: PreparedTimeline['durationSource'];
  scriptText?: string | null;
  sentenceTimes?: PreparedSentenceTime[] | null;
  sentenceTimingEstimated?: boolean;
  shotTimes?: PreparedShotTime[] | null;
}

export function buildPreparedTimeline(input: PreparedTimelineInput): PreparedTimeline {
  const timingWarnings: string[] = [];
  const script = input.scriptText?.trim() ?? '';
  let durationSec = Number(input.durationSec);
  let durationSource = input.durationSource ?? 'none';
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    const estimated = script ? Math.max(2, splitScriptIntoSentences(script).length * 3.2) : 0;
    durationSec = estimated;
    durationSource = estimated > 0 ? 'estimated_script' : 'none';
    if (estimated > 0) timingWarnings.push('Narration duration is estimated from the script because audio metadata is unavailable.');
  }

  let sentences = input.sentenceTimes ?? null;
  let captionTimingSource: PreparedTimeline['captionTimingSource'] = 'sentence_times';
  let estimatedTiming = input.sentenceTimingEstimated === true;
  if (durationSec > 0) {
    if (!sentences || sentences.length === 0) {
      sentences = estimateSentenceTimes(script, durationSec);
      captionTimingSource = sentences.length > 0 ? 'estimated_from_script' : 'none';
      if (sentences.length > 0) {
        estimatedTiming = true;
        timingWarnings.push('Sentence timings are estimated from the script; they are labeled as estimated.');
      }
    } else {
      const clamped = sentences
        .map((sentence, index) => ({
          ...sentence,
          id: index + 1,
          startSec: Math.max(0, Math.min(durationSec, sentence.startSec)),
          endSec: Math.max(0, Math.min(durationSec, sentence.endSec)),
        }))
        .filter((sentence) => sentence.text.trim().length > 0 && sentence.endSec > sentence.startSec)
        .sort((a, b) => a.startSec - b.startSec);
      if (clamped.length === 0) {
        sentences = estimateSentenceTimes(script, durationSec);
        captionTimingSource = sentences.length > 0 ? 'estimated_from_script' : 'none';
        estimatedTiming = true;
        timingWarnings.push('sentence_times.json did not contain usable cues; timings were estimated.');
      } else {
        sentences = clamped;
        timingWarnings.push('Sentence timings are taken from sentence_times.json.');
      }
    }
  } else {
    sentences = [];
    captionTimingSource = 'none';
  }

  const citedShots = Array.from(new Set(
    input.manifest.assets.flatMap((asset) => asset.target_shots)
      .map((shot) => shot.trim())
      .filter(Boolean),
  ));
  const shotTimes = input.shotTimes ?? null;
  const orderedShots = shotTimes && shotTimes.length > 0
    ? shotTimes.map((shot) => shot.id)
    : citedShots;
  const knownShotIds = new Set(orderedShots);
  for (const shot of citedShots) {
    if (orderedShots.length > 0 && !knownShotIds.has(shot)) {
      timingWarnings.push(`Asset target shot ${shot} is not present in the shot timing table.`);
    }
  }

  const totalFrames = Math.max(0, Math.round(durationSec * FPS));
  const groups = orderedShots.length > 0
    ? chunkEvenly(orderedShots, PREPARED_MAX_SCENES)
    : chunkEvenly(
        (sentences && sentences.length > 0
          ? sentences
          : [{ id: 1, text: 'Prepared project', startSec: 0, endSec: Math.max(durationSec, 1) }]
        ),
        Math.min(6, Math.max(1, sentences?.length ?? 1)),
      ).map(() => [] as string[]);

  const sceneCount = Math.max(1, groups.length);
  const useShotTimes =
    Boolean(shotTimes && shotTimes.length === sceneCount) &&
    shotTimes!.every(
      (shot, idx) =>
        Number.isFinite(shot.startSec) &&
        Number.isFinite(shot.endSec) &&
        shot.endSec > shot.startSec &&
        (idx === 0 || shot.startSec >= shotTimes![idx - 1].startSec),
    );

  const scenes: SceneDefinition[] = [];
  const sceneShots: Record<string, string[]> = {};
  for (let index = 0; index < sceneCount; index++) {
    const startSec = useShotTimes
      ? Math.max(0, Math.min(durationSec, shotTimes![index].startSec))
      : durationSec > 0
        ? (durationSec * index) / sceneCount
        : 0;
    const endSec = useShotTimes
      ? index === sceneCount - 1
        ? durationSec
        : Math.max(startSec, Math.min(durationSec, shotTimes![index].endSec))
      : durationSec > 0
        ? (durationSec * (index + 1)) / sceneCount
        : 0;
    const startFrame = Math.max(0, Math.floor(startSec * FPS));
    const endFrame = Math.max(startFrame, Math.min(
      Math.max(0, totalFrames - 1),
      Math.ceil(endSec * FPS) - 1,
    ));
    const shotGroup = groups[index] ?? [];
    const id = String(index + 1).padStart(2, '0') as SceneId;
    const cue = sentences?.find((sentence) => sentence.startSec >= startSec && sentence.startSec < endSec)
      ?? sentences?.[Math.min(index, (sentences?.length ?? 1) - 1)]
      ?? null;
    scenes.push({
      id,
      title: sceneLabelForShots(shotGroup, index),
      startSec,
      endSec,
      startFrame,
      endFrame,
      envId: 'ENV-01',
      eraLabel: 'Prepared package',
      narrationSummary: cue?.text ?? 'Prepared project scene',
      visualAction: 'Low-poly 3D world with illustrated 2D characters',
      audioCue: cue ? `PREP-CUE-${cue.id}` : 'PREP-NONE',
      cameraIntent: 'Deterministic prepared-project camera',
    });
    sceneShots[id] = shotGroup;
  }

  const subtitleCues: SubtitleCue[] = (sentences ?? [])
    .map((sentence) => ({
      id: sentence.id,
      startSec: sentence.startSec,
      endSec: sentence.endSec,
      text: sentence.text,
    }))
    .filter((cue) => cue.endSec > cue.startSec && cue.text.trim().length > 0);

  if (durationSource === 'estimated_script') estimatedTiming = true;
  if (captionTimingSource === 'estimated_from_script') estimatedTiming = true;

  return {
    durationSec,
    totalFrames,
    fps: FPS,
    scenes,
    subtitleCues,
    sceneShots,
    shotIds: orderedShots,
    durationSource,
    captionTimingSource,
    estimatedTiming,
    timingWarnings: Array.from(new Set(timingWarnings)),
  };
}

function preparedAudioCues(detail: PreparedProjectDetail): AudioCue[] {
  if (!detail.narration.path || detail.timeline.durationSec <= 0) return [];
  const totalFrames = detail.timeline.totalFrames;
  return [{
    id: 'NAR-PREPARED-01',
    trackType: 'NARRATION',
    label: 'Prepared narration voiceover',
    sceneIds: detail.timeline.scenes.map((scene) => scene.id),
    startSec: 0,
    endSec: detail.timeline.durationSec,
    startFrame: 0,
    endFrame: Math.max(0, totalFrames - 1),
    sourceKind: 'FILE',
    assetPath: preparedNarrationUrl(detail.projectId),
    gain: 1,
    fadeInSec: 0,
    fadeOutSec: 0,
    pan: 0,
    duckUnderNarration: 0,
    notes: 'Actual prepared voiceover; duration is the canonical timing authority.',
  }];
}

export function preparedProjectIdToUrlId(projectId: string): string {
  return `prepared_${projectId}`;
}

export function isPreparedProjectUrlId(value: string): boolean {
  return value.startsWith('prepared_');
}

export function preparedProjectIdFromUrlId(value: string): string | null {
  return isPreparedProjectUrlId(value) ? value.slice('prepared_'.length) : null;
}

export function preparedNarrationUrl(projectId: string): string {
  return `/api/prepared-projects/${encodeURIComponent(projectId)}/narration`;
}

export function preparedFileUrl(projectId: string, relativePath: string): string {
  const safe = normalizePreparedPath(relativePath);
  return `/api/prepared-projects/${encodeURIComponent(projectId)}/file/${safe
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/')}`;
}

export function buildPreparedProjectDescriptor(detail: PreparedProjectDetail): ActiveProjectDescriptor {
  const title = detail.title || detail.manifest.title || detail.projectId;
  const isLighthouse = detail.projectId === LIGHTHOUSE_PROJECT_ID;
  const subtitleCues: SubtitleCue[] = isLighthouse
    ? LIGHTHOUSE_SENTENCE_TIMINGS.map((s) => ({
        id: s.id,
        startSec: s.startSec,
        endSec: s.endSec,
        text: s.text,
      }))
    : detail.timeline.subtitleCues;

  return {
    id: preparedProjectIdToUrlId(detail.projectId) as ActiveProjectDescriptor['id'],
    isEmpty: false,
    title,
    fps: detail.timeline.fps || FPS,
    width: VIDEO_WIDTH,
    height: VIDEO_HEIGHT,
    totalFrames: isLighthouse ? LIGHTHOUSE_TOTAL_FRAMES : detail.timeline.totalFrames,
    durationSec: isLighthouse ? LIGHTHOUSE_DURATION_SEC : detail.timeline.durationSec,
    scenes: detail.timeline.scenes,
    subtitleCues,
    audioSrc: detail.narration.path ? preparedNarrationUrl(detail.projectId) : null,
    audioCues: isLighthouse ? LIGHTHOUSE_AUDIO_CUES : preparedAudioCues(detail),
    defaultFilename: preparedFilename(title),
    prepared: detail,
  };
}

export function preparedFilename(title: string): string {
  const slug = title
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 70) || 'Prepared_Project';
  return `${slug}_TALEORBIT.mp4`;
}

export function estimatePreparedFrame(
  detail: PreparedProjectDetail,
  frameInput: number,
): TimelineEvaluation {
  const timeline = detail.timeline;
  const totalFrames = Math.max(1, timeline.totalFrames);
  const frame = Math.max(0, Math.min(totalFrames - 1, Math.floor(Number(frameInput) || 0)));
  const timeSec = Math.min(timeline.durationSec, frame / (timeline.fps || FPS));
  const scenes = timeline.scenes.length > 0
    ? timeline.scenes
    : [{
        id: '01' as SceneId,
        title: 'Prepared project',
        startSec: 0,
        endSec: Math.max(timeline.durationSec, 1 / FPS),
        startFrame: 0,
        endFrame: Math.max(0, totalFrames - 1),
        envId: 'ENV-01' as const,
        eraLabel: 'Prepared package',
        narrationSummary: '',
        visualAction: '',
        audioCue: 'PREP-NONE',
        cameraIntent: '',
      }];
  let sceneIndex = scenes.length - 1;
  for (let index = 0; index < scenes.length; index++) {
    if (frame >= scenes[index].startFrame && frame <= scenes[index].endFrame) {
      sceneIndex = index;
      break;
    }
  }
  const scene = scenes[sceneIndex];
  const sceneSpan = Math.max(1, scene.endFrame - scene.startFrame);
  const sceneProgress = clamp01((frame - scene.startFrame) / sceneSpan);
  const subtitle = timeline.subtitleCues.find(
    (cue) => timeSec >= cue.startSec && timeSec < cue.endSec,
  ) ?? null;
  const normalizedTotal = clamp01(frame / Math.max(1, totalFrames - 1));
  return {
    frame,
    timeSec,
    normalizedTotal,
    scene,
    sceneIndex,
    sceneProgress,
    subtitle,
    coldFactor: 0.35 + 0.4 * (1 - Math.abs(normalizedTotal - 0.5) * 2),
  };
}

export function preparedTimelineMarkdown(detail: PreparedProjectDetail): string {
  const rows = detail.timeline.scenes.map((scene) => {
    const shots = detail.timeline.sceneShots[scene.id] ?? [];
    return `| ${scene.id} | ${scene.title} | ${scene.startSec.toFixed(2)} | ${scene.endSec.toFixed(2)} | ${scene.startFrame} | ${scene.endFrame} | ${shots.join(', ') || '—'} |`;
  });
  return [
    `# ${detail.title} — Prepared Timeline`,
    '',
    `- Project: ${detail.projectId}`,
    `- Duration: ${detail.timeline.durationSec.toFixed(3)}s`,
    `- Frames: ${detail.timeline.totalFrames} @ ${detail.timeline.fps} FPS`,
    `- Duration authority: ${detail.timeline.durationSource}`,
    `- Caption timing: ${detail.timeline.captionTimingSource}${detail.timeline.estimatedTiming ? ' (estimated)' : ''}`,
    '',
    '| Scene | Title | Start sec | End sec | Start frame | End frame | Target shots |',
    '| --- | --- | ---: | ---: | ---: | ---: | --- |',
    ...rows,
    '',
  ].join('\n');
}

export function preparedSummary(detail: PreparedProjectDetail): PreparedProjectSummary {
  const ready = detail.validation.assets.filter(
    (entry) => entry.license.allowedForProduction && entry.asset.target_shots.length > 0,
  ).length;
  const blocked = detail.validation.assets.filter(
    (entry) => !entry.license.allowedForProduction,
  ).length;
  return {
    projectId: detail.projectId,
    title: detail.title,
    readiness: detail.validation.readiness,
    assetCount: detail.manifest.assets.length,
    readyAssetCount: ready,
    blockedAssetCount: blocked,
    narrationStatus: detail.narration.status,
    durationSec: detail.timeline.durationSec,
    importedAt: detail.importedAt,
    updatedAt: detail.updatedAt,
    sourceLabel: detail.sourceLabel,
  };
}
