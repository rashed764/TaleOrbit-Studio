import {
  BlendFunction,
  BrightnessContrastEffect,
  DepthOfFieldEffect,
  EffectComposer,
  EffectPass,
  HueSaturationEffect,
  NormalPass,
  RenderPass,
  SelectiveBloomEffect,
  SMAAPreset,
  SMAAEffect,
  SSAOEffect,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing';
import * as THREE from 'three';
import { probeGlRendererInfo } from './qualityProfiles';
import type { SceneId, TimelineEvaluation } from './timeline';

export interface PostprocessingOverrides {
  enabled: boolean;
  bloom: boolean;
  dof: boolean;
  ao: boolean;
  vignette: boolean;
  colorGrading: boolean;
  smaa: boolean;
}

export const DEFAULT_POSTPROCESSING_OVERRIDES: PostprocessingOverrides = {
  enabled: true,
  bloom: true,
  dof: true,
  ao: true,
  vignette: true,
  colorGrading: true,
  smaa: true,
};

export interface ShotPostConfig {
  sceneId: SceneId;
  justification: string;
  bloomEnabled: boolean;
  bloomIntensity: number;
  bloomThreshold: number;
  dofEnabled: boolean;
  dofBokehScale: number;
  aoEnabled: boolean;
  aoIntensity: number;
  vignetteDarkness: number;
  brightness: number;
  contrast: number;
  saturation: number;
  smaaEnabled: boolean;
}

export const SHOT_POST_PRESETS: Record<SceneId, ShotPostConfig> = {
  '01': {
    sceneId: '01',
    justification: 'Grounds farmhouse/fence geometry with subtle AO + warm-to-cool June grade.',
    bloomEnabled: false,
    bloomIntensity: 0,
    bloomThreshold: 0.9,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: true,
    aoIntensity: 0.72,
    vignetteDarkness: 0.34,
    brightness: 0.01,
    contrast: 0.05,
    saturation: 0.04,
    smaaEnabled: true,
  },
  '02': {
    sceneId: '02',
    justification: 'Crisp regional relief AO & cool slate contrast without blurring coastal borders.',
    bloomEnabled: false,
    bloomIntensity: 0,
    bloomThreshold: 0.9,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: true,
    aoIntensity: 0.75,
    vignetteDarkness: 0.32,
    brightness: 0,
    contrast: 0.06,
    saturation: -0.05,
    smaaEnabled: true,
  },
  '03': {
    sceneId: '03',
    justification: 'Cold overcast desaturated grade + AO contact grounding on crate, basket, and crop rows.',
    bloomEnabled: false,
    bloomIntensity: 0,
    bloomThreshold: 0.9,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: true,
    aoIntensity: 0.85,
    vignetteDarkness: 0.38,
    brightness: -0.015,
    contrast: 0.07,
    saturation: -0.1,
    smaaEnabled: true,
  },
  '04': {
    sceneId: '04',
    justification: 'Selective bloom highlights geodesic pins & transit arc over deep space.',
    bloomEnabled: true,
    bloomIntensity: 0.55,
    bloomThreshold: 0.78,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: false,
    aoIntensity: 0,
    vignetteDarkness: 0.34,
    brightness: 0,
    contrast: 0.06,
    saturation: 0.06,
    smaaEnabled: true,
  },
  '05': {
    sceneId: '05',
    justification:
      'Selective bloom isolates Tambora caldera magma & SO2 glow without blowing out ash plume.',
    bloomEnabled: true,
    bloomIntensity: 1.05,
    bloomThreshold: 0.68,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: false,
    aoIntensity: 0,
    vignetteDarkness: 0.42,
    brightness: 0.01,
    contrast: 0.11,
    saturation: 0.08,
    smaaEnabled: true,
  },
  '06': {
    sceneId: '06',
    justification:
      'Selective bloom accentuates rising sulfur-core emitters cleanly against indigo stratosphere.',
    bloomEnabled: true,
    bloomIntensity: 0.65,
    bloomThreshold: 0.76,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: false,
    aoIntensity: 0,
    vignetteDarkness: 0.3,
    brightness: 0,
    contrast: 0.08,
    saturation: 0.08,
    smaaEnabled: true,
  },
  '07': {
    sceneId: '07',
    justification:
      'Macro sulfate aerosol insert pairs shallow Depth of Field with selective crystalline bloom.',
    bloomEnabled: true,
    bloomIntensity: 0.8,
    bloomThreshold: 0.7,
    dofEnabled: true,
    dofBokehScale: 2.4,
    aoEnabled: false,
    aoIntensity: 0,
    vignetteDarkness: 0.32,
    brightness: 0.01,
    contrast: 0.08,
    saturation: 0.1,
    smaaEnabled: true,
  },
  '08': {
    sceneId: '08',
    justification: 'Crisp schematic legibility + gentle bloom on incoming/reflected sunlight vectors.',
    bloomEnabled: true,
    bloomIntensity: 0.5,
    bloomThreshold: 0.8,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: false,
    aoIntensity: 0,
    vignetteDarkness: 0.28,
    brightness: 0,
    contrast: 0.05,
    saturation: 0.05,
    smaaEnabled: true,
  },
  '09': {
    sceneId: '09',
    justification:
      'Return to ENV-01: cool desaturated frost grade + AO grounding around basket & stunted crops.',
    bloomEnabled: false,
    bloomIntensity: 0,
    bloomThreshold: 0.9,
    dofEnabled: true,
    dofBokehScale: 1.4,
    aoEnabled: true,
    aoIntensity: 0.85,
    vignetteDarkness: 0.42,
    brightness: -0.02,
    contrast: 0.08,
    saturation: -0.14,
    smaaEnabled: true,
  },
  '10': {
    sceneId: '10',
    justification: 'Aerial valley pullback uses crisp deep focus + restrained frosted atmosphere grade.',
    bloomEnabled: false,
    bloomIntensity: 0,
    bloomThreshold: 0.9,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: true,
    aoIntensity: 0.65,
    vignetteDarkness: 0.38,
    brightness: -0.01,
    contrast: 0.06,
    saturation: -0.1,
    smaaEnabled: true,
  },
  '11': {
    sceneId: '11',
    justification: 'Balanced twilight orbital close with gentle arc bloom and deep global sharpness.',
    bloomEnabled: true,
    bloomIntensity: 0.5,
    bloomThreshold: 0.78,
    dofEnabled: false,
    dofBokehScale: 0,
    aoEnabled: false,
    aoIntensity: 0,
    vignetteDarkness: 0.34,
    brightness: 0.005,
    contrast: 0.06,
    saturation: 0.04,
    smaaEnabled: true,
  },
};

export function getShotPostConfig(
  ev: { scene: { id: SceneId; envId: string }; coldFactor?: number },
  overrides: PostprocessingOverrides = DEFAULT_POSTPROCESSING_OVERRIDES,
  postPresets: Record<SceneId, ShotPostConfig> = SHOT_POST_PRESETS,
): ShotPostConfig {
  const base = postPresets[ev.scene.id];
  const coldShift = ev.scene.envId === 'ENV-01' ? (ev.coldFactor ?? 0) : 0;

  return {
    ...base,
    bloomEnabled: overrides.enabled && overrides.bloom && base.bloomEnabled,
    dofEnabled: overrides.enabled && overrides.dof && base.dofEnabled,
    aoEnabled: overrides.enabled && overrides.ao && base.aoEnabled,
    vignetteDarkness:
      overrides.enabled && overrides.vignette ? base.vignetteDarkness : 0,
    brightness:
      overrides.enabled && overrides.colorGrading
        ? base.brightness - coldShift * 0.015
        : 0,
    contrast:
      overrides.enabled && overrides.colorGrading
        ? base.contrast + coldShift * 0.03
        : 0,
    saturation:
      overrides.enabled && overrides.colorGrading
        ? base.saturation - coldShift * 0.14
        : 0,
    smaaEnabled: overrides.enabled && overrides.smaa && base.smaaEnabled,
  };
}

export type PostPipelineEvalInput = { scene: { id: SceneId; envId: string }; coldFactor?: number };

export interface TaleorbitPostPipeline {
  composer: EffectComposer;
  activeEffectsLabel: (ev: PostPipelineEvalInput, overrides?: PostprocessingOverrides) => string[];
  setBloomTargets: (objects: THREE.Object3D[]) => void;
  setDofTarget: (target: THREE.Vector3 | null, focusRange?: number, bokehScale?: number) => void;
  renderFrame: (
    ev: PostPipelineEvalInput,
    overrides?: PostprocessingOverrides,
    dofTarget?: THREE.Vector3 | null,
    focusRange?: number,
    bokehScale?: number,
  ) => void;
  setSize: (width: number, height: number) => void;
  dispose: () => void;
}

export function createTaleorbitPostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  options?: {
    bloomObjects?: THREE.Object3D[];
    toneMappingExposure?: number;
    postPresets?: Record<SceneId, ShotPostConfig>;
  },
): TaleorbitPostPipeline {
  const resolvedPresets = options?.postPresets ?? SHOT_POST_PRESETS;
  const isSoftwareGl =
    probeGlRendererInfo(renderer.getContext() as WebGL2RenderingContext | null).mode === 'software_gl';
  const composer = new EffectComposer(renderer, {
    frameBufferType: isSoftwareGl ? THREE.UnsignedByteType : THREE.HalfFloatType,
    multisampling: 0,
  });

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const normalPass = new NormalPass(scene, camera);
  normalPass.enabled = false;
  composer.addPass(normalPass);

  const ssaoEffect = new SSAOEffect(camera, normalPass.texture, {
    blendFunction: BlendFunction.MULTIPLY,
    samples: 9,
    rings: 7,
    luminanceInfluence: 0.72,
    radius: 0.085,
    bias: 0.035,
    intensity: 0.8,
    fade: 0.02,
    worldDistanceThreshold: 22,
    worldDistanceFalloff: 6,
    resolutionScale: 0.5,
  });

  const bloomEffect = new SelectiveBloomEffect(scene, camera, {
    luminanceThreshold: 0.72,
    luminanceSmoothing: 0.22,
    intensity: 0.95,
    mipmapBlur: true,
    resolutionScale: isSoftwareGl ? 0.25 : 0.5,
  });
  bloomEffect.ignoreBackground = true;
  if (options?.bloomObjects) {
    bloomEffect.selection.set(options.bloomObjects);
  }

  const dofEffect = new DepthOfFieldEffect(camera, {
    focusDistance: 7.4,
    focusRange: 3.0,
    bokehScale: 0,
    resolutionScale: 0.5,
  });

  const brightnessContrast = new BrightnessContrastEffect({
    brightness: 0,
    contrast: 0.05,
  });

  const hueSaturation = new HueSaturationEffect({
    hue: 0,
    saturation: 0,
  });

  const vignetteEffect = new VignetteEffect({
    offset: 0.36,
    darkness: 0.34,
  });

  const toneMappingEffect = new ToneMappingEffect({
    mode: ToneMappingMode.ACES_FILMIC,
  });

  const smaaEffect = new SMAAEffect({
    preset: SMAAPreset.MEDIUM,
  });

  const effectPass = new EffectPass(
    camera,
    ssaoEffect,
    bloomEffect,
    dofEffect,
    brightnessContrast,
    hueSaturation,
    vignetteEffect,
    toneMappingEffect,
    smaaEffect,
  );
  composer.addPass(effectPass);

  const exposure = options?.toneMappingExposure ?? renderer.toneMappingExposure ?? 1.08;

  return {
    composer,
    setBloomTargets(objects: THREE.Object3D[]) {
      bloomEffect.selection.set(objects);
    },
    setDofTarget(target: THREE.Vector3 | null, focusRange = 3.0, bokehScale = 2.0) {
      dofEffect.target = target ? target.clone() : null;
      const coc = dofEffect.cocMaterial as unknown as {
        focusRange?: number;
      };
      if (typeof coc.focusRange === 'number') {
        coc.focusRange = focusRange;
      }
      dofEffect.bokehScale = bokehScale;
    },
    activeEffectsLabel(ev: PostPipelineEvalInput, overrides = DEFAULT_POSTPROCESSING_OVERRIDES) {
      if (!overrides.enabled) return ['RAW_FORWARD_ONLY'];
      const cfg = getShotPostConfig(ev, overrides, resolvedPresets);
      const list: string[] = ['ACES_FILMIC'];
      if (cfg.aoEnabled) list.push('SSAO');
      if (cfg.bloomEnabled) list.push('SELECTIVE_BLOOM');
      if (cfg.dofEnabled) list.push('DEPTH_OF_FIELD');
      if (cfg.vignetteDarkness > 0) list.push('VIGNETTE');
      if (overrides.colorGrading) list.push('COLOR_GRADE');
      if (cfg.smaaEnabled) list.push('SMAA');
      return list;
    },
    renderFrame(
      ev: PostPipelineEvalInput,
      overrides = DEFAULT_POSTPROCESSING_OVERRIDES,
      dofTarget = null,
      focusRange = 3.0,
      bokehScaleOverride?: number,
    ) {
      if (!overrides.enabled) {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = exposure;
        renderer.render(scene, camera);
        return;
      }

      const cfg = getShotPostConfig(ev, overrides, resolvedPresets);

      // Avoid double tone mapping while EffectComposer runs ToneMappingEffect
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.toneMappingExposure = exposure;

      normalPass.enabled = cfg.aoEnabled;
      ssaoEffect.blendMode.opacity.value = cfg.aoEnabled ? 1 : 0;
      ssaoEffect.intensity = cfg.aoEnabled ? cfg.aoIntensity : 0;

      bloomEffect.blendMode.opacity.value = cfg.bloomEnabled ? 1 : 0;
      bloomEffect.intensity = cfg.bloomIntensity;
      bloomEffect.luminanceMaterial.threshold = cfg.bloomThreshold;

      dofEffect.blendMode.opacity.value = cfg.dofEnabled ? 1 : 0;
      dofEffect.bokehScale = cfg.dofEnabled
        ? (bokehScaleOverride ?? cfg.dofBokehScale)
        : 0;
      dofEffect.target = cfg.dofEnabled && dofTarget ? dofTarget : null;
      const coc = dofEffect.cocMaterial as unknown as { focusRange?: number };
      if (cfg.dofEnabled && typeof coc.focusRange === 'number') {
        coc.focusRange = focusRange;
      }

      brightnessContrast.brightness = cfg.brightness;
      brightnessContrast.contrast = cfg.contrast;
      hueSaturation.saturation = cfg.saturation;

      vignetteEffect.blendMode.opacity.value = cfg.vignetteDarkness > 0 ? 1 : 0;
      vignetteEffect.darkness = cfg.vignetteDarkness;

      smaaEffect.blendMode.opacity.value = cfg.smaaEnabled ? 1 : 0;

      composer.render(1 / 30);
    },
    setSize(width: number, height: number) {
      composer.setSize(width, height, false);
    },
    dispose() {
      composer.dispose();
    },
  };
}
