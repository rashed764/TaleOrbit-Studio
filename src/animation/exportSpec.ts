import { FPS, SCENES, TOTAL_FRAMES, VIDEO_HEIGHT, VIDEO_WIDTH, type SceneId } from './timeline';

export type ExportScope = 'full' | 'scene';
export type ExportPresetId = 'master_1080' | 'draft_720';

export interface ExportPreset {
  id: ExportPresetId;
  label: string;
  description: string;
  width: number;
  height: number;
  crf: number;
  jpegQuality: number;
}

export const EXPORT_PRESETS: Record<ExportPresetId, ExportPreset> = {
  master_1080: {
    id: 'master_1080',
    label: '1080 × 1920 Master',
    description: 'Full 9:16 HD H.264 (CRF 18)',
    width: VIDEO_WIDTH,
    height: VIDEO_HEIGHT,
    crf: 18,
    jpegQuality: 0.93,
  },
  draft_720: {
    id: 'draft_720',
    label: '720 × 1280 Fast Draft',
    description: 'Faster render & smaller file (CRF 22)',
    width: 720,
    height: 1280,
    crf: 22,
    jpegQuality: 0.88,
  },
};

export interface ExportRange {
  startFrame: number;
  endFrame: number; // inclusive
  frameCount: number;
  startSec: number;
  durationSec: number;
}

export interface ExportConfig {
  scope: ExportScope;
  sceneId: SceneId;
  presetId: ExportPresetId;
  includeSubtitles: boolean;
  includeLabels: boolean;
  includeAudio: boolean;
  enablePostprocessing?: boolean;
  enableRapierPhysics?: boolean;
}

import type { AudioMixReport } from './audioPlan';
import type { PreflightQcSummary } from './qcChecks';
import type { RendererDiagnostics } from './qualityProfiles';

export interface ExportResultMeta {
  sessionId: string;
  downloadUrl: string;
  previewUrl: string;
  contactSheetUrl?: string;
  diagnosticsUrl?: string;
  filename: string;
  bytes: number;
  sha256?: string;
  durationSec: number;
  frameCount: number;
  width: number;
  height: number;
  fps: number;
  rendererDiagnostics?: RendererDiagnostics;
  audioMixReport?: AudioMixReport;
  preflightQc?: PreflightQcSummary;
  qcSummary?: {
    blackIntervals: number;
    freezeIntervals: number;
    meanVolumeDb: number | null;
    maxVolumeDb: number | null;
    videoCodec: string | null;
    audioCodec: string | null;
    audioSampleRate: number | null;
  };
}

export interface ExportProjectLike {
  id?: string;
  fps?: number;
  scenes?: readonly { id: SceneId; startFrame: number; endFrame: number }[];
  totalFrames?: number;
}

export function buildExportRange(
  scope: ExportScope,
  sceneId: SceneId,
  project?: ExportProjectLike,
): ExportRange {
  const scenes = project?.scenes && project.scenes.length > 0 ? project.scenes : SCENES;
  const totalFrames =
    project?.totalFrames && project.totalFrames > 0 ? project.totalFrames : TOTAL_FRAMES;
  const fps = project?.fps && project.fps > 0 ? project.fps : FPS;

  if (scope === 'scene') {
    const scene = scenes.find((s) => s.id === sceneId) ?? scenes[0];
    const startFrame = Math.max(0, scene.startFrame);
    const endFrame = Math.max(startFrame, Math.min(totalFrames - 1, scene.endFrame - 1));
    const frameCount = endFrame - startFrame + 1;
    return {
      startFrame,
      endFrame,
      frameCount,
      startSec: startFrame / fps,
      durationSec: frameCount / fps,
    };
  }
  return {
    startFrame: 0,
    endFrame: totalFrames - 1,
    frameCount: totalFrames,
    startSec: 0,
    durationSec: totalFrames / fps,
  };
}

export function buildExportFilename(config: ExportConfig, project?: ExportProjectLike): string {
  const preset = EXPORT_PRESETS[config.presetId];
  const resTag = `${preset.width}x${preset.height}`;
  if (project?.id === 'molasses_1919') {
    if (config.scope === 'scene') {
      return `taleorbit_molasses1919_scene_${config.sceneId}_${resTag}_v2.mp4`;
    }
    if (config.presetId === 'master_1080') {
      return 'The_Day_Boston_Drowned_in_Molasses_TALEORBIT_v2.mp4';
    }
    return `The_Day_Boston_Drowned_in_Molasses_TALEORBIT_${resTag}_v2.mp4`;
  }
  if (config.scope === 'scene') {
    return `taleorbit_scene_${config.sceneId}_${resTag}_v2.mp4`;
  }
  if (config.presetId === 'master_1080') {
    return 'The_Summer_That_Never_Came_TALEORBIT_v2.mp4';
  }
  return `The_Summer_That_Never_Came_TALEORBIT_v2_${resTag}.mp4`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDurationEta(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0s';
  const rounded = Math.ceil(seconds);
  if (rounded < 60) return `${rounded}s`;
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export interface PackedFrameItem {
  seqIndex: number;
  bytes: Uint8Array;
}

/**
 * Packs a batch of JPEG frame buffers into a single binary payload:
 * [uint32 count] followed by `count` records of [uint32 seqIndex, uint32 byteLen, ...bytes]
 */
export function packFrameBatch(items: PackedFrameItem[]): Uint8Array {
  let totalBytes = 4;
  for (const item of items) {
    totalBytes += 8 + item.bytes.byteLength;
  }
  const out = new Uint8Array(totalBytes);
  const view = new DataView(out.buffer);
  view.setUint32(0, items.length, true);

  let offset = 4;
  for (const item of items) {
    view.setUint32(offset, item.seqIndex, true);
    view.setUint32(offset + 4, item.bytes.byteLength, true);
    out.set(item.bytes, offset + 8);
    offset += 8 + item.bytes.byteLength;
  }
  return out;
}

export function unpackFrameBatch(buffer: Uint8Array): PackedFrameItem[] {
  if (buffer.byteLength < 4) {
    throw new Error('Corrupt frame batch header');
  }
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const count = view.getUint32(0, true);
  if (count > 240) {
    throw new Error('Batch frame count exceeds limit');
  }

  const result: PackedFrameItem[] = [];
  let offset = 4;
  for (let i = 0; i < count; i++) {
    if (offset + 8 > buffer.byteLength) {
      throw new Error('Truncated frame record header');
    }
    const seqIndex = view.getUint32(offset, true);
    const byteLen = view.getUint32(offset + 4, true);
    offset += 8;
    if (byteLen === 0 || offset + byteLen > buffer.byteLength) {
      throw new Error('Invalid frame byte length in batch');
    }
    const bytes = buffer.subarray(offset, offset + byteLen);
    result.push({ seqIndex, bytes });
    offset += byteLen;
  }
  return result;
}
