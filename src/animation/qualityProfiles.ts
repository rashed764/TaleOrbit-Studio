import * as THREE from 'three';

export type QualityProfileId = 'preview_fast' | 'final_master';
export type RendererMode = 'hardware_webgl' | 'software_gl';

export interface QualityProfileConfig {
  id: QualityProfileId;
  label: string;
  antialias: boolean;
  shadowMapEnabled: boolean;
  shadowMapSize: 512 | 1024;
  pixelRatio: number;
  toneMapping: 'ACESFilmicToneMapping';
  toneMappingExposure: number;
  maxPreviewWidth: number;
  maxPreviewHeight: number;
}

export interface RendererDiagnostics {
  profileId: QualityProfileId;
  rendererMode: RendererMode;
  glRendererString: string;
  requestedAntialias: boolean;
  actualAntialias: boolean;
  shadowMapEnabled: boolean;
  shadowMapSize: number;
  pixelRatio: number;
  toneMapping: string;
  toneMappingExposure: number;
  environmentMapActive: boolean;
  width: number;
  height: number;
  postprocessingEnabled?: boolean;
  activeEffects?: string[];
  physicsEngine?: string;
  cameraChoreography?: string;
  limitations: string[];
}

export const QUALITY_PROFILES: Record<QualityProfileId, QualityProfileConfig> = {
  preview_fast: {
    id: 'preview_fast',
    label: 'Interactive Preview',
    antialias: true,
    shadowMapEnabled: true,
    shadowMapSize: 1024,
    pixelRatio: 1,
    toneMapping: 'ACESFilmicToneMapping',
    toneMappingExposure: 1.08,
    maxPreviewWidth: 720,
    maxPreviewHeight: 1280,
  },
  final_master: {
    id: 'final_master',
    label: 'Final Export Master',
    antialias: true,
    shadowMapEnabled: true,
    shadowMapSize: 1024,
    pixelRatio: 1,
    toneMapping: 'ACESFilmicToneMapping',
    toneMappingExposure: 1.08,
    maxPreviewWidth: 1080,
    maxPreviewHeight: 1920,
  },
};

export function classifyGlRendererString(gpuString: string): RendererMode {
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuString)
    ? 'software_gl'
    : 'hardware_webgl';
}

export function probeGlRendererInfo(gl: WebGLRenderingContext | WebGL2RenderingContext | null): {
  mode: RendererMode;
  glRendererString: string;
} {
  if (!gl) {
    return { mode: 'software_gl', glRendererString: 'WebGL2 unavailable' };
  }
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || 'Unknown WebGL Renderer');
    return {
      mode: classifyGlRendererString(gpu),
      glRendererString: gpu,
    };
  } catch {
    return { mode: 'software_gl', glRendererString: 'Probe failed' };
  }
}

export function resolvePreviewRenderDimensions(
  mode: RendererMode,
): { width: number; height: number; antialias: boolean; shadowMapEnabled: boolean } {
  if (mode === 'software_gl') {
    return {
      width: 540,
      height: 960,
      antialias: false,
      shadowMapEnabled: false,
    };
  }
  return {
    width: QUALITY_PROFILES.preview_fast.maxPreviewWidth,
    height: QUALITY_PROFILES.preview_fast.maxPreviewHeight,
    antialias: true,
    shadowMapEnabled: true,
  };
}

export function buildFinalExportDiagnostics(params: {
  renderer: THREE.WebGLRenderer;
  width: number;
  height: number;
  environmentMapActive: boolean;
  postprocessingEnabled?: boolean;
  activeEffects?: string[];
  physicsEngine?: string;
}): RendererDiagnostics {
  const gl = params.renderer.getContext() as WebGL2RenderingContext | null;
  const info = probeGlRendererInfo(gl);
  const attrs = gl?.getContextAttributes?.();
  const actualAntialias = Boolean(attrs?.antialias);
  const shadowMapEnabled = Boolean(params.renderer.shadowMap.enabled);

  const limitations: string[] = [];
  if (info.mode === 'software_gl') {
    limitations.push(
      `Rendered via software WebGL (${info.glRendererString}); hardware GPU acceleration unavailable.`,
    );
  }
  if (!actualAntialias && !params.postprocessingEnabled) {
    limitations.push('WebGL hardware MSAA antialiasing was disabled by the browser context.');
  }
  if (!shadowMapEnabled) {
    limitations.push('Shadow maps were disabled on the active renderer.');
  }

  return {
    profileId: 'final_master',
    rendererMode: info.mode,
    glRendererString: info.glRendererString,
    requestedAntialias: QUALITY_PROFILES.final_master.antialias,
    actualAntialias,
    shadowMapEnabled,
    shadowMapSize: QUALITY_PROFILES.final_master.shadowMapSize,
    pixelRatio: params.renderer.getPixelRatio(),
    toneMapping: 'ACESFilmicToneMapping',
    toneMappingExposure: params.renderer.toneMappingExposure,
    environmentMapActive: params.environmentMapActive,
    width: params.width,
    height: params.height,
    postprocessingEnabled: Boolean(params.postprocessingEnabled),
    activeEffects: params.activeEffects ?? [],
    physicsEngine: params.physicsEngine ?? 'analytical_ballistic_fallback',
    cameraChoreography: 'deterministic_spline_keyframe',
    limitations,
  };
}
