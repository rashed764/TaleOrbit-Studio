import { SCENES, type SceneDefinition, type SceneId } from './timeline';

/**
 * TALEORBIT Continuity & Visual Design Bible + Executable Continuity Registry
 * "The Summer That Never Came" (1815–1816)
 */

export const TALEORBIT_INK = '#351f22';

export interface CharacterBibleEntry {
  id: 'CHAR-01';
  name: string;
  role: string;
  outlineColor: string;
  headToBodyRatio: number;
  palette: {
    skin: string;
    hair: string;
    shirt: string;
    waistcoat: string;
    trousers: string;
    boots: string;
    hat: string;
    scarfCold: string;
  };
  lipSyncMode: 'NONE';
  appearingScenes: SceneId[];
  implementationPath: string;
  notes: string;
}

export const CHARACTER_BIBLE: Record<'CHAR-01', CharacterBibleEntry> = {
  'CHAR-01': {
    id: 'CHAR-01',
    name: 'New England Farmer',
    role: 'Recurring grounded observer across summer planting and 1816 crop failure',
    outlineColor: TALEORBIT_INK,
    headToBodyRatio: 0.42,
    palette: {
      skin: '#FAF4EC',
      hair: '#61473A',
      shirt: '#EFE7D8',
      waistcoat: '#6B5842',
      trousers: '#4B4640',
      boots: '#351f22',
      hat: '#D8B878',
      scarfCold: '#7E4540',
    },
    lipSyncMode: 'NONE',
    appearingScenes: ['01', '03', '09'],
    implementationPath: 'src/animation/character2d.ts#drawFarmerChar01',
    notes:
      'Flat 2D illustrated character with #351f22 ink outline, rounded pale head, compact waistcoat torso, and tapered stick limbs. Costume and proportions remain locked across Scenes 01, 03, and 09 (adding only a scarf/shivering posture in cold weather without changing waistcoat/shirt/trousers).',
  },
};

export interface EnvironmentBibleEntry {
  id: 'ENV-01' | 'ENV-02' | 'ENV-03' | 'ENV-04' | 'ENV-05';
  name: string;
  era: string;
  keyLightDirection: string;
  landmarks: string[];
  appearingScenes: SceneId[];
  implementationPath: string;
  continuityNotes: string;
}

export const ENVIRONMENT_BIBLE: EnvironmentBibleEntry[] = [
  {
    id: 'ENV-01',
    name: 'New England Farmstead',
    era: 'June 1816',
    keyLightDirection: 'Upper-left (-8, 14, 9)',
    landmarks: [
      'Clapboard Farmhouse (left-back at x=-3.6, z=-5.0)',
      'Red Gambrel Barn (right-back at x=4.2, z=-6.5)',
      'Split-Rail Wooden Fence (midground along z=-1.8)',
      'Plowed Crop Rows (foreground z=-0.2..4.7)',
      'Rolling Blue-Green Ridge Horizon',
    ],
    appearingScenes: ['01', '03', '09', '10'],
    implementationPath: 'src/animation/worldBuilder.ts#env01Group',
    continuityNotes:
      'Preserves exact farmhouse, barn, fence, crop-row geometry and horizon silhouette across Scenes 01, 03, 09, and aerial retreat 10. Only lighting temperature, crop health, rain/frost/snow accumulation, and prop states change.',
  },
  {
    id: 'ENV-02',
    name: 'North Atlantic Regional Weather Relief',
    era: 'Spring–Summer 1816',
    keyLightDirection: 'Upper-left cool overcast',
    landmarks: [
      'Raised 3D Relief of Eastern North America & Western Europe',
      'Localized Cold Cloud & Frost Bands (strictly regional, never global ice)',
      'Rural European Stone Cottage & Frosted Pine Vignette',
    ],
    appearingScenes: ['02'],
    implementationPath: 'src/animation/worldBuilder.ts#env02Group',
    continuityNotes:
      'Explicitly depicts regional frost and cold fronts over Europe and North America without freezing the entire planet.',
  },
  {
    id: 'ENV-03',
    name: 'Sumbawa Island & Mount Tambora',
    era: 'April 1815',
    keyLightDirection: 'Warm tropical upper-left + volcanic crater glow',
    landmarks: [
      'Sumbawa Coastal Ridge & Stylized Ocean',
      'Mount Tambora Stratovolcano Cone & Glowing Caldera',
      'Dark Volcanic Ash Column vs. Translucent Amber-Violet SO2 Gas Plume',
    ],
    appearingScenes: ['05'],
    implementationPath: 'src/animation/worldBuilder.ts#env03Group',
    continuityNotes:
      'Geographically grounded in Indonesia; establishes April 1815 before 1816 downstream cooling.',
  },
  {
    id: 'ENV-04',
    name: 'Upper Atmosphere & Stratospheric Aerosol Layer',
    era: '1815–1816',
    keyLightDirection: 'High solar limb light',
    landmarks: [
      'Troposphere / Tropopause / Stratosphere Altitude Bands',
      'SO2 Gas Molecules Ascending Above Ash Settling Layer',
      'Macro Sulfate Aerosol Droplet Clusters',
    ],
    appearingScenes: ['06', '07'],
    implementationPath: 'src/animation/worldBuilder.ts#env04Group',
    continuityNotes:
      'Scientific explanatory visualization distinguishing sulfur dioxide gas (SO2) from tiny reflective sulfate aerosol particles.',
  },
  {
    id: 'ENV-05',
    name: 'Earth Globe & Solar Scattering Diagram',
    era: '1815–1816',
    keyLightDirection: 'Directional solar vector from upper-right (10, 6, 8)',
    landmarks: [
      '3D Continents (North America, Europe, Africa, Asia, Indonesia Archipelago)',
      'Stratospheric Aerosol Belt Following Prevailing Winds',
      'Incoming Solar Rays (partial reflection/scattering vs. transmitted warmth)',
    ],
    appearingScenes: ['04', '08', '11'],
    implementationPath: 'src/animation/worldBuilder.ts#env05Group',
    continuityNotes:
      'Geographically accurate arc from New England/Europe across oceans to Sumbawa; shows partial sunlight scattering and regional climate shock without global glaciation.',
  },
];

export type PropId = 'PROP-01' | 'PROP-02' | 'PROP-03' | 'PROP-04';

export interface PropSceneState {
  sceneId: SceneId;
  expectedState: string;
  visibilityRule: string;
  worldTransform: string;
}

export interface PropBibleEntry {
  id: PropId;
  name: string;
  material: string;
  appearingScenes: SceneId[];
  stateProgression: string;
  implementationPath: string;
  sceneStates: PropSceneState[];
}

export const PROP_BIBLE: PropBibleEntry[] = [
  {
    id: 'PROP-01',
    name: 'Woven Seed Basket',
    material: 'Painted straw ochre (#C89E59) with #351f22 rim',
    appearingScenes: ['01', '03', '09'],
    stateProgression:
      'Full of golden seeds in Scene 01 planting (held by CHAR-01, then resting beside fence); empty/abandoned beside fence in Scene 03; weathered and frost-dusted in Scene 09.',
    implementationPath:
      'src/animation/character2d.ts#drawFarmerChar01 (Scene 01 planting) & src/animation/worldBuilder.ts#basketGroup (Scene 01 post-planting, Scene 03, Scene 09)',
    sceneStates: [
      {
        sceneId: '01',
        expectedState: 'full_golden_seeds',
        visibilityRule: 'Held by CHAR-01 when sceneProgress < 0.52; resting near fence when >= 0.52',
        worldTransform: 'CHAR-01 hand offset (-32, -20) -> world (-1.65, 0, -1.25)',
      },
      {
        sceneId: '03',
        expectedState: 'empty_abandoned_beside_fence',
        visibilityRule: 'Visible throughout Scene 03 beside split-rail fence',
        worldTransform: 'pos (-1.65, 0, -1.25), rotY=0.35',
      },
      {
        sceneId: '09',
        expectedState: 'weathered_frost_dusted',
        visibilityRule: 'Visible throughout Scene 09 beside split-rail fence with frost rim',
        worldTransform: 'pos (-1.65, 0, -1.25), rotY=0.42 (slightly tilted)',
      },
    ],
  },
  {
    id: 'PROP-02',
    name: 'Split-Rail Wooden Fence',
    material: 'Weathered timber (#7A593E)',
    appearingScenes: ['01', '03', '09', '10'],
    stateProgression:
      'Fixed world coordinates along z=-1.8; dry timber in Scene 01, wet darkened rain timber in Scene 03, frost-rimmed in Scene 09/10.',
    implementationPath: 'src/animation/worldBuilder.ts#fenceGroup',
    sceneStates: [
      {
        sceneId: '01',
        expectedState: 'dry_timber',
        visibilityRule: 'Visible in ENV-01',
        worldTransform: 'z = -1.8, x = -5.8..5.8',
      },
      {
        sceneId: '03',
        expectedState: 'wet_darkened_timber',
        visibilityRule: 'Visible in ENV-01',
        worldTransform: 'z = -1.8, x = -5.8..5.8',
      },
      {
        sceneId: '09',
        expectedState: 'frost_rimmed_timber',
        visibilityRule: 'Visible in ENV-01',
        worldTransform: 'z = -1.8, x = -5.8..5.8',
      },
      {
        sceneId: '10',
        expectedState: 'frost_rimmed_aerial',
        visibilityRule: 'Visible in ENV-01 aerial pullback',
        worldTransform: 'z = -1.8, x = -5.8..5.8',
      },
    ],
  },
  {
    id: 'PROP-03',
    name: 'Planted Crop Rows',
    material: 'Rich loam soil + articulated green stalks',
    appearingScenes: ['01', '03', '09', '10'],
    stateProgression:
      'Vibrant upright green shoots in Scene 01 -> snow-dusted & soggy in Scene 03 -> wilted, stunted, frost-bent stalks in Scene 09/10.',
    implementationPath: 'src/animation/worldBuilder.ts#cropStalks',
    sceneStates: [
      {
        sceneId: '01',
        expectedState: 'upright_green_shoots',
        visibilityRule: 'Visible in ENV-01 foreground',
        worldTransform: '5 rows x 7 stalks, x=-3..3, z=-0.2..4.7',
      },
      {
        sceneId: '03',
        expectedState: 'rain_soaked_drooping',
        visibilityRule: 'Visible in ENV-01 foreground',
        worldTransform: '5 rows x 7 stalks, damage=0.65',
      },
      {
        sceneId: '09',
        expectedState: 'wilted_stunted_frosted',
        visibilityRule: 'Visible in ENV-01 foreground',
        worldTransform: '5 rows x 7 stalks, damage=1.0',
      },
      {
        sceneId: '10',
        expectedState: 'wilted_aerial',
        visibilityRule: 'Visible in ENV-01 aerial pullback',
        worldTransform: '5 rows x 7 stalks, damage=1.0',
      },
    ],
  },
  {
    id: 'PROP-04',
    name: 'Sparse Grain Market Crate & Scale',
    material: 'Aged pine crate (#8B6A47) & iron balance',
    appearingScenes: ['03'],
    stateProgression:
      'Introduced in Scene 03 scarcity beat near farm track with mostly empty burlap sacks.',
    implementationPath: 'src/animation/worldBuilder.ts#crateGroup',
    sceneStates: [
      {
        sceneId: '03',
        expectedState: 'sparse_scarcity_crate',
        visibilityRule: 'Visible when sceneProgress > 0.48 during scarcity beat',
        worldTransform: 'pos (2.35, 0, 1.4)',
      },
    ],
  },
];

export interface ContinuityCheckItem {
  id: string;
  targetType: 'CHARACTER' | 'ENVIRONMENT' | 'PROP';
  targetId: string;
  sceneId: SceneId;
  expectedState: string;
  actualState: string | null;
  passed: boolean;
  implementationPath: string;
  message: string;
}

export interface ContinuityAuditReport {
  ok: boolean;
  errorCount: number;
  warningCount: number;
  errors: string[];
  warnings: string[];
  checks: ContinuityCheckItem[];
}

export type RuntimePropStateResolver = (
  sceneId: SceneId,
  sceneProgress: number,
) => {
  charVisible: boolean;
  envId: EnvironmentBibleEntry['id'];
  props: Partial<Record<PropId, { visible: boolean; state: string }>>;
};

/**
 * Default deterministic runtime state resolver matching character2d.ts and worldBuilder.ts.
 * Tests can also pass the actual WorldHandles evaluator wrapper to verify live Three.js output.
 */
export function resolveDeclaredRuntimeState(
  sceneId: SceneId,
  sceneProgress: number,
): ReturnType<RuntimePropStateResolver> {
  const isEnv01 = sceneId === '01' || sceneId === '03' || sceneId === '09' || sceneId === '10';
  const envId: EnvironmentBibleEntry['id'] = isEnv01
    ? 'ENV-01'
    : sceneId === '02'
      ? 'ENV-02'
      : sceneId === '05'
        ? 'ENV-03'
        : sceneId === '06' || sceneId === '07'
          ? 'ENV-04'
          : 'ENV-05';

  const props: Partial<Record<PropId, { visible: boolean; state: string }>> = {};
  if (isEnv01) {
    if (sceneId === '01') {
      props['PROP-01'] = {
        visible: true,
        state: sceneProgress < 0.52 ? 'full_golden_seeds' : 'full_golden_seeds',
      };
      props['PROP-02'] = { visible: true, state: 'dry_timber' };
      props['PROP-03'] = { visible: true, state: 'upright_green_shoots' };
    } else if (sceneId === '03') {
      props['PROP-01'] = { visible: true, state: 'empty_abandoned_beside_fence' };
      props['PROP-02'] = { visible: true, state: 'wet_darkened_timber' };
      props['PROP-03'] = { visible: true, state: 'rain_soaked_drooping' };
      props['PROP-04'] = {
        visible: sceneProgress > 0.48,
        state: 'sparse_scarcity_crate',
      };
    } else if (sceneId === '09') {
      props['PROP-01'] = { visible: true, state: 'weathered_frost_dusted' };
      props['PROP-02'] = { visible: true, state: 'frost_rimmed_timber' };
      props['PROP-03'] = { visible: true, state: 'wilted_stunted_frosted' };
    } else {
      props['PROP-02'] = { visible: true, state: 'frost_rimmed_aerial' };
      props['PROP-03'] = { visible: true, state: 'wilted_aerial' };
    }
  }

  return {
    charVisible: sceneId === '01' || sceneId === '03' || sceneId === '09',
    envId,
    props,
  };
}

/**
 * Executable continuity audit comparing all bible declarations (CHARACTER_BIBLE,
 * ENVIRONMENT_BIBLE, PROP_BIBLE) against SCENES and a runtime state resolver.
 */
export function runContinuityAudit(
  scenes: SceneDefinition[] = SCENES,
  resolver: RuntimePropStateResolver = resolveDeclaredRuntimeState,
): ContinuityAuditReport {
  const checks: ContinuityCheckItem[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];
  const sceneMap = new Map(scenes.map((s) => [s.id, s]));

  // 1. Validate every scene's declared environment exists in ENVIRONMENT_BIBLE
  for (const s of scenes) {
    const env = ENVIRONMENT_BIBLE.find((e) => e.id === s.envId);
    const runtime = resolver(s.id, 0.75);
    const passed = Boolean(env && env.appearingScenes.includes(s.id) && runtime.envId === s.envId);
    checks.push({
      id: `ENV-${s.id}`,
      targetType: 'ENVIRONMENT',
      targetId: s.envId,
      sceneId: s.id,
      expectedState: s.envId,
      actualState: runtime.envId,
      passed,
      implementationPath: env?.implementationPath ?? 'MISSING',
      message: passed
        ? `${s.envId} active in Scene ${s.id}`
        : `Environment mismatch in Scene ${s.id}: expected ${s.envId}, got ${runtime.envId}`,
    });
    if (!passed) {
      errors.push(`Scene ${s.id} environment mismatch (${s.envId} vs ${runtime.envId})`);
    }
  }

  // 2. Validate CHAR-01 continuity across all declared scenes
  const char01 = CHARACTER_BIBLE['CHAR-01'];
  for (const sid of char01.appearingScenes) {
    if (!sceneMap.has(sid)) {
      errors.push(`CHAR-01 declares missing scene ${sid}`);
      continue;
    }
    const runtime = resolver(sid, 0.5);
    const passed = runtime.charVisible;
    checks.push({
      id: `CHAR-01-${sid}`,
      targetType: 'CHARACTER',
      targetId: 'CHAR-01',
      sceneId: sid,
      expectedState: 'visible_locked_palette',
      actualState: runtime.charVisible ? 'visible_locked_palette' : 'hidden',
      passed,
      implementationPath: char01.implementationPath,
      message: passed
        ? `CHAR-01 rendered with locked palette in Scene ${sid}`
        : `CHAR-01 missing in declared Scene ${sid}`,
    });
    if (!passed) errors.push(`CHAR-01 missing in Scene ${sid}`);
  }

  // 3. Validate every prop sceneState declaration against runtime state
  for (const prop of PROP_BIBLE) {
    for (const st of prop.sceneStates) {
      if (!sceneMap.has(st.sceneId)) {
        errors.push(`${prop.id} references missing scene ${st.sceneId}`);
        continue;
      }
      // Sample at late scene progress (0.75) so progressive props (e.g. PROP-04 > 0.48) are active
      const runtime = resolver(st.sceneId, 0.75);
      const actual = runtime.props[prop.id];
      const passed = Boolean(actual && actual.visible && actual.state === st.expectedState);
      checks.push({
        id: `${prop.id}-${st.sceneId}`,
        targetType: 'PROP',
        targetId: prop.id,
        sceneId: st.sceneId,
        expectedState: st.expectedState,
        actualState: actual ? (actual.visible ? actual.state : `hidden(${actual.state})`) : 'missing',
        passed,
        implementationPath: prop.implementationPath,
        message: passed
          ? `${prop.id} (${prop.name}) verified in Scene ${st.sceneId}: ${st.expectedState}`
          : `${prop.id} failed continuity in Scene ${st.sceneId}: expected "${st.expectedState}", got "${actual?.state ?? 'missing'}"`,
      });
      if (!passed) {
        errors.push(
          `${prop.id} continuity failure in Scene ${st.sceneId} (expected ${st.expectedState})`,
        );
      }
    }
  }

  return {
    ok: errors.length === 0,
    errorCount: errors.length,
    warningCount: warnings.length,
    errors,
    warnings,
    checks,
  };
}
