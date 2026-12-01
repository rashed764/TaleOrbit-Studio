import fs from 'node:fs/promises';
import { statSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import {
  PREPARED_ART_DIRECTION,
  PREPARED_SCHEMA_VERSION,
  buildPreparedReadiness,
  buildPreparedTimeline,
  parsePreparedManifest,
  parseSceneLayoutJson,
  parseSentenceTimesJson,
  parseShotTimesJson,
  parseWavInfo,
  normalizePreparedPath,
  preparedFileUrl,
  rawRedistributionIsRestricted,
  type PreparedAsset,
  type PreparedAssetStatus,
  type PreparedImportSummary,
  type PreparedNarrationInfo,
  type PreparedPackageFile,
  type PreparedProjectDetail,
  type PreparedProjectSummary,
  type PreparedRuntimeAsset,
  type PreparedSceneLayout,
  type PreparedSentenceTime,
  type PreparedShotTime,
  type PreparedTimeline,
  type PreparedValidationIssue,
  type PreparedValidationReport,
  validatePreparedManifest,
} from './preparedProject';
import { createZipArchive, readZipArchive, type ZipEntryInput } from './zipArchive';

const PACKAGE_DIR = 'package';
const METADATA_FILE = 'metadata.json';
const MAX_PACKAGE_FILES = 5000;
const MAX_PACKAGE_BYTES = 512 * 1024 * 1024;
const MAX_SINGLE_FILE_BYTES = 256 * 1024 * 1024;
const MAX_MANIFEST_BYTES = 2 * 1024 * 1024;
const MAX_TEXT_BYTES = 8 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([
  '.md',
  '.txt',
  '.json',
  '.csv',
  '.pdf',
  '.wav',
  '.mp3',
  '.ogg',
  '.flac',
  '.m4a',
  '.glb',
  '.gltf',
  '.bin',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.avif',
  '.ktx2',
  '.blend',
  '.exr',
  '.hdr',
  '.obj',
  '.fbx',
  '.mtl',
  '.tga',
  '.dds',
  '.usda',
]);

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif']);
const RESERVED_SEGMENTS = new Set(['.git', 'node_modules', '__MACOSX', '.svn', 'dist', 'build']);

interface StoredAuditEntry {
  at: string;
  action: string;
  assetId?: string;
  reason?: string;
  changes?: Record<string, { before: unknown; after: unknown }>;
}

interface StoredProjectMetadata {
  projectId: string;
  storageKey: string;
  importedAt: string;
  updatedAt: string;
  sourceLabel: string | null;
  sourceKind: 'folder' | 'zip';
  auditLog: StoredAuditEntry[];
}

interface CollectedFile {
  relativePath: string;
  size: number;
}

export interface PreparedPackageExport {
  buffer: Buffer;
  filename: string;
  includedFiles: string[];
  omitted: { path: string; reason: string }[];
  warnings: string[];
}

export class PreparedProjectStoreError extends Error {
  readonly code: string;
  readonly issues: PreparedValidationIssue[];

  constructor(code: string, message: string, issues: PreparedValidationIssue[] = []) {
    super(message);
    this.name = 'PreparedProjectStoreError';
    this.code = code;
    this.issues = issues;
  }
}

function sanitizeStorageSlug(projectId: string): string {
  const slug = projectId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'prepared-project';
  const hash = createHash('sha256').update(projectId).digest('hex').slice(0, 10);
  return `${slug}-${hash}`;
}

function isReservedRelativePath(relativePath: string): boolean {
  const segments = relativePath.split('/');
  if (segments.some((segment) => !segment || segment.startsWith('.') || segment === '..')) return true;
  if (segments.some((segment) => RESERVED_SEGMENTS.has(segment.toLowerCase()))) return true;
  const filename = segments[segments.length - 1]?.toLowerCase() ?? '';
  if (filename === 'metadata.json' || filename === '.env' || filename.startsWith('.env.')) return true;
  return false;
}

function isAllowedPackageFile(relativePath: string): boolean {
  if (isReservedRelativePath(relativePath)) return false;
  return ALLOWED_EXTENSIONS.has(path.posix.extname(relativePath).toLowerCase());
}

function fileKind(relativePath: string): PreparedPackageFile['kind'] {
  if (relativePath === 'asset_manifest.json') return 'manifest';
  if (relativePath === 'SESSION_HANDOFF.md') return 'handoff';
  if (relativePath === 'LICENSES.md') return 'license';
  if (relativePath.startsWith('narration/')) return 'narration';
  if (relativePath.startsWith('research/')) return 'research';
  if (relativePath.startsWith('source_originals/')) return 'source';
  if (relativePath.startsWith('references/')) return 'reference';
  if (relativePath.startsWith('project_notes/')) return 'notes';
  if (relativePath.startsWith('assets/')) return 'asset';
  return 'other';
}

async function pathExists(target: string): Promise<boolean> {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

async function collectDirectoryFiles(
  root: string,
  current = '',
  depth = 0,
): Promise<{ files: CollectedFile[]; skipped: string[] }> {
  if (depth > 24) throw new PreparedProjectStoreError('PACKAGE_TOO_DEEP', 'Prepared project folder is nested too deeply.');
  const files: CollectedFile[] = [];
  const skipped: string[] = [];
  const absolute = path.join(root, current);
  const entries = await fs.readdir(absolute, { withFileTypes: true });
  for (const entry of entries) {
    const relativePath = current ? `${current}/${entry.name}` : entry.name;
    const absolutePath = path.join(root, relativePath);
    if (entry.isSymbolicLink()) {
      skipped.push(`${relativePath} (symbolic links are not imported)`);
      continue;
    }
    if (entry.isDirectory()) {
      if (isReservedRelativePath(relativePath)) {
        skipped.push(`${relativePath}/ (reserved folder)`);
        continue;
      }
      const nested = await collectDirectoryFiles(root, relativePath, depth + 1);
      files.push(...nested.files);
      skipped.push(...nested.skipped);
      continue;
    }
    if (!entry.isFile()) continue;
    if (!isAllowedPackageFile(relativePath)) {
      skipped.push(`${relativePath} (unsupported or reserved file type)`);
      continue;
    }
    const stat = await fs.stat(absolutePath);
    if (stat.size > MAX_SINGLE_FILE_BYTES) {
      skipped.push(`${relativePath} (larger than ${Math.round(MAX_SINGLE_FILE_BYTES / 1024 / 1024)} MB)`);
      continue;
    }
    files.push({ relativePath, size: stat.size });
  }
  return { files, skipped };
}

function assertPackageLimits(files: readonly CollectedFile[]): void {
  if (files.length > MAX_PACKAGE_FILES) {
    throw new PreparedProjectStoreError('TOO_MANY_FILES', `Prepared package has more than ${MAX_PACKAGE_FILES} files.`);
  }
  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total > MAX_PACKAGE_BYTES) {
    throw new PreparedProjectStoreError('PACKAGE_TOO_LARGE', `Prepared package exceeds ${Math.round(MAX_PACKAGE_BYTES / 1024 / 1024)} MB.`);
  }
}

async function readTextIfExists(root: string, relativePath: string): Promise<string | null> {
  const safeRelative = relativePath.replace(/\\/g, '/');
  if (!isAllowedPackageFile(safeRelative)) return null;
  const target = path.join(root, ...safeRelative.split('/'));
  try {
    const stat = await fs.stat(target);
    if (!stat.isFile() || stat.size > MAX_TEXT_BYTES) return null;
    return await fs.readFile(target, 'utf8');
  } catch {
    return null;
  }
}

async function readJsonIfExists(root: string, relativePath: string): Promise<unknown | null> {
  const raw = await readTextIfExists(root, relativePath);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function declaredDuration(value: unknown): number | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  for (const key of ['duration_sec', 'duration_seconds', 'durationSec', 'duration', 'length_sec', 'lengthSec']) {
    const parsed = Number(record[key]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function numberField(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

async function findOptionalPreview(root: string, assetId: string): Promise<string | null> {
  const previewsRoot = path.join(root, 'assets', 'previews');
  try {
    const entries = await fs.readdir(previewsRoot, { withFileTypes: true });
    const match = entries.find((entry) => {
      if (!entry.isFile()) return false;
      const ext = path.extname(entry.name).toLowerCase();
      return IMAGE_EXTENSIONS.has(ext) && entry.name.toLowerCase().startsWith(assetId.toLowerCase());
    });
    return match ? `assets/previews/${match.name}` : null;
  } catch {
    return null;
  }
}

async function listPackageFiles(root: string): Promise<PreparedPackageFile[]> {
  const collected = await collectDirectoryFiles(root);
  return collected.files
    .slice()
    .sort((a, b) => a.relativePath.localeCompare(b.relativePath))
    .map((file) => ({
      path: file.relativePath,
      bytes: file.size,
      kind: fileKind(file.relativePath),
    }));
}

async function buildNarrationInfo(root: string): Promise<PreparedNarrationInfo> {
  const scriptTxt = await readTextIfExists(root, 'narration/script.txt');
  const scriptMd = scriptTxt ? null : await readTextIfExists(root, 'narration/script.md');
  const scriptText = (scriptTxt ?? scriptMd)?.trim() || null;
  const scriptPath = scriptTxt ? 'narration/script.txt' : scriptMd ? 'narration/script.md' : null;

  const audioCandidates = [
    { path: 'narration/voiceover.wav', format: 'wav' },
    { path: 'narration/voiceover.mp3', format: 'mp3' },
    { path: 'narration/voiceover.m4a', format: 'm4a' },
  ];
  let audioPath: string | null = null;
  let audioFormat: string | null = null;
  for (const candidate of audioCandidates) {
    if (await pathExists(path.join(root, candidate.path))) {
      audioPath = candidate.path;
      audioFormat = candidate.format;
      break;
    }
  }

  const audioInfo = await readJsonIfExists(root, 'narration/audio_info.json');
  const infoDuration = declaredDuration(audioInfo);
  const infoRecord = typeof audioInfo === 'object' && audioInfo !== null && !Array.isArray(audioInfo)
    ? audioInfo as Record<string, unknown>
    : {};

  let measuredDuration: number | null = null;
  let sampleRate = numberField(infoRecord.sample_rate ?? infoRecord.sampleRate);
  let channels = numberField(infoRecord.channels);
  let bitsPerSample = numberField(infoRecord.bits_per_sample ?? infoRecord.bitsPerSample);
  if (audioPath && audioFormat === 'wav') {
    try {
      const bytes = await fs.readFile(path.join(root, audioPath));
      const info = parseWavInfo(bytes);
      if (info) {
        measuredDuration = info.durationSec;
        sampleRate = info.sampleRate;
        channels = info.channels;
        bitsPerSample = info.bitsPerSample;
        audioFormat = info.format;
      }
    } catch {
      measuredDuration = null;
    }
  }

  const sentenceTimesRaw = await readJsonIfExists(root, 'narration/sentence_times.json');
  const sentenceTimes = parseSentenceTimesJson(sentenceTimesRaw);

  const status: PreparedNarrationInfo['status'] = audioPath
    ? 'AVAILABLE'
    : scriptText
      ? 'NOT_GENERATED'
      : 'MISSING';

  return {
    status,
    path: audioPath,
    durationSec: measuredDuration ?? infoDuration,
    durationSource: measuredDuration !== null
      ? 'measured_wav'
      : infoDuration !== null
        ? 'audio_info'
        : scriptText
          ? 'estimated_script'
          : 'unavailable',
    format: audioFormat,
    sampleRate,
    channels,
    bitsPerSample,
    scriptPath,
    scriptText,
    sentenceTimesPath: sentenceTimes ? 'narration/sentence_times.json' : null,
    sentenceTimingEstimated: !sentenceTimes,
    _sentenceTimes: sentenceTimes,
  } as PreparedNarrationInfo & { _sentenceTimes: PreparedSentenceTime[] | null };
}

async function buildRuntimeAssets(root: string, validation: PreparedValidationReport, projectId: string): Promise<PreparedRuntimeAsset[]> {
  const results: PreparedRuntimeAsset[] = [];
  for (const entry of validation.assets) {
    const asset = entry.asset;
    const fileExists = await pathExists(path.join(root, ...asset.file.split('/')));
    const thumbnailPath = asset.thumbnail && isAllowedPackageFile(asset.thumbnail)
      ? asset.thumbnail
      : await findOptionalPreview(root, asset.id);
    results.push({
      asset,
      fileUrl: fileExists ? preparedFileUrl(projectId, asset.file) : null,
      thumbnailUrl: thumbnailPath ? preparedFileUrl(projectId, thumbnailPath) : null,
      evidenceUrl: asset.evidence_file && entry.evidenceExists
        ? preparedFileUrl(projectId, asset.evidence_file)
        : null,
      license: entry.license,
      fileExists,
    });
  }
  return results;
}

function packageIssues(
  handoff: string | null,
  licenses: string | null,
  manifestExists: boolean,
  narration: PreparedNarrationInfo,
): PreparedValidationIssue[] {
  const issues: PreparedValidationIssue[] = [];
  if (!manifestExists) {
    issues.push({
      code: 'MISSING_MANIFEST',
      message: 'asset_manifest.json is missing.',
      severity: 'error',
      fatal: true,
    });
  }
  if (!handoff) {
    issues.push({
      code: 'MISSING_SESSION_HANDOFF',
      message: 'SESSION_HANDOFF.md is missing; production instructions must be reconstructed from the manifest.',
      severity: 'warning',
      fatal: false,
    });
  }
  if (!licenses) {
    issues.push({
      code: 'MISSING_LICENSES_FILE',
      message: 'LICENSES.md is missing; use the generated attribution summary and per-asset evidence links.',
      severity: 'warning',
      fatal: false,
    });
  }
  if (!narration.scriptText) {
    issues.push({
      code: 'MISSING_SCRIPT',
      message: 'No narration/script.txt or narration/script.md was found.',
      severity: 'warning',
      fatal: false,
    });
  }
  if (narration.status === 'NOT_GENERATED') {
    issues.push({
      code: 'VOICEOVER_NOT_GENERATED',
      message: 'Narration text exists but voiceover audio is not present. Timings will be estimated.',
      severity: 'warning',
      fatal: false,
    });
  }
  return issues;
}

async function buildProjectDetail(
  root: string,
  metadata: StoredProjectMetadata,
): Promise<PreparedProjectDetail> {
  const manifestRaw = await readJsonIfExists(root, 'asset_manifest.json');
  if (manifestRaw === null) {
    throw new PreparedProjectStoreError('MISSING_MANIFEST', 'asset_manifest.json is missing or is not valid JSON.');
  }
  const parsed = parsePreparedManifest(manifestRaw);
  if (!parsed.manifest || parsed.issues.some((issue) => issue.fatal)) {
    throw new PreparedProjectStoreError(
      'INVALID_MANIFEST',
      'asset_manifest.json is not a supported prepared-project manifest.',
      parsed.issues,
    );
  }
  const manifest = parsed.manifest;

  const handoff = await readTextIfExists(root, 'SESSION_HANDOFF.md');
  const licenses = await readTextIfExists(root, 'LICENSES.md');
  const narration = await buildNarrationInfo(root);
  const narrationExtras = narration as PreparedNarrationInfo & { _sentenceTimes?: PreparedSentenceTime[] | null };
  const sentenceTimes = narrationExtras._sentenceTimes ?? null;
  delete (narration as { _sentenceTimes?: unknown })._sentenceTimes;

  const shotTimes = parseShotTimesJson(await readJsonIfExists(root, 'project_notes/shot_times.json'));
  const layout = parseSceneLayoutJson(await readJsonIfExists(root, 'project_notes/scene_layout.json'));
  const knownShotIds = shotTimes?.map((shot) => shot.id) ?? undefined;

  const validationBase = validatePreparedManifest(manifestRaw, {
    fileExists: (relativePath) => {
      try {
        const safe = relativePath.replace(/\\/g, '/');
        if (isReservedRelativePath(safe)) return false;
        return requireExistsSync(path.join(root, ...safe.split('/')));
      } catch {
        return false;
      }
    },
    knownShotIds,
    monetizedUse: true,
    requireEvidenceForExternal: true,
  });

  const packageIssueList = packageIssues(handoff, licenses, true, narration);
  const timeline = buildPreparedTimeline({
    manifest,
    durationSec: narration.durationSec,
    durationSource: narration.durationSource === 'measured_wav'
      ? 'measured_audio'
      : narration.durationSource === 'audio_info'
        ? 'declared_audio_info'
        : narration.durationSec && narration.durationSec > 0
          ? 'estimated_script'
          : 'none',
    scriptText: narration.scriptText,
    sentenceTimes,
    sentenceTimingEstimated: narration.sentenceTimingEstimated,
    shotTimes,
  });
  if (knownShotIds && knownShotIds.length > 0) {
    for (const shot of timeline.shotIds) {
      if (!knownShotIds.includes(shot)) {
        packageIssueList.push({
          code: 'UNKNOWN_TARGET_SHOT',
          message: `Manifest target shot ${shot} is not in project_notes/shot_times.json.`,
          severity: 'error',
          fatal: false,
        });
      }
    }
  }
  const validation = buildPreparedReadiness(validationBase, timeline, narration, packageIssueList);
  const runtimeAssets = await buildRuntimeAssets(root, validation, metadata.projectId);
  const files = await listPackageFiles(root);

  return {
    projectId: metadata.projectId,
    title: manifest.title || metadata.projectId,
    manifest,
    timeline,
    narration,
    validation,
    runtimeAssets,
    attributionMarkdown: validation.attributionMarkdown,
    licensesMarkdown: licenses,
    handoffMarkdown: handoff,
    factMapMarkdown: await readTextIfExists(root, 'research/fact_map.md'),
    sourceListMarkdown: await readTextIfExists(root, 'research/source_list.md'),
    sceneLayout: layout,
    files,
    importedAt: metadata.importedAt,
    updatedAt: metadata.updatedAt,
    sourceLabel: metadata.sourceLabel,
  };
}

// Synchronous existence check used by the validation callback. Import is single
// threaded per project, and the predicate is only evaluated for a known root.
function requireExistsSync(target: string): boolean {
  try {
    const stat = statSync(target);
    return stat.isFile();
  } catch {
    return false;
  }
}

function summarize(
  detail: PreparedProjectDetail,
  extra: {
    created: boolean;
    updated: boolean;
    filesImported: number;
    bytesImported: number;
    skippedUnsupported: string[];
    missingFiles: string[];
  },
): PreparedImportSummary {
  const readyAssetCount = detail.validation.assets.filter((entry) =>
    entry.license.allowedForProduction && entry.fileExists !== false && entry.fileSupported).length;
  const reviewAssetCount = detail.validation.counts.REVIEW_REQUIRED
    + detail.validation.counts.REJECTED
    + detail.validation.counts.UNKNOWN;
  return {
    projectId: detail.projectId,
    title: detail.title,
    created: extra.created,
    updated: extra.updated,
    readiness: detail.validation.readiness,
    filesImported: extra.filesImported,
    bytesImported: extra.bytesImported,
    skippedUnsupported: extra.skippedUnsupported,
    missingFiles: extra.missingFiles,
    licenseIssues: detail.validation.issues
      .filter((issue) => issue.code === 'LICENSE_GATE' || issue.code === 'LICENSE_WARNING')
      .map((issue) => issue.message),
    narrationStatus: detail.narration.status,
    durationSec: detail.timeline.durationSec,
    readyAssetCount,
    reviewAssetCount,
    warnings: detail.validation.warnings,
  };
}

function publicSummary(detail: PreparedProjectDetail): PreparedProjectSummary {
  const readyAssetCount = detail.validation.assets.filter((entry) =>
    entry.license.allowedForProduction && entry.fileExists !== false && entry.fileSupported).length;
  const blockedAssetCount = detail.validation.assets.length - readyAssetCount;
  return {
    projectId: detail.projectId,
    title: detail.title,
    readiness: detail.validation.readiness,
    assetCount: detail.manifest.assets.length,
    readyAssetCount,
    blockedAssetCount,
    narrationStatus: detail.narration.status,
    durationSec: detail.timeline.durationSec,
    importedAt: detail.importedAt,
    updatedAt: detail.updatedAt,
    sourceLabel: detail.sourceLabel,
  };
}

function assertSafeProjectId(projectId: string): string {
  if (!projectId || projectId.length > 80 || !/^[A-Za-z0-9][A-Za-z0-9 _.-]*$/.test(projectId)) {
    throw new PreparedProjectStoreError('INVALID_PROJECT_ID', 'Manifest project_id is not a safe project identifier.');
  }
  return projectId;
}

async function writeMetadata(projectRoot: string, metadata: StoredProjectMetadata): Promise<void> {
  await fs.writeFile(
    path.join(projectRoot, METADATA_FILE),
    `${JSON.stringify(metadata, null, 2)}\n`,
    'utf8',
  );
}

async function readMetadata(projectRoot: string): Promise<StoredProjectMetadata | null> {
  try {
    const raw = await fs.readFile(path.join(projectRoot, METADATA_FILE), 'utf8');
    const parsed = JSON.parse(raw) as StoredProjectMetadata;
    if (!parsed || typeof parsed.projectId !== 'string' || typeof parsed.storageKey !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

export class PreparedProjectStore {
  readonly rootDir: string;
  private readonly projectsRoot: string;
  private readonly locks = new Map<string, Promise<unknown>>();

  constructor(rootDir = process.env.TALEORBIT_STUDIO_DATA_DIR || path.resolve(process.cwd(), 'studio-data')) {
    this.rootDir = path.resolve(rootDir);
    this.projectsRoot = path.join(this.rootDir, 'prepared-projects');
  }

  private async ensureRoots(): Promise<void> {
    await fs.mkdir(this.projectsRoot, { recursive: true });
  }

  private withLock<T>(key: string, operation: () => Promise<T>): Promise<T> {
    const previous = this.locks.get(key) ?? Promise.resolve();
    const next = previous.catch(() => undefined).then(operation);
    this.locks.set(key, next);
    return next.finally(() => {
      if (this.locks.get(key) === next) this.locks.delete(key);
    });
  }

  private projectRoot(storageKey: string): string {
    return path.join(this.projectsRoot, storageKey);
  }

  private packageRoot(storageKey: string): string {
    return path.join(this.projectRoot(storageKey), PACKAGE_DIR);
  }

  async listProjects(): Promise<PreparedProjectSummary[]> {
    await this.ensureRoots();
    const entries = await fs.readdir(this.projectsRoot, { withFileTypes: true });
    const summaries: PreparedProjectSummary[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      const root = this.projectRoot(entry.name);
      const metadata = await readMetadata(root);
      if (!metadata) continue;
      try {
        const detail = await buildProjectDetail(this.packageRoot(entry.name), metadata);
        summaries.push(publicSummary(detail));
      } catch {
        // A damaged project is not silently deleted. It simply is not listed as usable.
      }
    }
    return summaries.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  }

  async getProject(projectId: string): Promise<PreparedProjectDetail | null> {
    await this.ensureRoots();
    const storageKey = sanitizeStorageSlug(projectId);
    const metadata = await readMetadata(this.projectRoot(storageKey));
    if (!metadata || metadata.projectId !== projectId) return null;
    return buildProjectDetail(this.packageRoot(storageKey), metadata);
  }

  async importFolder(sourceFolder: string, sourceLabel?: string): Promise<PreparedImportSummary> {
    await this.ensureRoots();
    const resolved = path.resolve(sourceFolder);
    let stat;
    try {
      stat = await fs.stat(resolved);
    } catch {
      throw new PreparedProjectStoreError('FOLDER_NOT_FOUND', 'The selected prepared-project folder does not exist.');
    }
    if (!stat.isDirectory()) {
      throw new PreparedProjectStoreError('NOT_A_FOLDER', 'The selected import path is not a folder.');
    }

    const staging = path.join(this.projectsRoot, `.staging-${randomUUID()}`);
    await fs.mkdir(staging, { recursive: true });
    let skipped: string[] = [];
    try {
      const collected = await collectDirectoryFiles(resolved);
      assertPackageLimits(collected.files);
      skipped = collected.skipped;
      await fs.mkdir(path.join(staging, PACKAGE_DIR), { recursive: true });
      for (const file of collected.files) {
        const target = path.join(staging, PACKAGE_DIR, ...file.relativePath.split('/'));
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.copyFile(path.join(resolved, ...file.relativePath.split('/')), target);
      }
      return await this.commitImport(staging, {
        sourceKind: 'folder',
        sourceLabel: sourceLabel || path.basename(resolved),
        skipped,
      });
    } catch (error) {
      await fs.rm(staging, { recursive: true, force: true });
      throw error;
    }
  }

  async importZip(buffer: Buffer, sourceLabel?: string): Promise<PreparedImportSummary> {
    await this.ensureRoots();
    let entries;
    try {
      entries = readZipArchive(buffer, {
        maxEntries: MAX_PACKAGE_FILES,
        maxTotalUncompressedBytes: MAX_PACKAGE_BYTES,
        maxEntryUncompressedBytes: MAX_SINGLE_FILE_BYTES,
      });
    } catch (error) {
      throw new PreparedProjectStoreError(
        'INVALID_ARCHIVE',
        `The ZIP package could not be read safely: ${error instanceof Error ? error.message : 'malformed archive'}`,
      );
    }

    const staging = path.join(this.projectsRoot, `.staging-${randomUUID()}`);
    await fs.mkdir(staging, { recursive: true });
    const skipped: string[] = [];
    try {
      const packageRoot = path.join(staging, PACKAGE_DIR);
      await fs.mkdir(packageRoot, { recursive: true });
      let total = 0;
      for (const entry of entries) {
        if (entry.isDirectory) continue;
        const relativePath = entry.path.replace(/\\/g, '/');
        if (!isAllowedPackageFile(relativePath)) {
          skipped.push(`${relativePath} (unsupported or reserved file type)`);
          continue;
        }
        total += entry.data.byteLength;
        if (total > MAX_PACKAGE_BYTES) {
          throw new PreparedProjectStoreError('PACKAGE_TOO_LARGE', 'The extracted ZIP package is too large.');
        }
        const target = path.join(packageRoot, ...relativePath.split('/'));
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, entry.data);
      }
      return await this.commitImport(staging, {
        sourceKind: 'zip',
        sourceLabel: sourceLabel || 'ZIP package',
        skipped,
      });
    } catch (error) {
      await fs.rm(staging, { recursive: true, force: true });
      throw error;
    }
  }

  private async commitImport(
    staging: string,
    options: { sourceKind: 'folder' | 'zip'; sourceLabel: string; skipped: string[] },
  ): Promise<PreparedImportSummary> {
    const packageRoot = path.join(staging, PACKAGE_DIR);
    const manifestRaw = await readJsonIfExists(packageRoot, 'asset_manifest.json');
    if (manifestRaw === null) {
      throw new PreparedProjectStoreError('MISSING_MANIFEST', 'The package does not contain a valid asset_manifest.json.');
    }
    const parsed = parsePreparedManifest(manifestRaw);
    if (!parsed.manifest || parsed.issues.some((issue) => issue.fatal)) {
      throw new PreparedProjectStoreError('INVALID_MANIFEST', 'The package manifest is not valid or uses an unsupported schema version.', parsed.issues);
    }
    const projectId = assertSafeProjectId(parsed.manifest.project_id);
    const storageKey = sanitizeStorageSlug(projectId);

    return this.withLock(storageKey, async () => {
      const existingRoot = this.projectRoot(storageKey);
      const existingMetadata = await readMetadata(existingRoot);
      const now = new Date().toISOString();
      const metadata: StoredProjectMetadata = {
        projectId,
        storageKey,
        importedAt: existingMetadata?.importedAt ?? now,
        updatedAt: now,
        sourceLabel: options.sourceLabel,
        sourceKind: options.sourceKind,
        auditLog: existingMetadata?.auditLog ?? [],
      };
      await writeMetadata(staging, metadata);
      const stagedDetail = await buildProjectDetail(packageRoot, metadata);
      assertSafeProjectId(stagedDetail.projectId);

      const missingFiles = stagedDetail.validation.assets
        .filter((entry) => entry.fileExists === false)
        .map((entry) => `${entry.asset.id}: ${entry.asset.file}`);

      const backup = path.join(this.projectsRoot, `.backup-${randomUUID()}`);
      const hadExisting = await pathExists(existingRoot);
      if (hadExisting) await fs.rename(existingRoot, backup);
      try {
        await fs.rename(staging, existingRoot);
      } catch (error) {
        if (hadExisting) await fs.rename(backup, existingRoot).catch(() => undefined);
        throw error;
      }
      if (hadExisting) await fs.rm(backup, { recursive: true, force: true });

      const detail = await buildProjectDetail(this.packageRoot(storageKey), metadata);
      return summarize(detail, {
        created: !hadExisting,
        updated: hadExisting,
        filesImported: detail.files.length,
        bytesImported: detail.files.reduce((sum, file) => sum + file.bytes, 0),
        skippedUnsupported: options.skipped,
        missingFiles,
      });
    });
  }

  async updateAsset(
    projectId: string,
    assetId: string,
    patch: Record<string, unknown>,
    reason?: string,
  ): Promise<PreparedProjectDetail> {
    const storageKey = sanitizeStorageSlug(projectId);
    return this.withLock(storageKey, async () => {
      const projectRoot = this.projectRoot(storageKey);
      const metadata = await readMetadata(projectRoot);
      if (!metadata || metadata.projectId !== projectId) {
        throw new PreparedProjectStoreError('PROJECT_NOT_FOUND', 'Prepared project was not found.');
      }
      const packageRoot = this.packageRoot(storageKey);
      const manifestPath = path.join(packageRoot, 'asset_manifest.json');
      const raw = JSON.parse(await fs.readFile(manifestPath, 'utf8')) as Record<string, unknown>;
      if (!Array.isArray(raw.assets)) {
        throw new PreparedProjectStoreError('INVALID_MANIFEST', 'Manifest assets are not an array.');
      }
      const index = raw.assets.findIndex((asset) => {
        return typeof asset === 'object' && asset !== null && (asset as Record<string, unknown>).id === assetId;
      });
      if (index < 0) {
        throw new PreparedProjectStoreError('ASSET_NOT_FOUND', `Asset ${assetId} was not found in the manifest.`);
      }
      const before = raw.assets[index] as Record<string, unknown>;
      const allowed = new Set([
        'name', 'category', 'file', 'editable_source', 'format', 'origin_type', 'creator',
        'source_url', 'license', 'license_version', 'license_url', 'commercial_use',
        'modification_allowed', 'attribution_required', 'attribution_text',
        'raw_asset_redistribution', 'status', 'target_shots', 'dimensions_m', 'forward_axis',
        'up_axis', 'pivot_notes', 'modifications', 'evidence_file', 'notes', 'thumbnail',
        'tags', 'animation_clips',
      ]);
      const changes: Record<string, { before: unknown; after: unknown }> = {};
      for (const [key, value] of Object.entries(patch)) {
        if (!allowed.has(key)) continue;
        if (key === 'file' || key === 'editable_source' || key === 'evidence_file' || key === 'thumbnail') {
          if (value !== null && value !== undefined && value !== '') {
            // validatePreparedManifest records unsafe paths; reject immediately here.
            try {
              normalizePreparedPath(String(value), key);
            } catch (pathError) {
              throw new PreparedProjectStoreError(
                'UNSAFE_PATH',
                pathError instanceof Error ? pathError.message : String(pathError),
              );
            }
          }
        }
        if (key === 'status') {
          const statuses: readonly PreparedAssetStatus[] = [
            'APPROVED_DIRECT', 'APPROVED_MODIFY', 'ATTRIBUTION_REQUIRED', 'ORIGINAL_READY',
            'REVIEW_REQUIRED', 'REJECTED', 'UNKNOWN',
          ];
          if (!statuses.includes(String(value) as PreparedAssetStatus)) {
            throw new PreparedProjectStoreError('INVALID_STATUS', `Unknown asset status ${String(value)}.`);
          }
        }
        if (key === 'target_shots' && (!Array.isArray(value) || value.some((item) => typeof item !== 'string'))) {
          throw new PreparedProjectStoreError('INVALID_TARGET_SHOTS', 'target_shots must be an array of shot IDs.');
        }
        if (key === 'dimensions_m' && value !== null) {
          if (!Array.isArray(value) || value.length !== 3 || value.some((item) => !Number.isFinite(Number(item)))) {
            throw new PreparedProjectStoreError('INVALID_DIMENSIONS', 'dimensions_m must contain three numbers.');
          }
        }
        changes[key] = { before: before[key], after: value };
        before[key] = value;
      }
      const nextManifest = { ...raw, assets: raw.assets };
      await fs.writeFile(manifestPath, `${JSON.stringify(nextManifest, null, 2)}\n`, 'utf8');
      metadata.updatedAt = new Date().toISOString();
      metadata.auditLog = [
        ...metadata.auditLog,
        {
          at: metadata.updatedAt,
          action: 'asset_metadata_edit',
          assetId,
          reason: reason || 'Manifest metadata correction',
          changes,
        },
      ].slice(-100);
      await writeMetadata(projectRoot, metadata);
      return buildProjectDetail(packageRoot, metadata);
    });
  }

  async exportPackage(projectId: string): Promise<PreparedPackageExport> {
    const storageKey = sanitizeStorageSlug(projectId);
    const metadata = await readMetadata(this.projectRoot(storageKey));
    if (!metadata || metadata.projectId !== projectId) {
      throw new PreparedProjectStoreError('PROJECT_NOT_FOUND', 'Prepared project was not found.');
    }
    const packageRoot = this.packageRoot(storageKey);
    const detail = await buildProjectDetail(packageRoot, metadata);
    const restricted = detail.validation.assets.filter((entry) => rawRedistributionIsRestricted(entry.asset));
    const omitted: { path: string; reason: string }[] = [];
    const omittedPaths = new Set<string>();

    for (const entry of restricted) {
      const candidates = [entry.asset.file, entry.asset.editable_source].filter(Boolean) as string[];
      const stem = path.posix.basename(entry.asset.file, path.posix.extname(entry.asset.file));
      for (const candidate of candidates) {
        omittedPaths.add(candidate);
        omitted.push({
          path: candidate,
          reason: `Raw redistribution is not permitted by the recorded licence for ${entry.asset.id}.`,
        });
      }
      for (const file of detail.files) {
        const basename = path.posix.basename(file.path);
        if (file.path.startsWith('source_originals/') && basename.toLowerCase().includes(stem.toLowerCase())) {
          omittedPaths.add(file.path);
          omitted.push({
            path: file.path,
            reason: `Source original for restricted asset ${entry.asset.id} is not redistributable.`,
          });
        }
      }
    }

    const entries: ZipEntryInput[] = [];
    const includedFiles: string[] = [];
    for (const file of detail.files) {
      if (omittedPaths.has(file.path)) continue;
      if (!isAllowedPackageFile(file.path)) continue;
      const data = await fs.readFile(path.join(packageRoot, ...file.path.split('/')));
      entries.push({ path: file.path, data });
      includedFiles.push(file.path);
    }

    const omissionLines = [
      '# Package omissions',
      '',
      'The following files were deliberately excluded from this portable package.',
      '',
      ...(omitted.length > 0
        ? omitted.map((item) => `- \`${item.path}\` — ${item.reason}`)
        : ['No files were omitted.']),
      '',
    ];
    entries.push({ path: 'project_notes/package_omissions.md', data: omissionLines.join('\n') });
    entries.push({ path: 'ATTRIBUTION.md', data: detail.attributionMarkdown });
    entries.push({
      path: 'project_notes/package_manifest.json',
      data: `${JSON.stringify({
        project_id: detail.projectId,
        packaged_at: new Date().toISOString(),
        included_files: [...includedFiles, 'project_notes/package_omissions.md', 'ATTRIBUTION.md'],
        omitted,
        readiness: detail.validation.readiness,
      }, null, 2)}\n`,
    });

    const warnings: string[] = [];
    for (const entry of restricted) {
      if (entry.asset.target_shots.length > 0) {
        warnings.push(`Targeted asset ${entry.asset.id} cannot be redistributed; its source reference is ${entry.asset.source_url || 'not recorded'}. Production on this machine can still use the local file.`);
      }
    }

    return {
      buffer: createZipArchive(entries),
      filename: `${detail.projectId.replace(/[^A-Za-z0-9._-]+/g, '_')}_prepared_package.zip`,
      includedFiles,
      omitted,
      warnings,
    };
  }

  async resolveFile(projectId: string, relativePath: string): Promise<string | null> {
    const storageKey = sanitizeStorageSlug(projectId);
    const metadata = await readMetadata(this.projectRoot(storageKey));
    if (!metadata || metadata.projectId !== projectId) return null;
    let safe: string;
    try {
      safe = normalizePreparedPath(relativePath);
    } catch {
      return null;
    }
    if (!isAllowedPackageFile(safe)) return null;
    const root = this.packageRoot(storageKey);
    const target = path.resolve(root, ...safe.split('/'));
    if (target !== root && !target.startsWith(root + path.sep)) return null;
    try {
      const stat = await fs.stat(target);
      if (!stat.isFile()) return null;
      return target;
    } catch {
      return null;
    }
  }

  async getNarrationPath(projectId: string): Promise<string | null> {
    const detail = await this.getProject(projectId);
    if (!detail?.narration.path) return null;
    return this.resolveFile(projectId, detail.narration.path);
  }

  async getProjectSummary(projectId: string): Promise<PreparedProjectSummary | null> {
    const detail = await this.getProject(projectId);
    return detail ? publicSummary(detail) : null;
  }
}

export const preparedProjectStore = new PreparedProjectStore();
