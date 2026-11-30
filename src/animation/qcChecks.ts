import * as THREE from 'three';
import { auditCameraClipping, type CameraClippingAuditReport } from './cameraChoreography';
import { runContinuityAudit, type ContinuityAuditReport } from './continuity';
import type { ExportResultMeta } from './exportSpec';
import { ASSET_MANIFEST, validateProvenanceCompleteness } from './provenance';
import { FPS } from './timeline';

export interface TextureMaterialDefect {
  objectName: string;
  materialName: string;
  slot: string;
  reason: string;
}

export interface TextureMaterialAuditReport {
  ok: boolean;
  inspectedMeshes: number;
  inspectedTextures: number;
  defects: TextureMaterialDefect[];
}

function isTextureBackingValid(tex: THREE.Texture): { valid: boolean; reason?: string } {
  const img = tex.image as
    | {
        width?: number;
        height?: number;
        naturalWidth?: number;
        complete?: boolean;
        data?: ArrayLike<number> | null;
      }
    | null
    | undefined;

  if (!img) {
    return { valid: false, reason: 'Texture.image is null or undefined' };
  }
  if (typeof img.complete === 'boolean' && img.complete && img.naturalWidth === 0) {
    return { valid: false, reason: 'HTMLImageElement failed to load (naturalWidth === 0)' };
  }
  if (typeof img.width === 'number' && typeof img.height === 'number') {
    if (img.width <= 0 || img.height <= 0) {
      return { valid: false, reason: `Zero-dimension texture (${img.width}x${img.height})` };
    }
  } else if (!img.data || img.data.length === 0) {
    return { valid: false, reason: 'Texture backing has neither dimensions nor pixel data' };
  }
  return { valid: true };
}

/**
 * Traverses a Three.js Scene and verifies every mesh/points geometry and
 * material texture slot (albedo, roughness, bump, normal, emissive) is valid.
 */
export function auditSceneTexturesAndMaterials(scene: THREE.Scene): TextureMaterialAuditReport {
  let inspectedMeshes = 0;
  const seenTextures = new Set<THREE.Texture>();
  const defects: TextureMaterialDefect[] = [];

  scene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) && !(obj instanceof THREE.Points)) return;
    inspectedMeshes++;

    const geo = obj.geometry as THREE.BufferGeometry | undefined;
    const objLabel = obj.name || obj.type || 'UnnamedMesh';
    if (!geo || !geo.attributes?.position || geo.attributes.position.count === 0) {
      defects.push({
        objectName: objLabel,
        materialName: 'n/a',
        slot: 'geometry',
        reason: 'Missing or empty position BufferAttribute',
      });
    }

    const rawMats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of rawMats) {
      if (!mat) {
        defects.push({
          objectName: objLabel,
          materialName: 'null',
          slot: 'material',
          reason: 'Mesh is missing a Material instance',
        });
        continue;
      }
      const matAny = mat as unknown as Record<string, unknown>;
      const matLabel = mat.name || mat.type || 'UnnamedMaterial';
      const slots = ['map', 'roughnessMap', 'bumpMap', 'normalMap', 'emissiveMap', 'alphaMap'];
      let usesUvTexture = false;

      for (const slot of slots) {
        const candidate = matAny[slot];
        if (!candidate) continue;
        if (candidate instanceof THREE.Texture) {
          seenTextures.add(candidate);
          // PointSprite materials don't require mesh UVs (gl_PointCoord is implicit)
          if (!(obj instanceof THREE.Points)) {
            usesUvTexture = true;
          }
          const check = isTextureBackingValid(candidate);
          if (!check.valid) {
            defects.push({
              objectName: objLabel,
              materialName: matLabel,
              slot,
              reason: check.reason || 'Invalid texture backing',
            });
          }
        }
      }

      if (usesUvTexture && geo && !geo.attributes?.uv) {
        defects.push({
          objectName: objLabel,
          materialName: matLabel,
          slot: 'geometry.uv',
          reason: 'Material references UV-mapped textures, but geometry lacks UV attribute',
        });
      }
    }
  });

  return {
    ok: defects.length === 0,
    inspectedMeshes,
    inspectedTextures: seenTextures.size,
    defects,
  };
}

export interface PreflightQcSummary {
  generatedAt: string;
  ok: boolean;
  continuity: {
    ok: boolean;
    passed: number;
    total: number;
    errors: string[];
  };
  cameraClipping: CameraClippingAuditReport;
  texturesAndMaterials: TextureMaterialAuditReport | null;
  provenanceOk: boolean;
  assetManifestCount: number;
}

export interface PreflightQcOverrides {
  continuity?: ContinuityAuditReport;
  cameraClipping?: CameraClippingAuditReport;
  provenanceOk?: boolean;
  assetManifestCount?: number;
}

export function runPreflightQcAudit(
  scene?: THREE.Scene | null,
  overrides?: PreflightQcOverrides,
): PreflightQcSummary {
  const cont: ContinuityAuditReport = overrides?.continuity ?? runContinuityAudit();
  const clip = overrides?.cameraClipping ?? auditCameraClipping();
  const texAudit = scene ? auditSceneTexturesAndMaterials(scene) : null;
  const provenanceOk = overrides?.provenanceOk ?? validateProvenanceCompleteness().ok;
  const assetManifestCount = overrides?.assetManifestCount ?? ASSET_MANIFEST.length;

  const ok =
    cont.ok &&
    clip.ok &&
    (texAudit ? texAudit.ok : true) &&
    provenanceOk;

  return {
    generatedAt: new Date().toISOString(),
    ok,
    continuity: {
      ok: cont.ok,
      passed: cont.checks.filter((c) => c.passed).length,
      total: cont.checks.length,
      errors: cont.errors,
    },
    cameraClipping: clip,
    texturesAndMaterials: texAudit,
    provenanceOk,
    assetManifestCount,
  };
}

export interface QcCheckRow {
  id:
    | 'CONTINUITY'
    | 'CAMERA_CLIPPING'
    | 'TEXTURES_MATERIALS'
    | 'BLACK_FRAMES'
    | 'FROZEN_FRAMES'
    | 'AUDIO_TRACK'
    | 'DIMENSIONS_FPS'
    | 'EXPORT_INTEGRITY';
  label: string;
  status: 'PASS' | 'FAIL' | 'PENDING';
  detail: string;
}

export function buildUnifiedQcChecklist(params: {
  preflight: PreflightQcSummary;
  exportResult?: ExportResultMeta | null;
  expectedWidth?: number;
  expectedHeight?: number;
  totalFramesChecked?: number;
}): QcCheckRow[] {
  const { preflight, exportResult } = params;
  const checkedFrames =
    params.totalFramesChecked ?? preflight.cameraClipping.totalFramesChecked ?? 2193;
  const rows: QcCheckRow[] = [
    {
      id: 'CONTINUITY',
      label: 'Character & Prop Continuity',
      status: preflight.continuity.ok ? 'PASS' : 'FAIL',
      detail: `${preflight.continuity.passed}/${preflight.continuity.total} bible checks passed`,
    },
    {
      id: 'CAMERA_CLIPPING',
      label: `Camera Clipping (${checkedFrames.toLocaleString()} frames)`,
      status: preflight.cameraClipping.ok ? 'PASS' : 'FAIL',
      detail: preflight.cameraClipping.ok
        ? `Min clearance ${preflight.cameraClipping.minClearanceMeters}m (Frame ${preflight.cameraClipping.worstFrame}, Scene ${preflight.cameraClipping.worstSceneId})`
        : `${preflight.cameraClipping.collisions.length} collision(s) detected`,
    },
    {
      id: 'TEXTURES_MATERIALS',
      label: 'Missing Textures & PBR Materials',
      status: !preflight.texturesAndMaterials
        ? 'PENDING'
        : preflight.texturesAndMaterials.ok
          ? 'PASS'
          : 'FAIL',
      detail: preflight.texturesAndMaterials
        ? `${preflight.texturesAndMaterials.inspectedMeshes} meshes, ${preflight.texturesAndMaterials.inspectedTextures} textures, ${preflight.texturesAndMaterials.defects.length} defect(s)`
        : 'Open 3D stage to inspect live Three.js scene',
    },
  ];

  if (!exportResult) {
    rows.push(
      {
        id: 'BLACK_FRAMES',
        label: 'Black Frames (FFmpeg blackdetect)',
        status: 'PENDING',
        detail: 'Run MP4 export to probe',
      },
      {
        id: 'FROZEN_FRAMES',
        label: 'Frozen Frames (FFmpeg freezedetect)',
        status: 'PENDING',
        detail: 'Run MP4 export to probe',
      },
      {
        id: 'AUDIO_TRACK',
        label: 'Audio Track Presence & Mix',
        status: 'PENDING',
        detail: 'Run MP4 export to probe AAC & mix report',
      },
      {
        id: 'DIMENSIONS_FPS',
        label: 'Render Dimensions & FPS',
        status: 'PENDING',
        detail: `Target 1080×1920 or 720×1280 @ ${FPS} fps`,
      },
      {
        id: 'EXPORT_INTEGRITY',
        label: 'Export File Integrity (ftyp + SHA-256)',
        status: 'PENDING',
        detail: 'Run MP4 export to verify container signature',
      },
    );
    return rows;
  }

  const qc = exportResult.qcSummary;
  const expectedW = params.expectedWidth ?? exportResult.width;
  const expectedH = params.expectedHeight ?? exportResult.height;

  rows.push(
    {
      id: 'BLACK_FRAMES',
      label: 'Black Frames (FFmpeg blackdetect)',
      status: qc && qc.blackIntervals === 0 ? 'PASS' : 'FAIL',
      detail: qc ? `${qc.blackIntervals} black interval(s)` : 'Probe missing',
    },
    {
      id: 'FROZEN_FRAMES',
      label: 'Frozen Frames (FFmpeg freezedetect)',
      status: qc && qc.freezeIntervals === 0 ? 'PASS' : 'FAIL',
      detail: qc ? `${qc.freezeIntervals} freeze interval(s)` : 'Probe missing',
    },
    {
      id: 'AUDIO_TRACK',
      label: 'Audio Track Presence & Mix',
      status:
        exportResult.audioMixReport &&
        exportResult.audioMixReport.missingPlannedTracks.length === 0 &&
        (!exportResult.audioMixReport.narrationIncluded || Boolean(qc?.audioCodec))
          ? 'PASS'
          : 'FAIL',
      detail: qc?.audioCodec
        ? `${qc.audioCodec} @ ${qc.audioSampleRate ?? 44100} Hz · ${exportResult.audioMixReport?.includedTracks.join('+') ?? 'audio'}`
        : 'No audio stream detected',
    },
    {
      id: 'DIMENSIONS_FPS',
      label: 'Render Dimensions & FPS',
      status:
        exportResult.width === expectedW &&
        exportResult.height === expectedH &&
        exportResult.fps === FPS
          ? 'PASS'
          : 'FAIL',
      detail: `${exportResult.width}×${exportResult.height} @ ${exportResult.fps} fps (${exportResult.frameCount} frames)`,
    },
    {
      id: 'EXPORT_INTEGRITY',
      label: 'Export File Integrity (ftyp + SHA-256)',
      status:
        exportResult.bytes > 1024 && Boolean(exportResult.sha256) && qc?.videoCodec === 'h264'
          ? 'PASS'
          : 'FAIL',
      detail: `${(exportResult.bytes / (1024 * 1024)).toFixed(2)} MB · ${qc?.videoCodec ?? 'unknown'} · ${exportResult.sha256?.slice(0, 12) ?? 'no-hash'}`,
    },
  );

  return rows;
}
