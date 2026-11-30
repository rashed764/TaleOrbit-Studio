import { TALEORBIT_INK, type ContinuityAuditReport, type ContinuityCheckItem } from '../../continuity';
import type { SceneDefinition, SceneId } from '../../timeline';
import { MOLASSES_SCENES } from './timeline';

/**
 * TALEORBIT Continuity & Visual Design Bible + Executable Continuity Registry
 * "The Day Boston Drowned in Molasses" (January 15, 1919)
 */

export type MolassesCharId = 'CHAR-01' | 'CHAR-02' | 'CHAR-03';
export type MolassesEnvId = 'ENV-01' | 'ENV-02';
export type MolassesPropId = 'PROP-01' | 'PROP-02' | 'PROP-03' | 'PROP-04' | 'PROP-05';

export interface MolassesCharacterBibleEntry {
  id: MolassesCharId;
  name: string;
  role: string;
  outlineColor: string;
  headToBodyRatio: number;
  palette: Record<string, string>;
  lipSyncMode: 'NONE';
  appearingScenes: SceneId[];
  implementationPath: string;
  notes: string;
}

export const MOLASSES_CHARACTER_BIBLE: Record<MolassesCharId, MolassesCharacterBibleEntry> = {
  'CHAR-01': {
    id: 'CHAR-01',
    name: 'North End Dockside Pedestrian',
    role: 'Representative January 1919 civilian bystander on Commercial Street (non-fictionalized anonymous figure)',
    outlineColor: TALEORBIT_INK,
    headToBodyRatio: 0.41,
    palette: {
      skin: '#FAF4EC',
      hair: '#4A3832',
      coat: '#485260',
      scarf: '#8E4B3E',
      trousers: '#3B3D42',
      boots: '#351f22',
      cap: '#6E6356',
    },
    lipSyncMode: 'NONE',
    appearingScenes: ['02', '08'],
    implementationPath: 'src/animation/projects/molasses1919/character2d.ts#drawPedestrianChar01',
    notes:
      'Flat 2D illustrated figure with #351f22 ink outline, pale rounded head, wool winter overcoat, flat cloth cap, and tapered limbs. Walks calmly on Commercial Street in Scene 02, reacts silently to the ground tremor, and awaits rescue in Scene 08.',
  },
  'CHAR-02': {
    id: 'CHAR-02',
    name: 'Commercial Street Wagon Teamster',
    role: 'Representative 1919 cart driver beside horse-drawn freight wagon PROP-03',
    outlineColor: TALEORBIT_INK,
    headToBodyRatio: 0.4,
    palette: {
      skin: '#FAF4EC',
      hair: '#5A4438',
      jacket: '#6C5642',
      apron: '#8A7860',
      trousers: '#423E3B',
      boots: '#351f22',
      cap: '#4A3C35',
    },
    lipSyncMode: 'NONE',
    appearingScenes: ['02', '07'],
    implementationPath: 'src/animation/projects/molasses1919/character2d.ts#drawTeamsterChar02',
    notes:
      'Flat 2D teamster seated/standing beside PROP-03 wagon in Scene 02 and swept past in non-graphic wide silhouette motion during Scene 07.',
  },
  'CHAR-03': {
    id: 'CHAR-03',
    name: 'North End / Engine 31 Rescuer',
    role: 'Representative Boston rescuer wading through waist-deep viscous molasses',
    outlineColor: TALEORBIT_INK,
    headToBodyRatio: 0.41,
    palette: {
      skin: '#FAF4EC',
      hair: '#423531',
      coat: '#283645',
      helmet: '#222830',
      trim: '#C99B4E',
      boots: '#351f22',
      molassesStain: '#2B160C',
    },
    lipSyncMode: 'NONE',
    appearingScenes: ['08'],
    implementationPath: 'src/animation/projects/molasses1919/character2d.ts#drawRescuerChar03',
    notes:
      'Flat 2D rescuer in dark wool turncoat and 1919 fire helmet, straining forward through thick molasses coating boots and coat hem while extending a timber rescue pole.',
  },
};

export interface MolassesEnvironmentBibleEntry {
  id: MolassesEnvId;
  name: string;
  era: string;
  keyLightDirection: string;
  landmarks: string[];
  appearingScenes: SceneId[];
  implementationPath: string;
  continuityNotes: string;
}

export const MOLASSES_ENVIRONMENT_BIBLE: MolassesEnvironmentBibleEntry[] = [
  {
    id: 'ENV-01',
    name: 'Boston North End · 529 Commercial Street & Harbor Yard',
    era: 'January 15, 1919',
    keyLightDirection: 'Low winter afternoon sun (-10, 11, 12) + cool harbor sky fill',
    landmarks: [
      '50-ft Purity Distilling Steel Molasses Tank (PROP-01 at x=-4.8, z=-10.5)',
      'Commercial Street Cobblestone Avenue & Granite Curbs (x=-2..10, z=-14..18)',
      'Engine 31 Timber & Brick Firehouse (PROP-05 at x=-6.8, z=-2.5)',
      'Atlantic Avenue Elevated Steel Railway Trestle (PROP-04 spanning z=-16..18 along x=4.6)',
      'Commercial Street Brick Tenements & Waterfront Warehouses (x=-9.2 and x=9.5)',
      'Boston Harbor & Wooden Wharf Pilings (background x<-12, z<-18)',
    ],
    appearingScenes: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '11'],
    implementationPath: 'src/animation/projects/molasses1919/worldBuilder.ts#env01Group',
    continuityNotes:
      'Single persistent 3D North End Commercial Street world shared across 10 of 11 scenes. Tank intact in Scenes 01–04, fractures cleanly in Scene 05 with Rapier3D blown plates, wave surges in Scenes 06–07, deep dark pool remains in Scenes 08–09 & 11.',
  },
  {
    id: 'ENV-02',
    name: '1925 Courtroom / Forensic Structural Tank Cutaway',
    era: '1919–1925 Superior Court Inquiry',
    keyLightDirection: 'Clean forensic directional light (-6, 10, 8) + cool studio slate',
    landmarks: [
      'Exploded Cross-Section of Tank Lower Steel Ring & Thin Wall Gauge',
      'Overstressed Rivet Seam Fracture Callout',
      'Hydrostatic Pressure Vector Arrows Inside 2.3M Gallon Cylinder',
    ],
    appearingScenes: ['10'],
    implementationPath: 'src/animation/projects/molasses1919/worldBuilder.ts#env02Group',
    continuityNotes:
      'Engineering cutaway explaining Superior Court Auditor Hugh Ogden’s 1925 structural negligence finding without fabricating named courtroom speeches.',
  },
];

export interface MolassesPropBibleEntry {
  id: MolassesPropId;
  name: string;
  material: string;
  appearingScenes: SceneId[];
  stateProgression: string;
  implementationPath: string;
  sceneStates: {
    sceneId: SceneId;
    expectedState: string;
    visibilityRule: string;
    worldTransform: string;
  }[];
}

export const MOLASSES_PROP_BIBLE: MolassesPropBibleEntry[] = [
  {
    id: 'PROP-01',
    name: '50-ft Riveted Steel Molasses Tank (529 Commercial St)',
    material: 'Brown-painted riveted steel rings (#4B3227 over #3E3A38 steel)',
    appearingScenes: ['01', '02', '03', '04', '05', '09', '11'],
    stateProgression:
      'Intact towering 50-ft cylinder in Scenes 01–04 -> sudden lower-seam fracture & blown Rapier3D hull plates in Scene 05 -> collapsed torn base ring in Scenes 09 & 11.',
    implementationPath: 'src/animation/projects/molasses1919/worldBuilder.ts#tankGroup',
    sceneStates: [
      { sceneId: '01', expectedState: 'intact_silhouette', visibilityRule: 'Visible at tank lot', worldTransform: '(-4.8, 0, -10.5)' },
      { sceneId: '02', expectedState: 'intact_trembling', visibilityRule: 'Visible in background', worldTransform: '(-4.8, 0, -10.5)' },
      { sceneId: '03', expectedState: 'intact_hero_elevation', visibilityRule: 'Full height framed', worldTransform: '(-4.8, 0, -10.5)' },
      { sceneId: '04', expectedState: 'intact_leaking_closeup', visibilityRule: 'Lower seam visible', worldTransform: '(-4.8, 0, -10.5)' },
      { sceneId: '05', expectedState: 'ruptured_ejecting_plates', visibilityRule: 'Seam split + Rapier debris', worldTransform: '(-4.8, 0, -10.5)' },
      { sceneId: '09', expectedState: 'collapsed_ruin_ring', visibilityRule: 'Torn lower shell', worldTransform: '(-4.8, 0, -10.5)' },
      { sceneId: '11', expectedState: 'collapsed_aerial_ruin', visibilityRule: 'Aerial ruin visible', worldTransform: '(-4.8, 0, -10.5)' },
    ],
  },
  {
    id: 'PROP-02',
    name: 'Leaking Rivet Seam & Brown Camouflage Paint',
    material: 'Glossy dark-amber molasses beads (#211008) & matte brown paint (#4C3226)',
    appearingScenes: ['04'],
    stateProgression: 'Visible dripping along lower tank rivet band beneath fresh brown camouflage paint.',
    implementationPath: 'src/animation/projects/molasses1919/worldBuilder.ts#leakSeamGroup',
    sceneStates: [
      { sceneId: '04', expectedState: 'oozing_under_brown_paint', visibilityRule: 'Active in Scene 04 close-up', worldTransform: 'Tank east seam (-1.05, 1.32, -10.1)' },
    ],
  },
  {
    id: 'PROP-03',
    name: '1919 Horse-Drawn Freight Wagon',
    material: 'Weathered painted oak (#6F523B) with spoked wheels & #351f22 ink edges',
    appearingScenes: ['02', '07', '09'],
    stateProgression:
      'Rolling steadily along Commercial Street in Scene 02 -> crushed & tumbled sideways by the flood wave in Scene 07 -> half-submerged wreckage in Scene 09.',
    implementationPath: 'src/animation/projects/molasses1919/worldBuilder.ts#wagonGroup',
    sceneStates: [
      { sceneId: '02', expectedState: 'rolling_intact', visibilityRule: 'Active on Commercial St', worldTransform: 'x=1.4, z=1.5->-1.0' },
      { sceneId: '07', expectedState: 'crushed_by_wave', visibilityRule: 'Tilted/impacted in Scene 07', worldTransform: 'x=1.8, z=2.8, rolled' },
      { sceneId: '09', expectedState: 'wreckage_in_syrup', visibilityRule: 'Partially submerged ruin', worldTransform: 'x=1.8, z=3.2' },
    ],
  },
  {
    id: 'PROP-04',
    name: 'Atlantic Avenue Elevated Steel Railway Trestle',
    material: 'Riveted dark slate-iron girders (#343B44)',
    appearingScenes: ['02', '06', '07', '09', '11'],
    stateProgression:
      'Intact overhead steel viaduct in Scenes 02 & 06 -> primary support pier sheared & bent inward by the 35 mph wave in Scene 07 -> damaged crooked span in Scenes 09 & 11.',
    implementationPath: 'src/animation/projects/molasses1919/worldBuilder.ts#elevatedRailwayGroup',
    sceneStates: [
      { sceneId: '02', expectedState: 'intact_viaduct', visibilityRule: 'Overhead trestle intact', worldTransform: 'x=4.6, y=5.4' },
      { sceneId: '06', expectedState: 'intact_over_wave', visibilityRule: 'Wave surges underneath', worldTransform: 'x=4.6, y=5.4' },
      { sceneId: '07', expectedState: 'pier_buckling_impact', visibilityRule: 'Support column sheared', worldTransform: 'x=4.6, y=5.4' },
      { sceneId: '09', expectedState: 'damaged_sagging_span', visibilityRule: 'Bent column visible', worldTransform: 'x=4.6, y=5.1' },
      { sceneId: '11', expectedState: 'damaged_aerial_span', visibilityRule: 'Aerial damaged span', worldTransform: 'x=4.6, y=5.1' },
    ],
  },
  {
    id: 'PROP-05',
    name: 'Boston Fire Department Engine 31 Firehouse',
    material: 'Weathered red brick (#8C4438) & timber frame (#5C4435)',
    appearingScenes: ['02', '03', '07', '09', '11'],
    stateProgression:
      'Upright two-story firehouse adjacent to tank in Scenes 02–03 -> shoved off foundation & tilted by the molasses wave in Scene 07 -> settled crooked ruin in Scenes 09 & 11.',
    implementationPath: 'src/animation/projects/molasses1919/worldBuilder.ts#engine31Group',
    sceneStates: [
      { sceneId: '02', expectedState: 'upright_intact', visibilityRule: 'Standing adjacent to Commercial St', worldTransform: '(-6.8, 0, -2.5)' },
      { sceneId: '03', expectedState: 'upright_beside_tank', visibilityRule: 'Visible beside tank', worldTransform: '(-6.8, 0, -2.5)' },
      { sceneId: '07', expectedState: 'shoved_off_foundation', visibilityRule: 'Tilted/shifted by flood', worldTransform: '(-6.3, -0.1, -1.6)' },
      { sceneId: '09', expectedState: 'tilted_wreckage', visibilityRule: 'Settled crooked in syrup', worldTransform: '(-6.2, -0.15, -1.4)' },
      { sceneId: '11', expectedState: 'tilted_aerial_ruin', visibilityRule: 'Aerial ruin visible', worldTransform: '(-6.2, -0.15, -1.4)' },
    ],
  },
];

export type MolassesRuntimeStateResolver = (
  sceneId: SceneId,
  sceneProgress: number,
) => {
  visibleChars: MolassesCharId[];
  envId: MolassesEnvId;
  props: Partial<Record<MolassesPropId, { visible: boolean; state: string }>>;
};

export function resolveMolassesRuntimeState(
  sceneId: SceneId,
  sceneProgress: number,
): ReturnType<MolassesRuntimeStateResolver> {
  if (sceneId === '10') {
    return {
      visibleChars: [],
      envId: 'ENV-02',
      props: {},
    };
  }

  const visibleChars: MolassesCharId[] = [];
  if (sceneId === '02') visibleChars.push('CHAR-01', 'CHAR-02');
  else if (sceneId === '07') visibleChars.push('CHAR-02');
  else if (sceneId === '08') visibleChars.push('CHAR-01', 'CHAR-03');

  const props: Partial<Record<MolassesPropId, { visible: boolean; state: string }>> = {};

  // PROP-01 Tank
  if (sceneId === '01') props['PROP-01'] = { visible: true, state: 'intact_silhouette' };
  if (sceneId === '02') props['PROP-01'] = { visible: true, state: 'intact_trembling' };
  if (sceneId === '03') props['PROP-01'] = { visible: true, state: 'intact_hero_elevation' };
  if (sceneId === '04') props['PROP-01'] = { visible: true, state: 'intact_leaking_closeup' };
  if (sceneId === '05') props['PROP-01'] = { visible: true, state: 'ruptured_ejecting_plates' };
  if (sceneId === '09') props['PROP-01'] = { visible: true, state: 'collapsed_ruin_ring' };
  if (sceneId === '11') props['PROP-01'] = { visible: true, state: 'collapsed_aerial_ruin' };

  // PROP-02 Leak close-up
  if (sceneId === '04') {
    props['PROP-02'] = { visible: true, state: 'oozing_under_brown_paint' };
  }

  // PROP-03 Wagon
  if (sceneId === '02') props['PROP-03'] = { visible: true, state: 'rolling_intact' };
  if (sceneId === '07') props['PROP-03'] = { visible: true, state: 'crushed_by_wave' };
  if (sceneId === '09') props['PROP-03'] = { visible: true, state: 'wreckage_in_syrup' };

  // PROP-04 Elevated railway
  if (sceneId === '02') props['PROP-04'] = { visible: true, state: 'intact_viaduct' };
  if (sceneId === '06') props['PROP-04'] = { visible: true, state: 'intact_over_wave' };
  if (sceneId === '07') {
    props['PROP-04'] = {
      visible: true,
      state: sceneProgress >= 0 ? 'pier_buckling_impact' : 'intact_over_wave',
    };
  }
  if (sceneId === '09') props['PROP-04'] = { visible: true, state: 'damaged_sagging_span' };
  if (sceneId === '11') props['PROP-04'] = { visible: true, state: 'damaged_aerial_span' };

  // PROP-05 Engine 31
  if (sceneId === '02') props['PROP-05'] = { visible: true, state: 'upright_intact' };
  if (sceneId === '03') props['PROP-05'] = { visible: true, state: 'upright_beside_tank' };
  if (sceneId === '07') props['PROP-05'] = { visible: true, state: 'shoved_off_foundation' };
  if (sceneId === '09') props['PROP-05'] = { visible: true, state: 'tilted_wreckage' };
  if (sceneId === '11') props['PROP-05'] = { visible: true, state: 'tilted_aerial_ruin' };

  return {
    visibleChars,
    envId: 'ENV-01',
    props,
  };
}

export function runMolassesContinuityAudit(
  scenes: SceneDefinition[] = MOLASSES_SCENES,
  resolver: MolassesRuntimeStateResolver = resolveMolassesRuntimeState,
): ContinuityAuditReport {
  const checks: ContinuityCheckItem[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];
  const sceneMap = new Map(scenes.map((s) => [s.id, s]));

  for (const s of scenes) {
    const env = MOLASSES_ENVIRONMENT_BIBLE.find((e) => e.id === s.envId);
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
    if (!passed) errors.push(`Scene ${s.id} environment mismatch (${s.envId} vs ${runtime.envId})`);
  }

  for (const charEntry of Object.values(MOLASSES_CHARACTER_BIBLE)) {
    for (const sid of charEntry.appearingScenes) {
      if (!sceneMap.has(sid)) {
        errors.push(`${charEntry.id} declares missing scene ${sid}`);
        continue;
      }
      const runtime = resolver(sid, 0.5);
      const passed = runtime.visibleChars.includes(charEntry.id);
      checks.push({
        id: `${charEntry.id}-${sid}`,
        targetType: 'CHARACTER',
        targetId: charEntry.id,
        sceneId: sid,
        expectedState: 'visible_locked_palette',
        actualState: passed ? 'visible_locked_palette' : 'hidden',
        passed,
        implementationPath: charEntry.implementationPath,
        message: passed
          ? `${charEntry.id} rendered with locked palette in Scene ${sid}`
          : `${charEntry.id} missing in declared Scene ${sid}`,
      });
      if (!passed) errors.push(`${charEntry.id} missing in Scene ${sid}`);
    }
  }

  for (const prop of MOLASSES_PROP_BIBLE) {
    for (const st of prop.sceneStates) {
      if (!sceneMap.has(st.sceneId)) {
        errors.push(`${prop.id} references missing scene ${st.sceneId}`);
        continue;
      }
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
        errors.push(`${prop.id} continuity failure in Scene ${st.sceneId} (expected ${st.expectedState})`);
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
