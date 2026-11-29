import type { SceneId } from './timeline';

export type ArtDirectionProfileId =
  | 'CINEMATIC_MYSTERY'
  | 'LARGE_SCALE_ACTION'
  | 'ENGINEERING_EXPLAINER';

export interface ArtDirectionProfile {
  id: ArtDirectionProfileId;
  label: string;
  description: string;
  lightingContrast: string;
  dofGuidance: string;
  cameraLanguage: string;
}

export const ART_DIRECTION_PROFILES: Record<ArtDirectionProfileId, ArtDirectionProfile> = {
  CINEMATIC_MYSTERY: {
    id: 'CINEMATIC_MYSTERY',
    label: 'Cinematic Mystery',
    description:
      'Controlled warm/cool separation, selective shallow-DOF emphasis on hero props, and deliberate reveal pushes.',
    lightingContrast: 'Warm upper-left key vs cool slate/amber shadow fill',
    dofGuidance: 'Foreground soft separation; hero character/prop crisp at phone scale',
    cameraLanguage: 'Measured push-ins, lateral tracking pans, subtle elevation tilts',
  },
  LARGE_SCALE_ACTION: {
    id: 'LARGE_SCALE_ACTION',
    label: 'Large-Scale Action',
    description:
      'Wide geography, multi-part terrain & particle plumes, readable motion arcs, deep/moderate focus.',
    lightingContrast: 'Dramatic practical caldera/solar key vs atmospheric haze depth',
    dofGuidance: 'Deep focus to preserve landmass, plume height, and horizon scale',
    cameraLanguage: 'Low heroic tilt-ups, orbital arcs, high aerial retreats',
  },
  ENGINEERING_EXPLAINER: {
    id: 'ENGINEERING_EXPLAINER',
    label: 'Engineering Explainer',
    description:
      'Clean layered diagrams, macro molecular inserts, readable cross-sections, clear scientific callouts.',
    lightingContrast: 'High-clarity limb light separating translucent gas & aerosol layers',
    dofGuidance: 'Crisp plane separation between altitude bands / solar ray schematics',
    cameraLanguage: 'Vertical crane ascents, smooth macro orbits, side-angle schematic holds',
  },
};

export interface ShotDesignRecord {
  sceneId: SceneId;
  profileId: ArtDirectionProfileId;
  storyBeat: string;
  shotPurpose: string;
  shotScale:
    | 'Medium-Wide'
    | 'High-Angle Map'
    | 'Medium Tracking'
    | 'Orbital Extreme Wide'
    | 'Low Heroic Wide'
    | 'Vertical Crane'
    | 'Macro Insert'
    | 'Schematic Wide'
    | 'Medium Dolly-In'
    | 'Aerial Pull-Back'
    | 'Balanced Orbital Wide';
  cameraAngle: string;
  startPose: string;
  endPose: string;
  movementType: 'Push-In + Tilt' | 'Crane Down' | 'Lateral Pan' | 'Orbital Arc' | 'Tilt-Up' | 'Vertical Ascent' | 'Macro Orbit' | 'Slow Drift' | 'Dolly-In' | 'Aerial Pull-Back' | 'Orbital Pull-Out';
  easing: 'Linear + Smoothstep Cold' | 'Smoothstep Vignette' | 'Linear Track' | 'Sinusoidal Arc' | 'Smoothstep Eruption' | 'Linear Ascent' | 'Sinusoidal Orbit' | 'Linear Drift' | 'Linear Dolly' | 'Linear Retreat';
  fovDeg: number;
  subjectFraming: string;
  focusTarget: string;
  dofNote: string;
  lightingKeyFillRim: string;
  weatherAtmosphere: string;
  layers: {
    foreground: string;
    midground: string;
    background: string;
  };
  densityChecklist: {
    foregroundSeparation: boolean;
    midgroundAction: boolean;
    backgroundContext: boolean;
    contactShadows: boolean;
    phoneReadability: boolean;
  };
  rationale: string;
  provenance: 'ORIGINAL_DESIGN_DECISION' | 'TALEORBIT_SKILL_PATTERN';
  verificationStatus: 'IMPLEMENTED' | 'VERIFIED';
}

export const SHOT_DESIGN_PLAN: ShotDesignRecord[] = [
  {
    sceneId: '01',
    profileId: 'CINEMATIC_MYSTERY',
    storyBeat: 'Hook — Summer planting interrupted by June snow',
    shotPurpose: 'Establish warm June normalcy then shock the viewer as snow enters frame',
    shotScale: 'Medium-Wide',
    cameraAngle: 'Eye-level 3/4 slightly low',
    startPose: '(-0.9, 2.35, 8.4) -> (-0.1, 0.95, -1.4)',
    endPose: '(-0.25, 2.05, 7.2) -> (-0.1, 1.35, -1.4)',
    movementType: 'Push-In + Tilt',
    easing: 'Linear + Smoothstep Cold',
    fovDeg: 54,
    subjectFraming: 'CHAR-01 centered-left over plowed furrows, farmhouse & barn framed in upper-third',
    focusTarget: 'CHAR-01 + PROP-01 seed basket',
    dofNote: 'Deep readable farmstead with subtle foreground furrow separation',
    lightingKeyFillRim: 'Warm upper-left (-8,14,9) shifting cool overcast (0xdbe6f2)',
    weatherAtmosphere: 'Clear warm June transitioning to dense snowfall & fog (0.015->0.032)',
    layers: {
      foreground: 'Raised soil furrows & green crop shoots (PROP-03)',
      midground: 'CHAR-01 with PROP-01 seed basket + split-rail fence (PROP-02)',
      background: 'Clapboard farmhouse, red gambrel barn, pine trees & mountain ridges',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: true,
      phoneReadability: true,
    },
    rationale: 'Opening push-in keeps farmer grounded while subtle upward tilt introduces falling June snow.',
    provenance: 'TALEORBIT_SKILL_PATTERN',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '02',
    profileId: 'ENGINEERING_EXPLAINER',
    storyBeat: 'Scale — Broken 1816 season across Europe & North America',
    shotPurpose: 'Show regional (not global) cold fronts over North Atlantic coasts',
    shotScale: 'High-Angle Map',
    cameraAngle: 'High oblique cartographic angle',
    startPose: '(0, 11.6, 7.8) -> (0, 0.4, 0.2)',
    endPose: '(0.3, 5.4, 9.2) -> (0, 0.4, 0.2)',
    movementType: 'Crane Down',
    easing: 'Smoothstep Vignette',
    fovDeg: 54,
    subjectFraming: 'Twin continent reliefs with localized frost slabs & emerging rural cottage vignette',
    focusTarget: 'North Atlantic relief & frosted cottage',
    dofNote: 'Clean orthographic-feel relief readability',
    lightingKeyFillRim: 'Cool overcast (-8,14,9) + hemisphere fill',
    weatherAtmosphere: 'Slate-blue overcast fog (0.015)',
    layers: {
      foreground: 'Ocean slab edge & rising rural stone cottage/frosted pine',
      midground: 'Raised North America & Western Europe reliefs with regional frost patches',
      background: 'Cool slate horizon backdrop',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: true,
      phoneReadability: true,
    },
    rationale: 'High-to-low crane turns geographic map into tangible frosted rural scale.',
    provenance: 'ORIGINAL_DESIGN_DECISION',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '03',
    profileId: 'CINEMATIC_MYSTERY',
    storyBeat: 'Stakes — Cold rain, June snow, failing crops & scarcity',
    shotPurpose: 'Connect failing crop rows to empty seed basket (PROP-01) and sparse grain crate (PROP-04)',
    shotScale: 'Medium Tracking',
    cameraAngle: 'Eye-level lateral tracking',
    startPose: '(-2.1, 2.05, 7.4) -> (-0.4, 1.0, -0.4)',
    endPose: '(1.35, 2.2, 8.0) -> (0.65, 1.0, -0.4)',
    movementType: 'Lateral Pan',
    easing: 'Linear Track',
    fovDeg: 54,
    subjectFraming: 'Sweeps left-to-right across soggy stalks past CHAR-01 & empty PROP-01 to PROP-04 crate',
    focusTarget: 'CHAR-01, PROP-01 beside fence, PROP-04 sparse grain crate',
    dofNote: 'Midground focus linking crop damage to scarcity',
    lightingKeyFillRim: 'Cool overcast directional light (0xdbe6f2, 1.15)',
    weatherAtmosphere: 'Cold rain streaks transitioning to wet snow',
    layers: {
      foreground: 'Drooping soggy crop rows (PROP-03)',
      midground: 'CHAR-01 in cold scarf, abandoned empty PROP-01 basket, PROP-04 grain crate & scale',
      background: 'Same locked ENV-01 farmhouse, barn, fence & ridges',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: true,
      phoneReadability: true,
    },
    rationale: 'Lateral track prevents static farm repetition and reveals scarcity prop on cue.',
    provenance: 'ORIGINAL_DESIGN_DECISION',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '04',
    profileId: 'LARGE_SCALE_ACTION',
    storyBeat: 'Curiosity Pivot — Cause thousands of miles away',
    shotPurpose: 'Bridge New England visually across Earth to Sumbawa Island',
    shotScale: 'Orbital Extreme Wide',
    cameraAngle: 'Equatorial-to-tropical space orbit',
    startPose: '(0, 2.4, 11.4) -> (0, 0, 0)',
    endPose: '(0, -0.4, 13.6) -> (0, 0, 0)',
    movementType: 'Orbital Arc',
    easing: 'Sinusoidal Arc',
    fovDeg: 54,
    subjectFraming: 'Full globe centered in 9:16 with golden geodesic arc connecting NE to Sumbawa',
    focusTarget: 'Geodesic arc & Sumbawa pin',
    dofNote: 'Sharp global cartography',
    lightingKeyFillRim: 'Solar key (10,6,8) creating crisp terminator shading',
    weatherAtmosphere: 'Deep space (0x0c1320) + subtle atmospheric rim halo',
    layers: {
      foreground: 'Great-circle geodesic tube & glowing location pins',
      midground: 'Cartographic 3D Earth sphere',
      background: 'Deep space twilight backdrop',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: false,
      phoneReadability: true,
    },
    rationale: 'Smooth orbital rotation grounds the 10,000+ mile causal link geographically.',
    provenance: 'TALEORBIT_SKILL_PATTERN',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '05',
    profileId: 'LARGE_SCALE_ACTION',
    storyBeat: 'Cause Reveal — April 1815 Mount Tambora eruption',
    shotPurpose: 'Convey volcanic scale and separate dark ash from rising golden SO2 gas',
    shotScale: 'Low Heroic Wide',
    cameraAngle: 'Low heroic tilt-up from ocean shore',
    startPose: '(1.5, 5.0, 24.5) -> (0, 3.8, 0)',
    endPose: '(0.3, 7.2, 22.0) -> (0, 6.4, 0)',
    movementType: 'Tilt-Up',
    easing: 'Smoothstep Eruption',
    fovDeg: 54,
    subjectFraming: 'Tambora cone centered lower-half leaving upper-half clear for towering eruption plume',
    focusTarget: 'Caldera rim & rising SO2 plume',
    dofNote: 'Deep focus across ocean, island cone, and plume apex',
    lightingKeyFillRim: 'Warm volcanic key (0xffc994) + pulsing caldera magma glow',
    weatherAtmosphere: 'Warm volcanic dusk haze (0x3a2a2c)',
    layers: {
      foreground: 'Tropical ocean water & Sumbawa coastal skirt',
      midground: 'LatheGeometry Mount Tambora cone & glowing caldera',
      background: 'Dark turbulent ash puffs & translucent amber SO2 stream',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: false,
      phoneReadability: true,
    },
    rationale: 'Vertical 9:16 frame is ideal for low tilt-up following the eruption column skyward.',
    provenance: 'TALEORBIT_SKILL_PATTERN',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '06',
    profileId: 'ENGINEERING_EXPLAINER',
    storyBeat: 'Mechanism Part 1 — Sulfur dioxide rises above ash into stratosphere',
    shotPurpose: 'Visually distinguish heavy settling ash from buoyant SO2 gas molecules',
    shotScale: 'Vertical Crane',
    cameraAngle: 'Horizontal cross-section ascending vertically',
    startPose: '(0, 3.8, 11.4) -> (0, 4.2, 0)',
    endPose: '(0, 9.6, 11.4) -> (0, 9.8, 0)',
    movementType: 'Vertical Ascent',
    easing: 'Linear Ascent',
    fovDeg: 54,
    subjectFraming: 'Glowing tropopause & stratosphere altitude bands crossed by rising SO2 tri-atom models',
    focusTarget: 'Ascending SO2 molecular cluster',
    dofNote: 'Clean scientific plane separation',
    lightingKeyFillRim: 'Solar limb light (0xfff5db) + emissive sulfur cores',
    weatherAtmosphere: 'Deep stratospheric indigo (0x16243b)',
    layers: {
      foreground: 'Translucent altitude boundary rings',
      midground: '16 articulated SO2 molecules ascending past tropopause',
      background: 'Stratospheric gradient sky',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: false,
      phoneReadability: true,
    },
    rationale: 'Vertical crane literally tracks physical ascent from troposphere to stratosphere.',
    provenance: 'ORIGINAL_DESIGN_DECISION',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '07',
    profileId: 'ENGINEERING_EXPLAINER',
    storyBeat: 'Mechanism Part 2 — SO2 transforms into sulfate aerosols',
    shotPurpose: 'Show chemical transformation in macro scientific insert',
    shotScale: 'Macro Insert',
    cameraAngle: 'Close orbital macro',
    startPose: '(0, 10.5, 7.4) -> (0, 10.4, 0)',
    endPose: '(5.3, 10.5, 5.15) -> (0, 10.4, 0)',
    movementType: 'Macro Orbit',
    easing: 'Sinusoidal Orbit',
    fovDeg: 54,
    subjectFraming: 'Shrinking SO2 molecules replaced by 24 shimmering cyan-teal icosahedral aerosols',
    focusTarget: 'Central crystalline aerosol cluster',
    dofNote: 'Tight macro framing with clearcoat highlights',
    lightingKeyFillRim: 'Crisp high-altitude rim & clearcoat speculars',
    weatherAtmosphere: 'Clean stratospheric void (0x16243b)',
    layers: {
      foreground: 'Closest orbiting sulfate crystal facets',
      midground: 'Transforming SO2 -> sulfate aerosol cluster',
      background: 'Stratosphere band & indigo backdrop',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: false,
      phoneReadability: true,
    },
    rationale: 'Macro orbit differentiates chemical phase-change beat from Scene 06 vertical ascent.',
    provenance: 'TALEORBIT_SKILL_PATTERN',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '08',
    profileId: 'ENGINEERING_EXPLAINER',
    storyBeat: 'Mechanism Part 3 — Winds spread aerosols & scatter sunlight',
    shotPurpose: 'Explain why Earth cooled without freezing completely: partial sunlight scattering',
    shotScale: 'Schematic Wide',
    cameraAngle: 'Side-offset planetary diagram',
    startPose: '(0.8, 1.5, 16.6) -> (0.75, 0.1, 0)',
    endPose: '(1.4, 1.5, 18.0) -> (0.75, 0.1, 0)',
    movementType: 'Slow Drift',
    easing: 'Linear Drift',
    fovDeg: 54,
    subjectFraming: 'Earth offset left so incoming yellow & scattered cyan solar rays read cleanly on right',
    focusTarget: 'Aerosol belt & solar scattering vectors',
    dofNote: 'Deep diagram sharpness',
    lightingKeyFillRim: 'Upper-right solar key (10,6,8)',
    weatherAtmosphere: 'Space backdrop + glowing stratospheric aerosol belt',
    layers: {
      foreground: 'Incoming & reflected/transmitted solar ray cylinders',
      midground: 'Stratospheric aerosol particle belt around globe',
      background: 'Space sky (0x0c1320)',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: false,
      phoneReadability: true,
    },
    rationale: 'Right-shifted framing leaves clean negative space for incoming and reflected sunbeams.',
    provenance: 'ORIGINAL_DESIGN_DECISION',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '09',
    profileId: 'CINEMATIC_MYSTERY',
    storyBeat: 'Consequence — Return to shivering New England farmer & ruined harvest',
    shotPurpose: 'Close emotional loop on exact same ENV-01 farmstead and CHAR-01',
    shotScale: 'Medium Dolly-In',
    cameraAngle: 'Eye-level slight right-to-center push',
    startPose: '(0.8, 2.2, 8.2) -> (-0.2, 1.05, -0.8)',
    endPose: '(0.15, 1.95, 6.9) -> (-0.2, 1.05, -0.8)',
    movementType: 'Dolly-In',
    easing: 'Linear Dolly',
    fovDeg: 54,
    subjectFraming: 'CHAR-01 shivering with visible breath puff beside frost-dusted PROP-01 & wilted stalks',
    focusTarget: 'CHAR-01 expression & stunted crop rows',
    dofNote: 'Balanced farmstead continuity behind shivering figure',
    lightingKeyFillRim: 'Cold overcast blue-gray key (0xdbe6f2, 1.15)',
    weatherAtmosphere: 'Sleet/snow & heavy frost fog (0.032)',
    layers: {
      foreground: 'Wilted, stunted frost-bent crop stalks (PROP-03)',
      midground: 'Shivering CHAR-01 + weathered frost-dusted PROP-01 basket & fence',
      background: 'Locked ENV-01 farmhouse, red barn & frozen meadow',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: true,
      phoneReadability: true,
    },
    rationale: 'Intimate dolly-in pays off the physical cause by showing human impact on the exact same farm.',
    provenance: 'TALEORBIT_SKILL_PATTERN',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '10',
    profileId: 'LARGE_SCALE_ACTION',
    storyBeat: 'Historical Title — "The Year Without a Summer"',
    shotPurpose: 'Pull back to show frosted valley scale while framing centered title card',
    shotScale: 'Aerial Pull-Back',
    cameraAngle: 'High ascending aerial retreat',
    startPose: '(0.6, 3.4, 9.2) -> (0, 0.9, -3.5)',
    endPose: '(3.6, 10.4, 18.6) -> (0, 0.9, -3.5)',
    movementType: 'Aerial Pull-Back',
    easing: 'Linear Retreat',
    fovDeg: 54,
    subjectFraming: 'Full frosted ENV-01 farmstead receding below center-screen title card',
    focusTarget: 'Full valley panorama & title typography',
    dofNote: 'Deep aerial vista',
    lightingKeyFillRim: 'Muted cold daylight (1.15) with dark center scrim for title contrast',
    weatherAtmosphere: 'Snow flurries over frozen valley',
    layers: {
      foreground: 'Post-production title card ("THE YEAR WITHOUT A SUMMER — 1816")',
      midground: 'Entire ENV-01 farmstead, barn, fence & crop plot',
      background: 'Snowy meadow hills & mountain ridges',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: false,
      phoneReadability: true,
    },
    rationale: 'Aerial retreat contrasts with Scene 09 dolly-in and clears upper-middle space for title.',
    provenance: 'TALEORBIT_SKILL_PATTERN',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '11',
    profileId: 'LARGE_SCALE_ACTION',
    storyBeat: 'Payoff — Balanced scientific perspective across oceans',
    shotPurpose: 'Reinforce that Earth was cooled regionally, not frozen solid',
    shotScale: 'Balanced Orbital Wide',
    cameraAngle: 'Serene elevated orbital retreat',
    startPose: '(0, 1.1, 12.6) -> (0, -0.1, 0)',
    endPose: '(0, 2.0, 15.2) -> (0, -0.1, 0)',
    movementType: 'Orbital Pull-Out',
    easing: 'Linear Retreat',
    fovDeg: 54,
    subjectFraming: 'Green-and-blue Earth showing Sumbawa connected by twin arcs to NE & Europe',
    focusTarget: 'Global climate linkage arcs & living continents',
    dofNote: 'Deep planetary sharpness',
    lightingKeyFillRim: 'Warm solar key (10,6,8) + atmospheric rim halo',
    weatherAtmosphere: 'Twilight space with moderate aerosol veil (0.55)',
    layers: {
      foreground: 'Twin oceanic/atmospheric arcs (Sumbawa->NE, Sumbawa->Europe)',
      midground: 'Rotating Earth with natural green continents (explicitly not Snowball Earth)',
      background: 'Deep space twilight',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: false,
      phoneReadability: true,
    },
    rationale: 'Final pull-out closes on balanced scientific truth and clean audio fade at 73.09s.',
    provenance: 'ORIGINAL_DESIGN_DECISION',
    verificationStatus: 'IMPLEMENTED',
  },
];

export interface ShotAuditResult {
  ok: boolean;
  consecutiveFramingWarnings: string[];
  layerGaps: string[];
}

export function auditShotVariety(shots: ShotDesignRecord[] = SHOT_DESIGN_PLAN): ShotAuditResult {
  const consecutiveFramingWarnings: string[] = [];
  const layerGaps: string[] = [];

  for (let i = 0; i < shots.length; i++) {
    const cur = shots[i];
    if (!cur.layers.foreground || !cur.layers.midground || !cur.layers.background) {
      layerGaps.push(`Scene ${cur.sceneId} is missing one or more depth layers.`);
    }
    if (i > 0) {
      const prev = shots[i - 1];
      if (prev.shotScale === cur.shotScale && prev.movementType === cur.movementType) {
        consecutiveFramingWarnings.push(
          `Scenes ${prev.sceneId} -> ${cur.sceneId} share identical scale (${cur.shotScale}) and movement (${cur.movementType}).`,
        );
      }
    }
  }

  return {
    ok: consecutiveFramingWarnings.length === 0 && layerGaps.length === 0,
    consecutiveFramingWarnings,
    layerGaps,
  };
}

export function formatDesignDecisionsMarkdown(shots: ShotDesignRecord[] = SHOT_DESIGN_PLAN): string {
  const lines = [
    '# TALEORBIT — Art Direction & Shot Design Decisions',
    '',
    '| Scene | Profile | Scale | Movement | Lighting | Rationale | Provenance | Status |',
    '|---|---|---|---|---|---|---|---|',
  ];
  for (const s of shots) {
    lines.push(
      `| ${s.sceneId} | ${s.profileId} | ${s.shotScale} | ${s.movementType} | ${s.lightingKeyFillRim} | ${s.rationale.replace(/\|/g, '\\|')} | ${s.provenance} | ${s.verificationStatus} |`,
    );
  }
  lines.push('');
  return lines.join('\n');
}
